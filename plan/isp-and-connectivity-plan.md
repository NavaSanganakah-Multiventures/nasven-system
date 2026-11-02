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

| Option | Kya hai | Entry cost | Fit |
| :-- | :-- | :-- | :-- |
| **UL-VNO (Virtual Network Operator)** | Kisi bade telco (BSNL/Reliance/Airtel) se bandwidth lease karke apne brand me bechna | Kam (bank guarantee ₹ lakhs me) | ✅ **Pehla kadam — yahi shuru karein** |
| **Full ISP License (UL)** | Khud ka network, khud ka AS number, IP pool, peering | Zyada (bank guarantee ₹ crores scale ke hisab se) | 🔵 Baad me, VNO se revenue ke baad |

**Shuruaati route:** UL-VNO → revenue + customer base → full UL ISP.
(DoT NCR / DoT MP circle me application; vishesh license advisor se process confirm karein — ye document regulatory advice nahi hai.)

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
| **P1** | VNO license ke baad | 1 taluka pilot (Rajgarh/Biaora area), 100–200 gharak, WISP se |
| **P2** | +6–12 mahine | District expansion, Fiber in town, bundle plans live |
| **P3** | +1–2 saal | MP circle me vistaar, NIXI peering, full UL ISP ki taiyari |
| **P4** | +2 saal | Full ISP license, khud ka AS number, national vision |

> P3/P4 master roadmap ke anusar 3–5 saal ki window me fit hote hain.

---

## 6. Risks & Mitigations

| Risk | Mitigation |
| :-- | :-- |
| License process lamba / reject | UL-VNO entry (aasaan), advisor ke saath file karna |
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