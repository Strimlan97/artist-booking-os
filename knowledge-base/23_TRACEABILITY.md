# 23 — Requirement-to-test traceability (M01)

Status vocabulary: planned | implemented | tested_passed | tested_failed | blocked.

| Requirement / test | Implementation | Test | Status (2026-12-09) |
|---|---|---|---|
| SEC-01 tenant + artist scope, RLS | `supabase/migrations/20261209190000_m01_foundation.sql` | `web/tests/rls.authz.test.ts` T01 T02 T04 | tested_passed |
| SEC-02 separate internal/commercial/publication | `gig_internal`, `gig_commercial`, `portal_gig_publications` | T03 T08 | tested_passed |
| SEC-04 private storage + publication gate | bucket `agency-private` + document policies | T05 | tested_passed |
| SEC-07 invite/accept/publish RPCs | `create_invitation`, `accept_invitation`, `publish_gig_sheet` | T07 + E2E | tested_passed |
| UX-01 route guards | `RequireAuth` + portal membership check | E2E | tested_passed |
| UX-02 publication vs internal | agency gigs vs portal pages | T08 + E2E | tested_passed |
| COL-01 invitation binding | hashed token, email match, single use, expiry | T07 | tested_passed |
| PR-02 scoped portals | `/agency`, `/portal/.../management`, `/portal/.../member` | E2E | tested_passed |
| PR-08 audit trail | `audit_events` on create/invite/accept/publish | schema + insert path | implemented (read coverage partial) |
| ARCH-01 synthetic demo seed | `supabase/seed.sql` + `scripts/seed.mjs` | seed + RLS | tested_passed |
| T06 revoke/stale session | — | — | planned (M01 partial; revoke UI not built) |
| T09 availability privacy | — | — | planned (M03) |
| T26 finance capability | capabilities JSON present; finance portal hidden | partial (finance_read default false) | implemented seed only |
| T33 backup/audit restore | — | — | planned |

## Commands executed
See `knowledge-base/19_CHANGELOG.md` entry 0.2.0 for exact commands and results.
