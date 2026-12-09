# 02 — Roles, access & security (normative)

## Identity model
Agency is the tenant (`agency_id`). Artists belong to one agency in MVP. A user can have multiple explicitly granted memberships; switching context changes the authorized scope, not the identity. `agency_memberships` holds internal roles; `artist_memberships` holds management/member roles per artist. A management company can manage multiple artists only through distinct grants. Invitation is single-use, time-limited, bound to verified recipient and scope; only authorized agency owner invites/revokes in MVP. Never infer access from email domain or a user-supplied artist ID. Membership removal takes effect for subsequent requests, including existing sessions; signed URLs may remain valid until expiration, so prefer authenticated downloads for high sensitivity. Require MFA for owners before live use; recommend for management.

## Access matrix (default deny)
R=read, W=write within scope, A=approve defined action, S=explicitly shared/published, —=none. Owner means internal agency owner. Booker can access assigned artist scopes and shared agency prospect pool only; cannot grant roles or change commission policy. Management's financial access requires an explicit `finance_read` capability granted by owner under the contract; default off until confirmed. Member financial access default off, optional separate explicit capability in a future release. Manager may request changes, not confirm bookings or negotiate via system.

| Resource | Owner | Booker | Management | Artist member |
|---|---|---|---|---|
| Agency settings, users, integrations | RW | — | — | — |
| Agency prospect pool, contact enrichment | RW | RW | — | — |
| Raw email, AI research, internal notes, sales stages | RW | RW | — | — |
| Artist profile public/shared fields | RW | RW | R, request edit | R |
| Private availability reason | Own only | Own only | Own only | Own only |
| Artist busy/free aggregate | RW/approve exceptions | R | R, propose | R, own blocks W |
| Shared proposed gigs | RW/publish | RW/publish if authorized | R/A within assigned mandate | R only when explicitly shared |
| Confirmed gigs & gig sheet | RW | RW | R, submit updates | R (published logistics) |
| Internal fee floor, negotiation, agency margin | RW | R/W as assigned | — | — |
| Artist-facing agreed terms, settlement | RW | R/W as assigned | R with finance_read | — default |
| Shared riders and artist files | RW | RW | R/W draft | R, own allowed uploads |
| Internal documents and mail attachments | RW | RW scoped | — | — |
| Approval requests | RW/A | R/request | R/A if designated | R/A only assigned availability response |
| Shared task/checklist | RW | RW | R/W assigned | R/W assigned |
| Audit/security logs | R | own business activity | own shared activity | own shared activity |
| Export | scoped | scoped | explicitly shared projection only | no bulk export MVP |

## Implementation requirements
- SEC-01: every tenant-owned row has agency_id; artist-owned records also artist_id, composite foreign keys prevent mismatched tenant/artist and parent links. Public-source leads still agency-owned. RLS enabled and grants restricted on every exposed table; separate policies for SELECT/INSERT/UPDATE/DELETE; validate both old and new row on updates. Default no anonymous access. Use indexed membership lookups and tested helpers in non-exposed schema. If SECURITY DEFINER unavoidable, fixed search_path, schema-qualified names, minimal execute grants, no user-controlled dynamic SQL. Never trust JWT custom metadata set by client.
- SEC-02: RLS is row-level, not column redaction. Separate `opportunities`, `opportunity_private`, `gig_commercial`, `gig_internal`, `portal_gig_publications`, `artist_settlements` and `documents` by visibility; use safe projections and field allowlists. External roles never have SELECT on internal raw tables. Avoid owner-executed views that bypass RLS; use security invoker where applicable and verify behavior. Test REST, RPC, realtime and counts.
- SEC-03: service keys and provider credentials only in server secrets. Browser uses user JWT; service jobs have validated agency/artist scope, dedicated capabilities, audit actor and narrow operations. No unrestricted service-role endpoint. Server must authorize before any privileged operation. Client-supplied scope is only a request, never proof.
- SEC-04: storage private by default. Object metadata contains immutable scope, classification and parent ID; policies check active membership and publication. Paths are not authorization. Prevent path traversal, cross-scope copy/move and overwrite. Short-lived signed URLs only after check; do not log them. Files require MIME/size validation and malware scanning or quarantine before sharing. Shared PDFs must not contain hidden internal notes or financial metadata.
- SEC-05: portal search, notifications, exports, analytics and AI retrieval use same scoped projections; aggregate results cannot leak other artists. No global prompt context, raw Gmail history, contact pool or agency financial totals for portal users. Cache keys include user/scope/permission version; invalidate on membership changes.
- SEC-06: audit append-only events with actor, scope, action, resource ID, timestamp, request ID, outcome and minimal redacted changes. Never log passwords, tokens, private calendar titles or full email text by default. Maintain retention/erasure workflow, scoped backup restore and incident playbook.
- SEC-07: invite, publish, finance capability change, approve, send, confirm, cancel and export require server authorization; optimistic concurrency on mutable resources; rate-limit, CSRF as relevant, input validation, XSS-safe render, webhook verification/replay protection. No direct writes around workflow RPCs.
- SEC-08: immediately revoke memberships on offboarding; invalidate caches, pending approvals and scheduled user actions. Stop integrations when disconnected. Review previously shared documents/URLs; do not promise revocation of already downloaded files.

## Publication model
Internal booking data is never automatically visible merely because an artist_id matches. `portal_gig_publications` contains explicitly allowed fields, publication scope (management, member, or both), revision, publisher and time. A confirmed booking can trigger draft publication, not silent disclosure. Publishing must be an explicit workflow, with safe auto-publication later only for configured logistics fields. Revocation removes portal record; existing downloads are not retractable. Material revisions require republish, show version history as permitted. Separate public logistics from commercial terms.

## Security release gate
Run cross-tenant and cross-artist tests with real user sessions (not service role); include two artists and two agencies. Test stale session, guessed IDs, direct writes, joins, files, search, exports, notification links, forged webhooks and agent tool requests. Zero unauthorized reads/writes before invite of real users.
