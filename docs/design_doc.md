# TableTurn Release 1.0 — System Design Document (v1.1)
**Client:** Plateful Food Courts Pvt. Ltd.  
**Delivery Partner:** LogicVeda Technologies  
**Date:** 26 December 2026  

---

## 1. Data Model (Multi-Tenant PostgreSQL + Prisma)

All domain tables include `tenant_id` for strict operator isolation (cross-tenant requests return `404 Not Found`).

* **`tenants`**: `id`, `name`, `code`, `created_at`
* **`sites`**: `id`, `tenant_id`, `code` (`CYB`, `GACHI`, `NANAK`), `name`, `timezone` (`Asia/Kolkata`), `currency` (`INR`), `is_active`
* **`counters`**: `id`, `tenant_id`, `site_id`, `code` (`NI`, `SI`, `CH`, `BR`, `HB`, `JU`, `CF`, `CT`), `name`, `is_active`
* **`companies`**: `id`, `tenant_id`, `code` (`VS`, `OS`, `QA`, `NF`, `HB`), `name` (`Vantara Systems`, `Orbitline Software`, `Quillstone Analytics`, `Neerja Fintech`, `Halcyon BPO`), `is_active`
* **`company_subsidy_rules`** *(Configurable per company — zero code changes required)*:
  * `id`, `tenant_id`, `company_id` (FK -> `companies.id`), `rule_type` (`FULL_WINDOW`, `PERCENTAGE`, `DAILY_CAP`, `NONE`, `NIGHT_SHIFT_WINDOW`), `percentage` (nullable), `daily_cap_paise` (nullable), `window_start_time` (nullable), `window_end_time` (nullable), `shift_start_date_attribution` (boolean), `effective_from`, `is_active`, `updated_by`
  * Initial seeded rules (editable via Admin UI/API):
    * **Vantara Systems (`VS`)**: `FULL_WINDOW`, 100%, `12:00`–`15:00`
    * **Orbitline Software (`OS`)**: `PERCENTAGE`, 50%, all meals
    * **Quillstone Analytics (`QA`)**: `DAILY_CAP`, Rs 100 (`10000` paise)/day
    * **Neerja Fintech (`NF`)**: `NONE`, 0%
    * **Halcyon BPO (`HB`)**: `NIGHT_SHIFT_WINDOW`, 100%, `20:00`–`02:00`, `shift_start_date_attribution = true`
* **`employees`**: `id`, `tenant_id`, `emp_id` (unique per tenant), `company_id`, `site_id`, `meal_rule_override_id` (nullable; blank/`see contract` resolves dynamically to `company_subsidy_rules`), `status` (`ACTIVE` | `LEFT`)
* **`wallets` & `wallet_ledger`**:
  * `wallets`: `id`, `employee_id`, `balance_paise`, `is_frozen` (`true` when `status = LEFT`), `updated_at`
  * `wallet_ledger`: `id`, `wallet_id`, `order_id` (nullable), `entry_type` (`TOPUP`, `DEBIT`, `REFUND_CREDIT`, `LEAVER_REFUND_HOLD`), `amount_paise`, `created_at`
* **`menu_items`**: `id`, `tenant_id`, `site_id`, `counter_id`, `code`, `name`, `price_paise` (GST-inclusive), `veg_type` (`VEG` | `NON_VEG`), `slot` (`BREAKFAST`, `LUNCH`, `ALL_DAY`), `daily_cap` (nullable), `sold_out` (boolean), `is_active` (boolean; soft-deactivation only)
* **`orders`, `order_lines` & `kitchen_tickets`**:
  * `orders`: `id`, `tenant_id`, `site_id`, `employee_id` (self-only; no colleague ordering), `total_paise`, `company_share_paise`, `employee_share_paise`, `applied_rule_snapshot` (JSONB), `attribution_business_date`, `status`, `created_at`
  * `order_lines`: `id`, `order_id`, `menu_item_id`, `counter_id`, `qty`, `unit_price_paise`, `line_status` (`ACCEPTED` | `EXCLUDED_SOLD_OUT`)
  * `kitchen_tickets`: `id`, `order_id`, `counter_id`, `ticket_no`, `status` (`QUEUED`, `PREPARING`, `READY`, `SERVED`, `REFUNDED`)
* **`monthly_bills` & `monthly_bill_lines`**:
  * `monthly_bills`: `id`, `tenant_id`, `company_id`, `site_id`, `month`, `bill_no`, `total_company_share_paise` (exact sum of `monthly_bill_lines.company_share_paise`), `rounding_note`
  * `monthly_bill_lines`: `id`, `bill_id`, `emp_id`, `meals_count`, `value_paise`, `company_share_paise`
* **`import_batches` & `import_row_logs`**: Tracks every uploaded file and records a row-by-row audit status (`IMPORTED`, `DEDUPLICATED`, `HELD_MISSING_PRICE`, `ERROR`) summing to exact source row counts.

---

## 2. File Loading & ETL Pipeline (`PLATEFUL_COUNTERS_MENU_EMPLOYEES.xlsx`)

