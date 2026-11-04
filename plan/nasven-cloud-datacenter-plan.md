# NASVEN CLOUD & DATACENTER — SOVEREIGN AWS-CLASS PLATFORM PLAN

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN
**CIN:** U62011MP2026OPC087708
**Status:** DRAFT — Sir ke approval ke liye
**Scope:** Apna poora AWS/Google jaisa cloud — bade se bade servers, compute, storage, network — 100% India me
**Master vision:** `plan/atmanirbhar-digital-bharat-vision.md` (Pillar 2 + Pillar 4)

---

## 1. Lakshya (लक्ष्य)

1. **Poora AWS jaisa platform** — VMs, storage, database, network, DNS, billing — sab self-service, apne control me.
2. **Bade se bada server khada karna** — high-capacity compute, GPU aur storage nodes ka khud ka infrastructure.
3. **AWS se mukti** — abhi AWS Mumbai VPS par chal rahe hain; lakshya 100% apne servers par migrate hona.
4. **Startups ko dena** — jo apna server rakhna chahte hain, unhe sasta managed cloud.
5. **Data 100% India me** — koi foreign cloud, koi foreign hardware dependency nahi.

---

## 2. Cloud Platform Components (AWS kya deta hai → NASVEN kya dega)

| AWS Service | NASVEN Equivalent | Technology |
| :-- | :-- | :-- |
| EC2 (virtual machines) | **NASVEN Compute** | Proxmox VE (KVM/LXC) → baad me Kubernetes |
| S3 (object storage) | **NASVEN Store** | Ceph RGW ya MinIO (S3-compatible) |
| EBS (block storage) | **NASVEN Volume** | Ceph RBD (replicated, failover-safe) |
| VPC (private network) | **NASVEN Net** | SDN + existing WireGuard mesh (10.100.0.x) |
| RDS (managed database) | **NASVEN DB** | Managed PostgreSQL (existing stack) |
| IAM (users/roles) | **NASVEN Identity** | Existing universal users table + RBAC |
| Route53 (DNS) | **NASVEN DNS** | Own DNS resolvers + Caddy |
| ELB (load balancer) | **NASVEN LB** | Caddy / HAProxy cluster |
| CloudWatch (monitoring) | **NASVEN Watch** | Prometheus + Grafana + alerts |
| Billing/Metering | **NASVEN Meter** | Usage metering + Books module (GST invoice) |
| Bedrock (AI APIs) | **NASVEN AI APIs** | Self-hosted inference (vLLM/Ollama) on GPU nodes |

> **Ek hi console** — NASVEN Cloud Console se customer: VM banao, volume lagao, DNS banao, bill dekho — bina AWS jaaye.

---

## 3. Hardware Ladder (बड़े से बड़ा server — dheere-dheere)

### Tier 1 — Shuruaat (3–4 servers, khud ka rack)

> Ceph 3-replica ke liye 3 storage hosts minimum (upar Section 4 ka niyam dekhein).
> 3 servers ka compact start: compute+OSD, compute+OSD, storage+OSD — har node par
> Ceph OSD co-located, 3-host failure domain banayein.

| Node type | Spec (reference) | Kaam |
| :-- | :-- | :-- |
| Compute node | 2× AMD EPYC 32-core, 512GB RAM, 2× 2TB NVMe | VMs/containers (Suite + customers) |
| Storage node | 2× Xeon, 128GB RAM, 8× 16TB HDD + NVMe cache | Ceph object/block storage |
| GPU node | 1–2× NVIDIA A100/H100 80GB | AI inference + training |
| Backup node | 1× Xeon, 64GB RAM, 12× 12TB HDD | Nightly backups + offsite copy |

### Tier 2 — Full Rack (8–12 servers)
- 3× compute, 2× storage, 2× GPU, 1× backup, network switch + KVM
- Redundant UPS + dual power feed

### Tier 3 — Multiple Racks (apna datacenter room)
- Compute zone, storage zone, GPU zone alag racks
- Precision cooling, 3-phase power, generator/solar backup

### Tier 4 — Apna Datacenter Building
- Dedicated building, dual upstream connectivity, BGP + NIXI peering
- Khud ke GPU/server hardware (Pillar 4 — Make in India) isi par chalega

---

## 4. Phase-wise Execution

