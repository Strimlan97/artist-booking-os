# 15 — Technical architecture

Proposed stack, adapt to existing repo: TypeScript + React UI, Supabase PostgreSQL/Auth/Storage, typed server functions/worker, optional n8n for non-sensitive orchestration after authorization. PostGIS for independently licensed venue coordinates if needed. No microservices initially. Browser uses public client config and user token; server uses scoped authorization and narrow privileged operations. AI/routing/email never from browser secret. Use database as source of truth, transactional outbox and durable job queue. Avoid relying on serverless request duration for long research jobs; worker leases and checkpoints.

## Boundaries
UI -> authenticated API/RPC -> domain services -> database (RLS + constraints) / private storage. Worker -> scoped jobs -> provider adapters -> validated proposals -> review queue. Domain events -> outbox -> job dispatcher. Portal reads through safe projections, not agency endpoints. Implement migrations in repo; generated types; schema validators shared where appropriate. `src/modules/{auth,artists,crm,venues,tours,outreach,operations,finance,portal,ai,integrations}` illustrative, not forced on existing stack.

## Command contracts (illustrative, not implemented)
| Command | Input | Preconditions / result |
|---|---|---|
| inviteMember | scope, role, recipient, capabilities | owner, valid assignment, audit; invitation |
| acceptInvite | token | verified identity, unexpired, atomic grant |
| createOpportunity | artist/org/venue/date | internal role; dedupe, next action |
| createHold | opportunity, interval, expiry | scoped, conflict check, version |
| submitOffer | opportunity, terms, expectedVersion | validated terms, immutable revision |
| requestApproval | object/revision, approver | designated role, expiry, hash |
| decideApproval | approvalId, decision, expectedVersion | active membership and exact revision |
| confirmGig | opportunityId, offerId, evidence, expectedVersion, idempotencyKey | transaction, all approvals/conflict checks; gig+event |
| publishGig | gigId, audience, allowedFields, expectedVersion | internal authorization, preview, publication |
| blockAvailability | artist, interval, type | own/member or authorized manager scope |
| runTourSearch | anchor, window, maxDetour, budget | authorized scope, queued job |
| approveSend | draftId, hash, version | exact recipient/payload review, mandate |
| pauseOutreach | scope, reason | immediate state change, audit |
| reconcilePayment | gig, receipt reference, amount | scoped finance role, validated currency |

All endpoints validate inputs and scope, use expected versions for edits, return stable errors `FORBIDDEN`, `NOT_FOUND` (avoid existence leak), `CONFLICT`, `STALE_VERSION`, `NEEDS_APPROVAL`, `MISSING_DATA`, `SUPPRESSED`, `PROVIDER_UNAVAILABLE`; no raw SQL errors or PII in client error. GET projections narrow fields; pagination and tenant filters server-side. Rate limit expensive actions and exports. Signed file access short-lived or authenticated download.

## Jobs & events
Events: `gig.confirmed`, `gig.rescheduled`, `gig.cancelled`, `availability.changed`, `offer.updated`, `approval.decided`, `email.received`, `contact.suppressed`, `document.published`, `membership.revoked`, `payment.recorded`. Insert in same transaction as domain state. Job dedupe key scope+event+handler/version; worker claims lease atomically, retries with exponential backoff+jitter, max attempts/dead letter, renew lease, handle crash. Acknowledge only after durable outcome. Recheck permissions and current state at execution. External send is separate intent with uncertain state; no generic retries. Job cancellation checked before side effect. Avoid logging provider-restricted route results or secrets.

ARCH-01: environments separate projects/mailboxes, synthetic demo, seed deterministic fixtures. No production migrations from local without review; backup and tested rollback/forward fix. ARCH-02: CI lint, typecheck, unit, DB RLS integration, end-to-end, build, dependency/secret scan. ARCH-03: observability structured request/job IDs, tenant-safe metrics, provider usage/cost, queue age, failure and stale sync alerts, error redaction. ARCH-04: configurable monthly budget, feature flags default off for external effects, operational pause and admin audit. ARCH-05: accessibility and performance targets (proposal): typical internal page p95 <2s in staging excluding provider jobs; paginated lists, async research, no N+1; measure before tuning. ARCH-06: backup/restore test before real use, documented recovery objectives and incident response. Review EU data regions and processor contracts before deployment.
