# 19 — Changelog & upkeep

## 0.4.0 — 2026-12-09
M02 venues + agency Kalender slice.

Summary: Minimal `venues` (name, city, address) with agency RLS; nullable `venue_id` on opportunities/gigs (promoter stays separate; legacy text venue still allowed). Owner can create/select/attach venue on Affärer. `artist_calendar` projects confirmed gigs and holds for a selected artist; expired holds are marked and do not occupy the date. Kalender UI uses Europe/Stockholm labels and links back to Affärer/Spelningar. Confirm copies venue address into the gig; publish still logistics-only. Portal/other-agency denied on venues, holds and calendar RPC.

Migration: `20261209220000_m02_venues_calendar.sql`.

Tests executed:
- `npm run lint` — exit 0 (warnings only)
- `npm run typecheck` — passed
- `npm run build` — passed
- `npm run test:rls` — 19/19 passed
- `npm run test:crm` — 13/13 passed (prior CRM + venues/calendar)
- `npm run test:e2e` — 1/1 passed

Still open: contacts, CRM-05 dedupe, booker assignments, T33 backup/restore, CI.

## 0.3.0 — 2026-12-09
T06 membership revoke completed; M02 synthetic booking CRM slice added.

Summary: Owner can revoke artist memberships (`revoke_artist_membership` + Artists UI). Revoked managers lose subsequent access to artist rows, publications, documents, storage and `my_workspaces` while keeping the same JWT. CRM flow: create promoter/opportunity with next action, place hold, versioned fixed-fee offer, acceptance evidence, atomic `confirm_gig` (latest terms, approvals, hold validity, schedule conflicts, idempotent outbox), then M01 publish for logistics-only portal view.

Migrations: `20261209210000_m02_crm_and_revoke.sql`. UI: Affärer page, revoke controls, nav update.

Tests executed:
- `npm run lint` — exit 0, oxlint warnings only
- `npm run typecheck` — passed
- `npm run build` — passed
- `npm run test:rls` — 19/19 passed (includes T06)
- `npm run test:crm` — 6/6 passed (happy path, expired hold place/confirm, stale offer, concurrent overlap, cross-scope)
- `npm run test:e2e` — 1/1 passed

Still open: T33 backup/restore, CI, venues/contacts/calendar/dedupe, booker assignments, malware scan beyond `scan_state`.

## 0.2.0 — 2026-12-09
M01 Foundation vertical slice implemented on empty repo.

Summary: React/Vite/TypeScript app + Supabase migrations with RLS, invitations (token UI, no email), agency/management/member portals, sample gig publication, private storage, synthetic seed (2 agencies, 2 artists in Northline), Swedish aurora UI. Added `22_DESIGN_GUIDELINES.md` and `23_TRACEABILITY.md`.

Affected: `web/**`, `supabase/**`, `scripts/**`, `AGENTS.md` workflow docs, roadmap, decisions, tests, fixtures references.

Security: RLS deny-by-default; portal roles cannot SELECT `gig_internal`/`gig_commercial`; storage gated by document classification + publication.

Tests (executed locally 2026-12-09):
- `npm run lint` — exit 0 with 3 oxlint warnings (set-state-in-effect / only-export-components)
- `npm run typecheck` — passed
- `npm run build` — passed
- `npm run test:rls` — 10/10 passed (T01–T05, T07–T08 + extras)
- `npm run test:e2e` — 1/1 passed

Not verified: T06 membership revoke UX, T33 backup/restore, CI pipeline, malware scanning beyond `scan_state` field, production MFA.

Next: M02 Booking CRM or close remaining G1 gaps (revoke + CI).

## 0.1.0 — 2026-12-09
Initial proposed knowledge base for Cursor: agency CRM, artist/management portals, tenant and artist authorization, source-backed venue research, anchor-gig route optimization, outreach safeguards, operations, finance, AI contracts, integrations, tests, milestones, synthetic fixtures and sources. No implementation or tests executed; no real artist data. Decisions pending owner review. Technical/legal sources checked at document creation; recheck before connecting services.

## Maintenance workflow
- Each implementation PR changes affected specs, requirement-to-test traceability, roadmap status and changelog. Add ADR for material changes; do not silently override security requirements.
- Use semver for knowledge base: patch clarification, minor feature/requirement, major incompatible architecture/security change. Date and commit optional but recommended.
- Mark test status planned/passed/failed/blocked with exact command, date and commit. Mark milestone status not started/in progress/blocked/accepted. No placeholder claims.
- Review documents after pilot and when provider terms, legal requirements or artist mandate changes. Archive superseded versions through Git. Keep production PII, contracts, credentials, raw email and private artist data out of repo.

## Change entry template
Version/date; summary; affected files/requirements; decisions; migrations; tests and actual results; security impact; blockers; next action.
