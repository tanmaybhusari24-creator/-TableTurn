TableTurn Release 1.0 — Design Document
1. Data Model (Multi-Tenant PostgreSQL / Prisma)

* Tenants & sites:tenant_id scoping across all tables (cross-tenant access returns not found); sites for Cyber Towers (CYB), Gachibowli (GACHI), and Nanakramguda (NANAK) with timezone and currency metadata.
* Counters & menus: 8 counters per site (North Indian, South Indian, Chinese, Biryani, Healthy Bowls, Juice, Chaat, Coffee) with normalized codes; menu_items storing GST-inclusive integer/paise prices, veg_flag, slot, daily_cap, sold_out_flag, and soft-inactive state (is_active).
* Companies, subsidies & wallets: companies (mapping HB, OS, QA, VS, NF to full names), subsidy_rules (Vantara 100% lunch 12–3 pm, Orbitline 50%, Quillstone Rs 100/day cap, Neerja none, Halcyon dinner 8 pm–2 am), employees (Active/Lef, optional override), and wallets (balance + daily subsidy usage snapshot at order time).
* Orders, tickets & billing: orders, order_lines (recording partial-checkout exclusions), kitchen_tickets (per-counter routing and state transitions), refunds (immutable ledger), monthly_bills (exact sum of employee rows + rounding note), and import_batches (row-by-row audit counts).

 2. File Import & ETL Pipeline

* Background ingestion: POST /api/v1/imports/menu (and the matching employee sample loader) runs via BullMQ/Redis using batch checksums and natural-key upserts so re-running produces no duplicates.
* Auditability: Deduplicate exact matches on import (5 duplicate EMP_IDs, 6 duplicate menu CODE`s), while emitting a row-by-row report that accounts for all 103 menu rows and 411 employee rows.
* Normalization & confirmed rules:
* Map short codes (HB, OS, QA, VS, NF) to full company names.
* Normalize price strings (Rs 110, 40/-, 140 incl GST) to numeric GST-inclusive values; quarantine/hold unresolved blank prices (P343, P370, P376) for confirmation.
* Normalize counters (including CT mapping) and slots (B/L → Breakfast & Lunch; blank → All day), and load the 22 ACTIVE = N rows as inactive on Day 1.



3. Measurable Targets (BRD Section 10)

* Peak throughput: Handle ≥1,500 orders in 15 minutes (~1.67 orders/s sustained with burst headroom at Cyber Towers) and p95 order API latency <500 ms.
* Counter updates: Kitchen display tickets update in ≤2 seconds without manual refresh (R15).
* Kiosk speed: Median kiosk checkout faster than manual cashier queues (target <45s end-to-end).
* Security & isolation: Passwords hashed with Argon2id/bcrypt, server-enforced RBAC, and 100% of cross-tenant tests returning not foun.
* Resilience: Automated PR test/build gates, staging uptime target ≥99.5%, and one verified backup-and-restore test prior to release.
 4. Risks & Mitigations

* Rush-hour overselling / race conditions: Enforce atomic daily-cap checks (e.g., 400 biryanis at Cyber Towers) in DB transactions/Redis locks; on multi-counter checkout conflicts, exclude only sold-out items/counters and proceed with available items.
* Dirty or incomplete data: Quarantine ambiguous/blank rows with explicit report statuses rather than silently dropping totals.
* Billing & rounding drift: Lock subsidy rules at order time, keep immutable refund entries, compute Total company share as the exact sum of employee rows, and surface any rounding delta as a note.
* Wi-Fi / device drops: Support idempotent order retries on kiosks/phones and automatic Socket.io reconnect/resync on counter tablets.
