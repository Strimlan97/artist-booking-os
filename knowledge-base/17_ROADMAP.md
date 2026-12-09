# 17 — Roadmap & delivery plan

Start with security and daily workflow, not all AI agents. No delivery estimates promised; implementation depends on existing code and integrations. Each milestone produces a working vertical slice, reviewed migrations/tests and updated KB. All milestones status NOT STARTED.

| Milestone | Scope | Exit criteria |
|---|---|---|
| M00 Discovery | inspect repo, confirm stack, decide name and scope, synthetic fixtures, requirements traceability | approved plan; unknowns logged; no production data |
| M01 Foundation | auth, tenant/artist membership, invitations, scoped agency/management/member routes, RLS, storage, safe projections, audit | G1; actual isolated role sessions; mock demo |
| M02 Booking CRM | artist, organization, venue, contacts, opportunities, pipeline, offers/holds, booking confirmation, calendar, publications | G2 core; complete synthetic booking journey |
| M03 Shared operations | artist/management dashboard, availability, approvals, riders, gig sheet, tasks, finance basic | management can coordinate only assigned artist; published logistics and optional finance validated |
| M04 Venue Intelligence | source registry, CSV import, dedupe, structured research, evidence and fit, review queue | source-backed leads, no fake contacts, rights checks |
| M05 Tour Optimizer | anchor trigger, route adapter, corridor search, schedule validation, marginal economics, candidate map/list | G3 route tests; fictional Stockholm/Malmö scenario reproducible |
| M06 Outreach & inbox | dedicated mail integration, drafts, approval, follow-ups, reply extraction, suppression, pause, digest | G4; test-only send until launch authorization |
| M07 Radar & revenue | signals, audience imports, repeat bookings, fee/priority recommendations | explainable insights with real evidence, no automatic promises |
| M08 Live pilot | verified artist mandate, data rights, dedicated accounts, rollout and observability | G5; owner authorizes real data/sends explicitly |
| M09 Scale | calibrated scoring, additional artists, multi-gap tours, invoicing/signing integrations | evidence of workload reduction and profitable bookings before expansion |

## Before contract vs after
Before contract: build M01–M02 with synthetic artist, demo portal, manual CRM and safe publication; prototype route algorithm using fake data. No real artist assets, pitches, personal data or paid service commitments without authorization. Obtain owner/management feedback. After contract: verify artist inputs, invite users, confirm data processing and roles, connect dedicated mailbox only after review, pilot a small number of known buyers. Expand on measured conversion and active time, not prospect volume.

## First implementation ticket set
- FND-01 inspect repository, record stack and migration strategy; initialize traceability file.
- FND-02 create schema for agencies, artists, memberships, invitations, assignments; scoped composite FKs and indexes.
- FND-03 implement auth/role context and invitation acceptance/revocation; test wrong recipient and stale session.
- FND-04 create internal sample gig and portal publication projection, deny external access to internal tables.
- FND-05 private storage policies and safe document read; seeded fake document, cross-scope tests.
- FND-06 separate navigation/layouts and dashboard, role switching only for valid grants; use real test identities.
- FND-07 CI, audit and test report; run lint/typecheck/build/RLS/E2E, update docs.

## Definition of done
Requirement linked to code/test, UI loading/empty/error states, permission tested with direct requests, migration reviewed, no secret or PII leak, logs redacted, docs updated, rollback explained, manual acceptance steps, actual test results, open risks. New features default disabled if external effect or commercial commitment. Owner approves material decisions, not every code choice.
