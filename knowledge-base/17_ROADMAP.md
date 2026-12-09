# 17 — Roadmap & delivery plan

Start with security and daily workflow, not all AI agents. No delivery estimates promised; implementation depends on existing code and integrations. Each milestone produces a working vertical slice, reviewed migrations/tests and updated KB.

| Milestone | Status | Scope | Exit criteria |
|---|---|---|---|
| M00 Discovery | accepted (2026-12-09) | inspect repo, confirm stack, decide name and scope, synthetic fixtures, requirements traceability | docs-only repo → React/TS/Supabase recorded; traceability started; no production data |
| M01 Foundation | accepted for G1 core (2026-12-09) | auth, tenant/artist membership, invitations, scoped agency/management/member routes, RLS, storage, safe projections, audit | T01–T08 + T06 revoke passed; T33 backup still open; CI still open |
| M02 Booking CRM | in progress / venues+calendar tested (2026-12-09) | artist, organization, venue, contacts, opportunities, pipeline, offers/holds, booking confirmation, calendar, publications | Venue-linked bookings + agency Kalender passed; contacts/dedupe/booker assignments still open |
| M03 Shared operations | not started | artist/management dashboard, availability, approvals, riders, gig sheet, tasks, finance basic | management can coordinate only assigned artist; published logistics and optional finance validated |
| M04 Venue Intelligence | not started | source registry, CSV import, dedupe, structured research, evidence and fit, review queue | source-backed leads, no fake contacts, rights checks |
| M05 Tour Optimizer | not started | anchor trigger, route adapter, corridor search, schedule validation, marginal economics, candidate map/list | G3 route tests; fictional Stockholm/Malmö scenario reproducible |
| M06 Outreach & inbox | not started | dedicated mail integration, drafts, approval, follow-ups, reply extraction, suppression, pause, digest | G4; test-only send until launch authorization |
| M07 Radar & revenue | not started | signals, audience imports, repeat bookings, fee/priority recommendations | explainable insights with real evidence, no automatic promises |
| M08 Live pilot | not started | verified artist mandate, data rights, dedicated accounts, rollout and observability | G5; owner authorizes real data/sends explicitly |
| M09 Scale | not started | calibrated scoring, additional artists, multi-gap tours, invoicing/signing integrations | evidence of workload reduction and profitable bookings before expansion |

## Before contract vs after
Before contract: build M01–M02 with synthetic artist, demo portal, manual CRM and safe publication; prototype route algorithm using fake data. No real artist assets, pitches, personal data or paid service commitments without authorization. Obtain owner/management feedback. After contract: verify artist inputs, invite users, confirm data processing and roles, connect dedicated mailbox only after review, pilot a small number of known buyers. Expand on measured conversion and active time, not prospect volume.

## First implementation ticket set
- FND-01 done — inspect repository, record stack and migration strategy; initialize traceability file.
- FND-02 done — schema for agencies, artists, memberships, invitations; scoped composite FKs and indexes.
- FND-03 done — auth/role context, invitation acceptance, membership revoke; wrong recipient/reuse/expiry/T06 tested.
- FND-04 done — internal sample gig and portal publication projection; portal denied on internal tables.
- FND-05 done — private storage policies and safe document read; seeded fake document, cross-scope tests.
- FND-06 done — separate agency/management/member routes; Swedish aurora shell; real test identities.
- FND-07 done for local gate — lint/typecheck/build/RLS/E2E run; docs updated. CI pipeline still open.

## M02 ticket notes (2026-12-09)
- Done: organizations, opportunities (+ private notes), holds, versioned offers, acceptance evidence, atomic `confirm_gig`, outbox `gig.confirmed`, Affärer UI, reuse M01 publish.
- Done: minimal `venues` (name/city/address), nullable `venue_id` on opportunities/gigs, `set_opportunity_venue`, agency `artist_calendar` + Kalender UI (Stockholm), expired holds free dates.
- Open: contacts, full pipeline board, CRM-05 dedupe/merge, booker assignment scope, CI.

## Definition of done
Requirement linked to code/test, UI loading/empty/error states, permission tested with direct requests, migration reviewed, no secret or PII leak, logs redacted, docs updated, rollback explained, manual acceptance steps, actual test results, open risks. New features default disabled if external effect or commercial commitment. Owner approves material decisions, not every code choice.
