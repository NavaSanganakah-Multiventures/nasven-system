# NASVEN Asterisk (GCP free-vps) — Setup Runbook

`free-vps` = GCP `e2-micro` (us-central1-a, project `navasanganakah`)।
यह Asterisk PBX चलाएगा — ज्योतिषी परामर्श के voice calls, IVR और (आगे)
PSTN trunk के लिए।

```
gcloud compute ssh --zone "us-central1-a" "free-vps" --project "navasanganakah"
```

## Architecture — Tailscale mesh (no static IP)

```
AWS backend VPS ──(Tailscale WireGuard, 100.x)── GCP free-vps
   ARI calls (private, no TLS/cert needed)         Asterisk :8088 (tailnet only)

Softphone/phone ──(public internet, SIP/RTP)────── GCP ephemeral IP
                                                    └─ sip.astro.nasven.com
                                                       (Cloudflare dynamic DNS)
```

- **Control path (ARI):** private over Tailscale — static IP की ज़रूरत नहीं,
  ARI public नहीं खुलता।
- **Media path (SIP/RTP):** public चाहिए — ephemeral IP `sip.astro.nasven.com`
  hostname से mask होता है; `dynamic-dns.sh` timer IP बदलने पर A record और
  pjsip external addresses अपने आप update करता है।

### Tailscale join (दोनों servers, एक ही auth key)
```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --authkey="<TS_AUTHKEY>" --hostname="nasven-pbx"   # GCP पर
# AWS backend: GitHub Actions workflow "Telephony Mesh — Tailscale" से
```
Tailscale admin → **Settings → Keys** से reusable auth key बनाएँ; उसे
GitHub secret `TAILSCALE_AUTHKEY` में डालें (AWS workflow उसी से join करता है)।

## 0. Instance की जानकारी पहले जमा करें

SSH के अंदर:

```bash
cat /etc/os-release | head -2
free -h
nproc
curl -s ifconfig.me; echo
```

- **OS**: Debian 12 या Ubuntu 22.04/24.04 (तीनों पर Asterisk 18/20 मिलता है)
- **RAM**: e2-micro में 1 GB है — **swap ज़रूरी है** (नीचे script कर देता है)
- **Public IP**: अगर बदलता है (ephemeral) तो softphones टूटेंगे — **static IP
  reserve करें** (नीचे)।

## 1. Static IP + Firewall (अपने laptop पर, gcloud से)

```bash
# 1) Static external IP
gcloud compute addresses create asterisk-ip \
  --region=us-central1 --project=navasanganakah

# 2) इसे free-vps पर attach करें
IP=$(gcloud compute addresses describe asterisk-ip \
  --region=us-central1 --project=navasanganakah --format='get(address)')
gcloud compute instances delete-access-config free-vps \
  --zone=us-central1-a --project=navasanganakah \
  --access-config-name="external-nat"
gcloud compute instances add-access-config free-vps \
  --zone=us-central1-a --project=navasanganakah \
  --access-config-name="external-nat" --address="$IP"
echo "Asterisk public IP: $IP"

# 3) Firewall: SIP + RTP
gcloud compute firewall-rules create asterisk-sip \
  --allow=udp:5060,tcp:5060 --source-ranges=0.0.0.0/0 \
  --target-tags=asterisk --project=navasanganakah
gcloud compute firewall-rules create asterisk-rtp \
  --allow=udp:10000-20000 --source-ranges=0.0.0.0/0 \
  --target-tags=asterisk --project=navasanganakah

# 4) Instance पर tag लगाएँ
gcloud compute instances add-tags free-vps \
  --zone=us-central1-a --project=navasanganakah --tags=asterisk
```

> WebRTC (browser/app calls) बाद में चाहिए तो `tcp:8089` (WSS) भी खोलेंगे।

## 2. Server पर bootstrap (repo का script)

अपने laptop से repo की `infrastructure/asterisk/` directory server पर भेजें:

```bash
gcloud compute scp --recurse infrastructure/asterisk \
  free-vps:~/asterisk --zone=us-central1-a --project=navasanganakah
```

फिर SSH के अंदर:

```bash
cd ~/asterisk
sudo PUBLIC_IP="<static-ip>" \
     SIP_PASS_1001="$(openssl rand -base64 15)" \
     SIP_PASS_1002="$(openssl rand -base64 15)" \
     bash setup-asterisk.sh
```

Script करता है:
- 2 GB swap (1 GB RAM के लिए)
- `asterisk` + `fail2ban` install
- `pjsip.conf` / `extensions.conf` / `rtp.conf` deploy (public IP + passwords के साथ)
- ufw: 22/tcp, 5060/udp+tcp, 10000-20000/udp
- fail2ban jail (SIP brute-force block)
- service enable + restart
- अंत में `asterisk -rx "pjsip show endpoints"` से verify

