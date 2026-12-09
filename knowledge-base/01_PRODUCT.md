# 01 — Product strategy & requirements

## Context and scope
The owner has a full-time job and family commitments, with early mornings/evenings available. Offered a booking role for a Swedish band described as having approximately 200,000 monthly listeners; genre, audience geography, actual ticket demand, fee, availability and mandate are unverified. Target market initially Sweden. The product should allow one person to handle profitable bookings without operating a full-time production office.

## Product principles
- Work by exception: show only items requiring a decision; background work gathers evidence and prepares tasks.
- Anchor gig generates nearby opportunities; no geographically irrational routing.
- Artist is a customer of the agency, not a user of the agency's entire CRM.
- Explicit approvals, accurate data, transparent artist settlement and respectful outreach beat volume.
- Separate gross booked value, agency revenue, collected cash, artist net and marginal tour contribution.
- Build reusable workflow for multiple artists but avoid premature SaaS billing, microservices and marketplace complexity.

## Requirements
| ID | Requirement |
|---|---|
| PR-01 | Agency workspace covers organizations, contacts, venues, opportunities, gigs, calendar, documents and finance. |
| PR-02 | Artist and management get scoped portals with independent login and appropriate information. |
| PR-03 | Research creates source-backed venue/promoter prospects, not invented facts. |
| PR-04 | Confirmed gig can trigger route-constrained opportunity discovery. |
| PR-05 | AI prepares outreach, reply summaries and next actions; owner approves commitments. |
| PR-06 | Generate shared gig sheets, rider versions and actionable production checklists. |
| PR-07 | Show commission, deal profitability and workload in dashboards. |
| PR-08 | Track all events and changes with an audit trail. |
| PR-09 | Mobile decision inbox supports quick reviews. |
| PR-10 | Swedish locale, SEK default, Europe/Stockholm display; extensible currencies and languages. |

## Success measures (targets, not forecasts)
- Active work <=5 hours/week as initial design goal, measured by explicit time logs or session estimates (not invasive tracking). First month baseline before claiming automation savings.
- North star: collected agency contribution / active hours, before owner tax. Also measure booked commission, realization rate, stage conversion, positive reply rate, follow-up latency, days to confirmation, cancellations, route fill rate and incremental artist contribution.
- Data quality: percentage of actionable leads with current source evidence; percentage of invalid contacts; duplicate rate.
- Safety: zero cross-scope data disclosures; zero unauthorized sends and commitments; opt-out enforcement 100% in tests.
- Portal adoption: proportion of gigs with complete shared gig sheet; availability conflicts caught before confirmation.

## MVP exclusions
No public ticket sales, automated autonomous negotiation, dynamic pricing without history, consumer fan database, payment custody, native mobile app, automatic signatures, full accounting ledger, or unrestricted web scraping. Artist management may handle production; agency only owns agreed tasks. No real marketing until mandate and compliance are reviewed.