| Phase | Samay | Content | Branch idea |
| :-- | :-- | :-- | :-- |
| **C1** | 0–6 mahine | **3 apne servers** (colocation ya office) — Proxmox + Ceph 3-replica (host failure domain), Suite ko AWS se migrate | `feat/cloud-c1-own-servers` |
| **C2** | 6–12 mahine | Cloud Console beta — VM/storage/DB self-service (pehle khud ke customers + startups) | `feat/cloud-c2-console` |
| **C3** | 12–18 mahine | GPU node cluster + NASVEN AI APIs (inference as service) | `feat/cloud-c3-gpu-ai` |
| **C4** | 18–24 mahine | Full rack + metering/billing live + backup/disaster-recovery automated | `feat/cloud-c4-production` |
| **C5** | 2–5 saal | Apna datacenter building + BGP/NIXI + full public cloud | `feat/cloud-c5-datacenter` |

> **Ceph niyam:** Default 3-replica pool ko `active+clean` state ke liye kam se kam **3 hosts**
> chahiye (har host par OSD; production guidance me 3 replicas ke liye 4 nodes recommended hai).
> 1–2 servers se shuru karna ho to pehle **ZFS replication** use karein — Ceph tabhi when 3 host
> ready ho jayein. Isliye C1 me 3 servers fixed hain.
>
> Har phase ke baad: cost review + next phase fund pichhli kamai se (vision ka niyam).

---

## 5. Big Server Build — Reference Costs (India, approx)

| Item | Approx cost (₹) | Note |
| :-- | :-- | :-- |
| Compute server (EPYC 32c, 512GB) | 8–15 lakh | Naya enterprise-grade |
| Compute server (refurbished) | 2–4 lakh | Shuruaat me sasta option |
| Storage server (128TB) | 6–10 lakh | Ceph ke liye |
| GPU server (A100 80GB ×1) | 15–25 lakh | AI ke liye |
| GPU server (H100 80GB ×1) | 30–45 lakh | Agli peedhi |
| Rack + switch + UPS | 5–10 lakh | 42U rack setup |
| Cooling + electrical (room) | 10–25 lakh | Datacenter room banane par |
| Monthly colocation (per rack) | 40k–1.5 lakh | Jab tak apna building nahi |
| Power backup (solar + battery) | 5–15 lakh | Rural area ke liye zaroori |

> **Niyam:** pehle refurbished/entry servers se shuru, revenue aane par naye bade servers. Kabhi bhi ek saath sab paisa mat lagao — phase-wise.

---

## 6. Power, Cooling, Network (Datacenter ke teen aadhar)

1. **Power:** 3-phase supply + online UPS + generator/solar. Rural location me solar strong option (kam kharcha, atmanirbhar).
2. **Cooling:** shuruaat me precision AC (1.5–2 ton per rack), baad me hot/cold aisle design.
3. **Network:** dual ISP uplinks (existing ISP plan se jude), failover automatic; C5 me khud ka AS number + BGP + NIXI peering.
4. **Security:** physical (CCTV, biometric) + logical (existing rules/02-security.md — TLS, least privilege, fail-fast).

---

## 7. Risks & Mitigations

| Risk | Mitigation |
| :-- | :-- |
| Capex bada hai | Phase-wise, refurbished se shuru, revenue-funded growth |
| Power cut (rural) | UPS + solar + generator, graceful shutdown automation |
| Hardware failure | Ceph replication (3 copies), spare node ready, monitoring alerts |
| Cooling failure | Temperature sensors + auto-alert + backup AC |
| AWS migration risk | C1 me parallel run (AWS + apna server dono), data sync, phir cutover |
| Bandwidth cost | ISP plan (own connectivity) se long-term cost kam |

---

## 8. Sambandhit Documents

| Document | Topic |
| :-- | :-- |
| `plan/atmanirbhar-digital-bharat-vision.md` | Master vision (Pillar 2, 4) |
| `plan/isp-and-connectivity-plan.md` | Connectivity (cloud ka network aadhar) |
| `plan/frontend-and-infrastructure-roadmap.md` | VPS HA + WireGuard mesh blueprint |
| `rules/03-infrastructure-vps.md` | Infrastructure constitution |
| `rules/02-security.md` | Security constitution |