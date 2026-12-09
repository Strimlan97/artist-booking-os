# 23 — Requirement-to-test traceability

Status vocabulary: planned | implemented | tested_passed | tested_failed | blocked.

## M01 Foundation + T06

| Requirement / test | Implementation | Test | Status (2026-12-09) |
|---|---|---|---|
| SEC-01 tenant + artist scope, RLS | `20261209190000_m01_foundation.sql` | `rls.authz.test.ts` T01 T02 T04 | tested_passed |
| SEC-02 separate internal/commercial/publication | `gig_internal`, `gig_commercial`, `portal_gig_publications` | T03 T08 | tested_passed |
| SEC-04 private storage + publication gate | bucket `agency-private` + document policies | T05 | tested_passed |
| SEC-07 invite/accept/publish RPCs | `create_invitation`, `accept_invitation`, `publish_gig_sheet` | T07 + E2E | tested_passed |
| SEC-08 / T06 revoke + subsequent denial | `revoke_artist_membership` + Artists UI | `t06.revoke.test.ts` | tested_passed |
| UX-01 route guards | `RequireAuth` + portal membership check | E2E | tested_passed |
| UX-02 publication vs internal | agency gigs vs portal pages | T08 + E2E | tested_passed |
| COL-01 invitation binding | hashed token, email match, single use, expiry | T07 | tested_passed |
| PR-02 scoped portals | `/agency`, `/portal/.../management`, `/portal/.../member` | E2E | tested_passed |
| PR-08 audit trail | `audit_events` on create/invite/accept/publish/revoke/confirm | schema + insert path | implemented (read coverage partial) |
| ARCH-01 synthetic demo seed | `supabase/seed.sql` + `scripts/seed.mjs` | seed + RLS | tested_passed |
| T09 availability privacy | — | — | planned (M03) |
| T26 finance capability | capabilities JSON; finance portal hidden | seed only | implemented seed only |
| T33 backup/audit restore | — | — | planned |

## M02 Booking CRM

| Requirement / test | Implementation | Test | Status (2026-12-09) |
|---|---|---|---|
| CRM-01 opportunity + next action | `organizations`, `opportunities`, `create_opportunity` | `m02.crm.test.ts` happy path | tested_passed |
| CRM-02 versioned fixed-fee offer + acceptance evidence | `offers`, `create_offer`, `record_offer_acceptance` | happy path + stale | tested_passed |
| CRM-03 expiring holds | `holds`, `place_hold`, calendar expire | expired place/confirm + calendar free | tested_passed |
| CRM-04 atomic confirm | `confirm_gig` + advisory lock + outbox | happy path, concurrent overlap | tested_passed |
| T10 discovery→confirm→publish | Affärer UI + `publish_gig_sheet` | happy path | tested_passed |
| T11 concurrent overlapping confirms | artist advisory lock + conflict check | concurrent + venues overlap | tested_passed |
| T12 stale offer after new revision | supersede accepted offers on new revision | stale test | tested_passed |
| Cross-scope CRM denial | RLS on CRM tables | cross-scope test | tested_passed |
| Venues (name/city/address), nullable link | `venues`, `venue_id`, `set_opportunity_venue` | `m02.venues.calendar.test.ts` | tested_passed |
| Agency Kalender (UX /calendar) | `artist_calendar` + Kalender page | venues/calendar tests | tested_passed |
| Stockholm date boundaries | `stockholm.ts` + calendar projection | NYE boundary test | tested_passed |
| Holds/unpublished details stay out of portals | agency-only holds/venues/calendar RPC | portal denial assertions | tested_passed |
| Contacts / CRM-05 dedupe / booker assignments | — | — | planned (queued separately) |

## Commands executed
See `knowledge-base/19_CHANGELOG.md` entry 0.4.0.
