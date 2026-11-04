# NASVEN ISP — INTERNET SERVICE PROVIDER PLAN

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN
**CIN:** U62011MP2026OPC087708
**Status:** DRAFT — Sir ke approval ke liye
**Scope:** Swadeshi Internet Service Provider — connectivity se lekar full Atmanirbhar bundle tak
**Master vision:** `plan/atmanirbhar-digital-bharat-vision.md` (Pillar 5, Phase P3)

---

## 1. Why ISP (kyon chahiye)

1. **Atmanirbhar Bharat adhura hai connectivity ke bina** — data, cloud, AI sab apne honge, lekin internet ka wire bhi swadeshi hona chahiye.
2. **Bundle ki taakat** — Internet + NASVEN Suite + NASVEN Cloud + Email ek hi bill me. Koi foreign ISP ye offer nahi kar sakta.
3. **Rural / semi-urban shuruaat** — registered office area (Gindorhaat/Rajgarh/Biaora, MP) se shuru — jahan bade players ki seva kamzor hai.
4. **Startup support** — jo startups server rakhna chahte hain unhe internet + managed server ek saath milega.

---

## 2. Regulatory Path (India — DoT)

> ⚠️ **Eligibility gate (2026 Rules):** `Telecom Authorisation Rules, 2026` (G.S.R. 513(E)) ke Rule 5
> ke under **sirf company apply kar sakti hai — One Person Company (OPC) excluded hai**.
> NAVASANGANAKAH is an OPC, isliye **pehla regulatory kadam entity conversion hai**:
> OPC → Private Limited (Companies Act ke mandatory conversion trigger — paid-up capital
> ₹50 lakh ya turnover ₹2 crore — ke pehle hi, ISP ke liye khud se karna hoga).
> Conversion ke baad hi neeche ka route applicable hoga.

| Option | Kya hai | Entry cost (paid-up equity) | Fit |
| :-- | :-- | :-- | :-- |
| **ISA-VNO (Internet Service Authorisation — VNO)** | Kisi bade telco (BSNL/Reliance/Airtel) ke network par apne brand me internet bechna | ₹1 lakh (circle/metro) / ₹10 lakh (national) | ✅ **Pehla kadam — Pvt Ltd conversion ke baad yahi shuru karein** |
| **ISA-NSO (Internet Service Authorisation — NSO)** | Khud ka network, khud ka AS number, IP pool, DNS, peering | ₹1 lakh (circle/metro) / ₹10 lakh (national) | 🔵 Baad me, VNO se revenue ke baad |

**Shuruaati route:** OPC → Pvt Ltd conversion → ISA-VNO → revenue + customer base → ISA-NSO.
(2026 Rules ne purane "UL-VNO/ISP license" ko "Service Authorisation" me badal diya hai —
Internet Service Authorisation VNO/NSO, 20 saal ki validity. Telecom eServices Portal se
online application; vishesh license advisor se process confirm karein — ye document
regulatory advice nahi hai.)

---

## 3. Technical Architecture

```text
                    ┌─────────────────────────────┐
  Upstream  ───────▶│  NASVEN Core (existing VPS) │
  (leased BW)       │  Caddy, DNS, Billing, Mesh  │
                    └──────────────┬──────────────┘
                                   │ WireGuard mesh (10.100.0.x)
              ┌────────────────────┼────────────────────┐
              ▼                    ▼                    ▼
        Fiber (town)          WISP (rural)        Bundled CPE
        GPON / Ethernet       Wireless 5GHz      router + Suite login
```

- **Upstream:** Bandwidth lease (BSNL ya bade telco) — VNO model.
- **Last mile:** **Fiber** (shahari/नगर) + **WISP wireless** (gramin) hybrid — rural me wireless kam capex, jaldi rollout.
- **Core reuse:** Existing sovereign VPS infra, WireGuard mesh, khud ka DNS resolver.
- **Billing:** NASVEN Suite ke **Books module** (GST invoicing) se hi ISP billing — alag software nahi.
- **Peering:** Baad me NIXI peering (cost kam, speed behtar).

---

## 4. Bundled Offerings (Yahi USP hai)

| Plan | Kya milega | Target |
| :-- | :-- | :-- |
| **Ghar** | Internet + NASVEN Suite (Community Free) | Ghar, chhote vyapar |
| **Startup** | Internet + Managed Server (NASVEN Cloud) + Suite Pro | Naye startups |
| **Vidyalaya** | High bandwidth + School ERP + Scholar Register + TC + email | Schools/Gurukuls |
| **Vyapari** | Internet + CRM + Books (GST) + billing | Dukan, business |

> "Internet kharido, poora digital dhandha muft" — is line se bechna hai.

---

## 5. Phases

| Phase | Samay | Content |
| :-- | :-- | :-- |
| **P0** | Turant | OPC → Private Limited conversion (2026 Rules eligibility ke liye) |
| **P1** | ISA-VNO authorisation ke baad | 1 taluka pilot (Rajgarh/Biaora area), 100–200 gharak, WISP se |
| **P2** | +6–12 mahine | District expansion, Fiber in town, bundle plans live |
| **P3** | +1–2 saal | MP circle me vistaar, NIXI peering, ISA-NSO ki taiyari |
| **P4** | +2 saal | ISA-NSO (full ISP), khud ka AS number, national vision |

> P3/P4 master roadmap ke anusar 3–5 saal ki window me fit hote hain.

---

## 6. Risks & Mitigations

| Risk | Mitigation |
| :-- | :-- |
| OPC eligibility (2026 Rules) | P0: OPC → Pvt Ltd conversion pehle; ISA-VNO application uske baad hi |
| License process lamba / reject | ISA-VNO entry (sabse halka: ₹1 lakh circle/metro equity), advisor ke saath file karna |
| Jio/Airtel se competition | Rural first + bundle value + local service (Sir ki bhumika: local trust) |
| Capex (fiber/poles) | WISP wireless se shuru — kam nivesh, ROI jaldi |
| Uptime/reliability | Redundant upstream (2 telco), backup wireless link, existing HA mesh |
| Regulatory change (DoT rules) | Compliance calendar, license advisor retainer |

---

## 7. Sambandhit Documents

| Document | Topic |
| :-- | :-- |
| `plan/atmanirbhar-digital-bharat-vision.md` | Master vision (Pillar 5) |
| `plan/frontend-and-infrastructure-roadmap.md` | VPS HA + mesh blueprint (ISP core isi par) |
| `rules/03-infrastructure-vps.md` | Infrastructure constitution |