* **Ingestion Flow:** `POST /api/v1/imports/menu` (and the employee sample loader) enqueues an asynchronous BullMQ job backed by Redis, returning a batch ID for status and row-report polling.
* **Idempotency:** Natural keys (`(site_id, code)` for menu items; `(tenant_id, emp_id)` for employees) with upsert semantics guarantee that loading the file twice produces identical state with zero duplicate database records.
* **Exact Row Accounting (103 Menu Rows, 411 Employee Rows):**
  * **Menu (`103` rows):**
    * Exact duplicate codes (`P301`, `P309`, `P317`, `P356`, `P371`, `P395` — 6 duplicate rows) are deduplicated on load and logged as `DEDUPLICATED` so all 103 rows appear in the row-by-row report.
    * Price strings (`Rs 110`, `40/-`, `140 incl GST`) normalize to integer GST-inclusive paise. Rows with blank `PRICE` (`P343`, `P370`, `P376`) are logged as `HELD_MISSING_PRICE` (inactive until priced).
    * Counter codes (`NI`, `SI`, `CH`, `BR`, `HB`, `JU`, `CF`, `CT`) normalize to canonical counters; `B/L` maps to Breakfast + Lunch; blank `SLOT` defaults to `ALL_DAY`.
    * All **22 `ACTIVE = N`** rows are loaded with `is_active = false` on Day 1.
  * **Employees (`411` rows):**
    * Exact duplicate `EMP_ID`s (`OS61227`, `QA87444`, `VS44014`, `VS48244`, `VS74047` — 5 duplicate rows) are deduplicated on load and logged as `DEDUPLICATED` so all 411 rows appear in the row-by-row report.
    * Short company codes (`HB`, `OS`, `QA`, `VS`, `NF`) map to full company names.
    * Blank or `"see contract"` `MEAL_RULE` entries resolve dynamically to the company's configured rule in `company_subsidy_rules`.
    * Employees with `STATUS = Left` have `is_frozen = true` on their wallet and cannot place orders.

---

## 3. Measurable Targets (BRD Section 10)

| Area | Target Metric | Verification Method |
| :--- | :--- | :--- |
| **Peak Lunch Throughput** | Sustain **≥1,500 orders in 15 minutes** (~1.67 orders/s sustained, ≥10 orders/s burst) at Cyber Towers with **p95 `POST /api/v1/orders` latency < 500 ms** | k6 load test simulating 1,500 orders in 15 min |
| **Counter KDS Updates** | New tickets and status changes appear on counter tablets in **≤ 2.0 seconds** without manual refresh (`R15`) | Automated Socket.io end-to-end latency assertion |
| **Kiosk & Mobile Speed** | Median kiosk checkout flow completed in **< 45 seconds** (beating manual cashier queues) | Timed UAT walkthrough on 21" kiosk viewport |
| **Security & Tenant Isolation** | Passwords hashed with **Argon2id / bcrypt** (cost ≥12); 100% server-side RBAC; **100% of cross-company/cross-tenant probes return `404`** | Automated security & integration test suite |
| **Backup & Restore** | Full PostgreSQL backup and point-in-time/dump restore completed in **< 10 minutes** with zero data loss | Executed and documented once on staging before release |

---

## 4. Risks & Mitigations

* **Rush-Hour Overselling & Daily Cap Race Conditions:**
  * *Risk:* Concurrent orders during the 12:30–2:00 PM peak exceed daily item caps (e.g., 400 biryanis at Cyber Towers) or sell out-of-stock items.
  * *Mitigation:* Atomic row-level locks (`SELECT ... FOR UPDATE`) / Redis atomic counters decrement remaining cap during checkout. Once a cap hits zero, `sold_out` flips to `true` for the rest of the day. In multi-counter orders, only sold-out items/counters are excluded while available items proceed.
* **Dirty or Incomplete Client Data:**
  * *Risk:* Blank prices, duplicate IDs, or `"see contract"` labels cause import crashes or silent row drops.
  * *Mitigation:* Deterministic normalization rules + row-level status logging (`IMPORTED`, `DEDUPLICATED`, `HELD_MISSING_PRICE`) guaranteeing exact 103-row and 411-row totals.
* **Midnight-Crossing & Refund Accounting Drift:**
  * *Risk:* Halcyon orders between 12:00 AM and 2:00 AM misattribute daily caps, or per-order rounding causes monthly bill totals to mismatch row sums.
  * *Mitigation:* Attribute business date using shift start date (`20:00` start), snapshot subsidy rules on each order, compute `Total company share` strictly as the sum of persisted employee bill rows, and display any rounding delta as a note.
* **Office Wi-Fi / Tablet Disconnects:**
  * *Risk:* Transient Wi-Fi drops on employee phones or counter tablets cause duplicate orders or missed tickets.
  * *Mitigation:* Client-generated `Idempotency-Key` headers on `POST /api/v1/orders` and automatic Socket.io reconnect with `GET /api/v1/kitchen/tickets` state resync.
