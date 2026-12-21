# EMMIS — Sikkim School Academic & Administrative Monitoring Framework

Requirements, proposal documents, and interactive **Bootstrap 5.3** visual review prototype for integrating the **Sikkim School Quality Monitoring and Mentoring Framework** (Gazette Notification `No. 480/Adm/Edn`, dated `05/09/2026`) into **EMMIS**.

> **Note:** Keep this repository **Private** because it contains a commercial proposal and internal review notes.

## Repository Contents

| Path | Description |
| :--- | :--- |
| `Notification - SIkkim Sch Qly Monitoring & Mentoring Framework.pdf` | Official Sikkim Government Gazette notification (`No. 480/Adm/Edn`, 05 Sep 2026) |
| `School Academic & Administrative Monitoring Framework.pdf` | Draft framework + Classroom Observation Tool (pp. 6–8) + 22-section School Monitoring Format (pp. 9–14) |
| `PRO_V2_NS.docx` | Technical & commercial proposal for EMMIS integration |
| `prototype/` | Interactive Bootstrap 5.3 client review prototype (no build step required) |

## Prototype Highlights (`prototype/`)

- **Simulated EMMIS SSO Login** with role & jurisdiction scoping:
  - State / HQ (PME & VSK), IT Cell / Admin, District (CEO / DIET), Block (AD / DD / JD / BRC), Cluster (CRCC / BRCC / AEO), School Head (HoI), Subject Teacher
- **PC / Tablet / Mobile × Portrait / Landscape** real-viewport iframe preview switcher
- **Academic Year-Wise Viewing** (`2026-27` Current, `2025-26` & `2024-25` Read-Only Archive) + Year-over-Year comparison chart
- **Cluster-Only Visit Schedule Maker** (strictly enabled for `Cluster` role)
- **Geo-Fenced Check-In & Live Camera Photo Capture** simulators (mock-GPS block, missing-GIS fallback, child-safeguarding reminder, gallery disabled)
- **EMMIS Pre-Fill vs. Ground Reality Mismatch Alerts** (auto-creates ATTs instead of silently overwriting EMMIS master data)
- **Dynamic Form Builder (JSON Schema)** & **Live Permission Matrix**
- **ATT / ATR / ANTR** tracking, cluster workload feasibility report, and print/PDF view
- **Online-Only Phase 1** (offline sync deferred for a later phase)
- **Built-in 12 SRS Clarification Questions** drawer for client walkthroughs

## Running the Prototype Locally

1. **Recommended (for smooth iframe device preview & `localStorage` sharing):**
   ```powershell
   # Using any static HTTP server inside prototype/, e.g. Node:
   npx serve prototype
   ```
   Then open the displayed localhost URL in Chrome/Edge.
2. **Quick open:** Double-click `prototype/index.html` directly in a browser.
