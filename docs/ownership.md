| Area | Owner | Scope |
| :--- | :--- | :--- |
| Multi-Tenant Schema & Data Import | Yanshika Singh | PostgreSQL/Prisma schema, tenant isolation, idempotent menu/employee loader (all 103 menu & 411 employee rows, duplicate handling, row-by-row report), and decision log maintenance. |
| Subsidy Engine, Wallets & Billing | Abhineet Saxena | Configurable per-company `subsidy_rules`, Halcyon midnight-shift start-date attribution, leaver wallet freeze/refunds, daily cap enforcement, and monthly bill generation (exact sum + rounding note). |
| Repo, CI/CD & Staging Infra | Tanmay Bhusari | GitHub repo/PR checks, Docker setup, Redis/BullMQ queues, Render staging, health check, backup/restore drill, and load/security verification. |
| Ordering API & Checkout Flow | Surya V | Auth/RBAC, self-service ordering (`POST /api/v1/orders`), multi-counter partial-checkout exclusion on sold-out items, refunds, and idempotency. |
| Kiosk UI & Counter KDS Screens | Tanmay Bhusari | 21" kiosk & mobile ordering flow, live counter ticket screens (Socket.io <=2s updates), sold-out indicators, and release demo prep. |