**बाद में passwords बदलने हों** तो `pjsip.conf` edit करके
`sudo systemctl restart asterisk`।

## 3. Test (softphone)

1. Phone/desktop पर **Linphone** या **Zoiper** install करें
2. Account जोड़ें:
   - Username: `1001`
   - Password: setup के समय दिया हुआ
   - Domain: `<static-ip>:5060` (transport UDP)
3. दूसरे device पर `1002` से वही करें
4. `1001` से `1002` dial करें — दोनों तरफ ring होना चाहिए
5. `600` dial करें — test playback सुनाई देगा

Asterisk CLI:

```bash
sudo asterisk -rvvv
# अंदर:
pjsip show endpoints
pjsip show registrations
core show channels
```

## 4. Security checklist (ज़रूरी)

- [x] Static IP + firewall सिर्फ़ 5060/RTP (22 तो default से)
- [x] मज़बूत SIP passwords (16+ chars, script generate करता है)
- [x] `fail2ban` — बार-बार गलत auth पर IP block
- [x] Default `[anonymous]` endpoint हटाया गया (script करता है)
- [ ] OS updates: `sudo apt update && sudo apt upgrade -y` (महीने में)
- [ ] `rtp.conf` range सिर्फ़ 10000-20000 (firewall से match)
- [ ] AMI/ARI कभी `0.0.0.0` पर न खोलें — सिर्फ़ `127.0.0.1` + SSH tunnel,
      या TLS + IP allowlist

## 5. NASVEN integration (roadmap)

**Phase 1 — Click-to-call (अब code तैयार है):**
- Backend module: `backend/services/core-api/src/modules/telephony/`
  (`ari.client.ts`, `call.service.ts`, `call.controller.ts`)
- Routes (Bearer): `POST /api/v1/astrology/consultations/:id/call` और
  `POST /api/v1/astrology/consultations/:id/call/end`
- Flow: backend ARI से दोनों legs originate करता है → `[nasven-call]`
  dialplan → `ConfBridge(ROOM)` जहाँ दोनों मिलते हैं। Audio backend से नहीं
  गुज़रता।
- Client leg: `ASTERISK_TRUNK_ENDPOINT` (जैसे `PJSIP/exotel`) + booking phone
  number। Trunk के बिना endpoint साफ़ error (`TELEPHONY_NOT_CONFIGURED`)
  देता है और UI मीटिंग लिंक दिखाता रहता है।

### Backend env (VPS पर `.env`)
```
ASTERISK_ARI_URL=https://ari.astro.nasven.com
ASTERISK_ARI_USERNAME=nasven
ASTERISK_ARI_PASSWORD=<setup script का ARI password>
ASTERISK_CALL_CONTEXT=nasven-call
# PSTN trunk मिलने पर:
# ASTERISK_TRUNK_ENDPOINT=PJSIP/exotel
```

### ARI को सुरक्षित expose करना (Caddy, backend VPS के IP तक सीमित)
```
ari.astro.nasven.com {
  @allowed remote_ip <backend-vps-ip>
  handle @allowed {
    reverse_proxy 127.0.0.1:8088
  }
  respond 403
}
```
> ARI कभी `0.0.0.0` पर न खोलें — `http.conf` में `bindaddr = 127.0.0.1` ही
> रखें (setup script यही लिखता है)।

### ज्योतिषी को PBX पर जोड़ना
- `pjsip.conf` में उनका extension block जोड़ें (1001/1002 जैसा)
- DB में extension दर्ज करें:
```sql
UPDATE astrologers SET sip_extension = '1001' WHERE id = '<astrologer-id>';
```

**Phase 2 — WebRTC (browser/Flutter):**
- Asterisk 20 + `chan_pjsip` WebSocket (wss://) + SRTP
- Caddy से TLS terminate (8089 → wss)
- Flutter में `flutter_webrtc`/SIP client; consult web में JsSIP
- तब LiveKit/coturn configs (जो पहले से repo में हैं) से तुलना करके तय करें
  कि कौन सा path आगे ले जाना है।

**PSTN (फ़ोन नंबर पर कॉल) चाहिए तो:**
Indian SIP trunk provider (Exotel / Plivo / Twilio) का account + DIDs चाहिए।
वो अलग decision + per-minute cost है — अभी softphone-only से शुरू करें।

## 6. Troubleshooting

| Symptom | Check |
|---|---|
| Softphone register नहीं होता | `sudo asterisk -rvvv` → auth error? password/endpoint; firewall 5060/udp खुला? |
| Ring होता है पर आवाज़ नहीं | RTP 10000-20000/udp firewall; `external_media_address` सही IP? |
| एक तरफ आवाज़ | NAT: `local_net=10.128.0.0/9` + external addresses |
| Boot के बाद IP बदल गया | Static IP attach हुआ? |
| CPU/RAM issue | `htop`; e2-micro burstable है — 10-20 concurrent calls तक ठीक |
