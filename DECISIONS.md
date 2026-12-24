# Decision Log — TableTurn (Plateful Food Courts Pvt. Ltd.)

## Confirmed Decisions (Agreed with Lavanya Reddy)
- DEC-001 (Q1): Halcyon night-shift dinner (8:00 PM–2:00 AM) allowance belongs to the shift's start date.
- DEC-002 (Q2): No ordering on behalf of colleagues; each employee orders from their own wallet.
- DEC-003 (Q3): No per-employee override; use company contract rules from BRD Section 11.
- DEC-004 (Q4): On `Left` status, wallet is frozen and refunded by the company on request.

## Provisional Assumptions (Working Basis for Release 1.0)
- DEC-005 (Q5): Partial refunds refund the employee share to wallet, reduce company monthly share proportionally, and do not restore daily subsidy cap.
- DEC-006 (Q6): Map `CT` counter code to Coffee; flag unmapped codes in import report.
- DEC-007 (Q7): Map `B/L` slot to Breakfast & Lunch; blank `SLOT` defaults to `ALL_DAY`.
- DEC-008 (Q8): Blank `PRICE` rows are skipped/flagged in report; duplicate `CODE` rows per site are deduplicated deterministically and logged.
- DEC-009 (Q9): Keep `CYB` prices as-is on import (verify against `Read me` note) rather than blindly adding Rs 10 twice.
- DEC-010 (Q10): Blank `STATUS` defaults to `ACTIVE`; blank/`see contract` `MEAL_RULE` falls back to Section 11 contract rule (flagged as corrected).
- DEC-011 (Q11): Store amounts in paise, show 2 decimals on monthly bill, keep `"GST included"` note without extra tax breakdown.
