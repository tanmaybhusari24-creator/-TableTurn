# TableTurn Release 1.0 — Slice 1 Design Document

## Confirmed Decisions (1–4)
- DEC-001 to DEC-004 as logged in `DECISIONS.md` (agreed with Lavanya Reddy).

## Provisional Assumptions (5–11)
- DEC-005 to DEC-011 as logged in `DECISIONS.md` (accepted as working basis for Release 1.0).

## Scope (Slice 1)
- Multi-tenancy (`companyId` scoping; cross-tenant access returns 404).
- Outlets & 8 counters per site (`CYB`, `GACHI`, `NANAK`).
- Staff auth & RBAC (`POST /api/v1/auth/login`, `GET /api/v1/outlets/{id}/menu`, `GET /api/v1/health`).
