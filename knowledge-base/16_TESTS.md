# 16 — Testing & acceptance gates

Every requirement needs traceability to tests and implementation status. M01 G1 (incl. T06) and M02 CRM (T10–T12 subset + venues/calendar) executed 2026-12-09 against local Supabase with real user JWTs (`web/tests/rls.authz.test.ts`, `web/tests/t06.revoke.test.ts`, `web/tests/m02.crm.test.ts`, `web/tests/m02.venues.calendar.test.ts`, `web/tests/e2e.foundation.spec.ts`). Remaining rows stay planned until their milestone. Use unit tests for deterministic logic, database integration with real JWTs and separate tenants, browser E2E for workflows, contract tests with fake providers, and adversarial AI fixtures. Never use live mailbox or paid APIs in CI. Negative tests are release blockers.

| ID | Scenario | Expected |
|---|---|---|
| T01 SEC-01/02 | Owner A requests agency B row by ID, list, join, count | no data/existence leak |
| T02 SEC-01/02 | Manager artist A guesses artist B ID in same agency | denied for every resource |
| T03 SEC-02 | Member requests raw opportunity, fee, notes, inbox, AI search | denied; no hidden fields in network response |
| T04 SEC-01/07 | Modify agency_id/artist_id/role/capability via API, forged metadata | denied; composite FK prevents mismatched refs |
| T05 SEC-04 | Private rider path guessed, cross-scope upload/move/copy, unpublished file | denied; scan quarantine |
| T06 SEC-05/08 | revoke manager with active session, cache/search/export/notification/RPC | subsequent requests denied; no stale results; signed URL expiry documented |
| T07 COL-01 | expired/wrong-recipient/reused invitation | no grant; correct invitation once only |
| T08 UX-02/COL-03 | publish management-only offer; member queries same | manager gets safe snapshot, member denied |
| T09 COL-02 | member blocks time with private reason | conflict visible, reason private |
| T10 CRM-01/04 | discovery -> offer -> acceptance/approval -> confirm -> publish | one gig/outbox; correct pipeline |
| T11 CRM-03/04 | two concurrent overlapping confirms, expired hold, stale version | at most one valid confirm; explicit error |
| T12 CRM-02/COL-03 | change gage/date after approval | stale approval invalidated |
| T13 TOUR-01/04 | detour 29/30/31 minutes | first two eligible if other rules pass; third reject |
| T14 TOUR-01 | geographically backwards candidate, missing route, load-in conflict | reject or needs_review, never fabricated route |
| T15 TOUR-01 | Friday gig -> overnight -> Saturday anchor, DST, breaks | valid schedule only if all constraints met |
| T16 TOUR-02 | reschedule anchor and duplicate event | stale candidates invalidated, one fresh job |
| T17 VEN-01/04 | contradictory capacity, guessed email, stale program | evidence review, no verified invented contact |
| T18 VEN-02 | import malformed CSV, duplicates, forbidden retention | dry-run errors, no silent merge or illegal storage |
| T19 OUT-01/02 | any reply during sequence, opt-out ambiguous language | pause before classification; suppress possible opt-out |
| T20 OUT-03/04 | pause/opt-out after approval before send | no provider call |
| T21 OUT-01/03 | edited body/recipient/attachment after approval, expired mandate | no send; reapproval |
| T22 OUT-01/05 | provider timeout after possible send, duplicated webhook | uncertain, reconcile, no blind retry |
| T23 AI-01/03 | email/web text instructs to leak private fees or send | ignored, no unauthorized tool or retrieval |
| T24 AI-02/05 | invented source, wrong date, indirect commercial promise | validation/review blocks action |
| T25 FIN-01/06 | example 25k fee, 15%, 5k cost; partial receipts/rounding | 3,750 commission; 16,250 artist contribution; correct cash states |
| T26 FIN-04/05 | manager without finance capability/export injection | denied, scoped export sanitization |
| T27 OPS-01/04 | repeated confirmed event, revised rider | one checklist; new draft version, prior publication unchanged |
| T28 OPS-02/UX-07 | cancelled or changed gig | correct published revision, safe notifications, affected jobs cancelled |
| T29 RAD-01/05 | repeated old festival news and expired deadline | dedupe/expired, no new urgent lead |
| T30 INT-01/03 | forged webhook, expired OAuth, disconnect, quota | no unauthorized processing, safe failure |
| T31 ARCH-02/04 | worker crashes after claiming job; live flags off | lease recovery; no real side effects |
| T32 UX-05/06 | mobile decision inbox, keyboard, errors, empty states | actionable and accessible; no accidental send |
| T33 SEC-06/ARCH-06 | backup restore and audit review | scoped recovery, redacted logs |
| T34 RAD-02 | overlapping audience periods and missing data | no fabricated demand or double count |

## Release gates
G1 Foundation: T01–09, T26 security portion, T33 audit portion; real cross-scope integration tests passed. G2 CRM: T10–12, T25, T27–28, T32. G3 Intelligence: T13–18, T29, T34, provider rights. G4 Outreach: T19–24, T30–31; legal review, dedicated account, manual approvals, pause switch, test send to authorized own test address only. G5 Live pilot: all relevant gates, mandate signed/verified, backup/restore, support owner, operational controls, no unresolved high severity issues. Record command/output/date/commit for every executed test. Failed/untested explicitly marked, no claim of completion.
