# 19 — Changelog & upkeep

## 0.1.0 — 2026-12-09
Initial proposed knowledge base for Cursor: agency CRM, artist/management portals, tenant and artist authorization, source-backed venue research, anchor-gig route optimization, outreach safeguards, operations, finance, AI contracts, integrations, tests, milestones, synthetic fixtures and sources. No implementation or tests executed; no real artist data. Decisions pending owner review. Technical/legal sources checked at document creation; recheck before connecting services.

## Maintenance workflow
- Each implementation PR changes affected specs, requirement-to-test traceability, roadmap status and changelog. Add ADR for material changes; do not silently override security requirements.
- Use semver for knowledge base: patch clarification, minor feature/requirement, major incompatible architecture/security change. Date and commit optional but recommended.
- Mark test status planned/passed/failed/blocked with exact command, date and commit. Mark milestone status not started/in progress/blocked/accepted. No placeholder claims.
- Review documents after pilot and when provider terms, legal requirements or artist mandate changes. Archive superseded versions through Git. Keep production PII, contracts, credentials, raw email and private artist data out of repo.

## Change entry template
Version/date; summary; affected files/requirements; decisions; migrations; tests and actual results; security impact; blockers; next action.
