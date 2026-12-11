# NASVEN Private Mesh — WireGuard (self-hosted, no third party)

दो servers को direct private link से जोड़ने के लिए **WireGuard** — पूरी तरह
open-source (kernel-level), कोई Tailscale account नहीं, कोई coordination
server नहीं, कोई SaaS नहीं।

```
AWS backend VPS  (public IP)  = HUB   10.100.0.1  UDP 51820
GCP free-vps     (NAT, no static IP)  = NODE  10.100.0.2  (outbound + keepalive)
```

- GCP का IP कभी नहीं बदलता (10.100.0.2) — ops actions वहीं भेजे जाते हैं।
- WireGuard सिर्फ़ तब काम करता है जब कोई traffic भेजा जाए — idle में zero cost।
- AWS security group में **UDP 51820 inbound** allow होना चाहिए।

## Steps

### 1. GCP पर keys बनाएँ (browser SSH, एक बार)
```bash
sudo apt-get update -y && sudo apt-get install -y wireguard
sudo mkdir -p /etc/wireguard && sudo chmod 700 /etc/wireguard
sudo sh -c 'umask 077; wg genkey > /etc/wireguard/node.key'
sudo cat /etc/wireguard/node.key | wg pubkey        # ← यह PUBLIC key मुझे भेजें
```
(private key `/etc/wireguard/node.key` में ही रहेगी — बाहर नहीं जाती)

### 2. GitHub Actions: `Mesh — WireGuard` → action = **add-peer**, gcp_pubkey = <ऊपर वाली key>
Workflow AWS hub पर:
- WireGuard install + hub keys
- `wg0` = 10.100.0.1/24, ListenPort 51820
- GCP peer जोड़ता है (AllowedIPs 10.100.0.2/32)
- आउटपुट में **HUB_PUBKEY** और **public IP** print करता है

### 3. GCP पर node config + up (browser SSH)
```bash
sudo sh -c 'cat > /etc/wireguard/wg0.conf' <<EOF
[Interface]
Address = 10.100.0.2/24
PrivateKey = $(sudo cat /etc/wireguard/node.key)

[Peer]
# AWS backend hub
PublicKey = <HUB_PUBKEY>
Endpoint = <AWS_PUBLIC_IP>:51820
AllowedIPs = 10.100.0.1/32
PersistentKeepalive = 25
EOF
sudo chmod 600 /etc/wireguard/wg0.conf
sudo systemctl enable --now wg-quick@wg0
ping -c 3 10.100.0.1
```

### 4. Verify (कहीं से भी)
```bash
# AWS पर:
sudo wg show
# GCP पर:
sudo wg show
ping -c 3 10.100.0.1
```

## फिर क्या

- Mesh आज सिर्फ़ **ops actions** (hub/peer setup, tunnel, LiveKit setup) के
  लिए उपयोग होता है — application traffic public path से जाता है। Asterisk
  हट चुका है; calls अब LiveKit (WebRTC) पर चलते हैं।
- AWS → GCP SSH भी `10.100.0.2` पर हो सकता है (GCP के
  `/root/.ssh/authorized_keys` में अपनी key डालें) — तब GitHub Actions से
  पूरा PBX manage हो सकता है।

## Tailscale vs WireGuard vs Headscale

| Option | Third party? | Setup | कब ठीक |
|---|---|---|---|
| **WireGuard** (यह) | ❌ नहीं | 3 steps | 2–5 servers — यही case |
| Tailscale | ✅ control plane (traffic P2P) | 1 command | बहुत devices / मोबाइल |
| Headscale | ❌ (self-hosted control plane) | server + DERP | Tailscale UX चाहिए पर self-hosted |
| Netbird / Nebula | ❌ self-hosted | control plane/CA | बड़ा fleet + UI |

2 VPS के लिए WireGuard सबसे सरल और सबसे हल्का है — कोई extra service नहीं।
