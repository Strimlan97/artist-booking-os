# 11 — Finance, gage & commission

FIN-01: record contractual gage and commission policy per artist and gig revision. Store `fee_minor`, currency, VAT treatment pending/confirmed, commission basis (gross fee ex VAT or agreed eligible amount), commission bps, excluded reimbursements, agreed deductions and who pays each cost. Never assume a tax rate or that agency is principal vs agent. Confirm with accountant and contract; invoice creation remains draft until verified. Separate artist fee, agency commission, expenses, VAT and collected amounts; no payment custody in MVP.

## Economics
For fixed-fee example only (all amounts ex VAT, commission on full eligible fee):
- Agency commission = eligible fee * commission_bps / 10,000, explicit rounding policy (proposed nearest minor unit, half-up). Agency contribution = commission - agency-borne incremental costs.
- Artist contribution = fee - agency commission - artist-borne incremental costs (if commission is deducted from artist's fee; other structures require explicit model).
- Marginal tour contribution = contribution with extra gig - contribution without it, including extra fuel, vehicle, hotel, food, wages, technical costs, tolls and reimbursed costs without double-counting. Fixed sunk costs not treated as incremental. Unknown costs result provisional, not zero.
- Forecast weighted commission = sum of estimated eligible fee * commission rate * estimated win probability; separate unweighted pipeline, contracted commission, earned and collected. Probabilities initially manual/configurable, later calibrated from outcomes. Report actual costs and cash separately.

FIN-02: support fixed fee initially; later guarantee plus share, ticket split or corporate price. Define guarantee, split base (gross/net ticket income), fees, deductions, tax, settlement evidence, minimum, cap and currency in validated terms; no calculation without required fields. FIN-03: fee recommendation based on approved floor, prior deals, event type, season, capacity, demand, route cost and date availability; insufficient history -> rule-based range with explicit assumptions. No autonomous negotiation or misleading market pricing.

## Settlement & visibility
Create draft artist settlement from agreed terms + approved actual costs. Reconcile receipts to actual invoice references; statuses draft/approved/invoiced/partially_paid/paid/disputed/void, record reversals rather than deleting. Management finance_read sees artist-facing terms, artist deductions, contractual commission and artist payable only. Members no default commercial access. Agency sees own contribution, expected and received commission, aging and overdue payments. FIN-04: distinguish booked vs earned vs collected and currency; don't mix gross fee with agency turnover. FIN-05: audit revisions; CSV export scoped and logged, escape spreadsheet formula injection. FIN-06: test rounding, partial payments, zero fee, below floor, cost attribution, multi-currency and absent VAT decision.

## Example (synthetic)
Anchor 40,000 SEK + optional gig 25,000 SEK. At 15% commission on full eligible gage, extra commission 3,750 SEK; extra artist contribution after 5,000 SEK artist-borne incremental cost = 16,250 SEK. If agency pays 1,000 SEK separately, agency extra contribution = 2,750 SEK. No tax or actual fee assumption implied.
