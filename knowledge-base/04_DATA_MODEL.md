# 04 — Canonical data model

Logical schema, not executable migration. Use UUID PKs, timestamps, `created_by`, `updated_at`, optimistic `version` on mutable workflow rows. Tenant-owned rows use non-null `agency_id`; artist-owned use non-null `artist_id` and composite FK `(agency_id, artist_id)`. Create unique parent keys `(agency_id,id)` or `(agency_id,artist_id,id)` to enforce scoped joins. Avoid cascading deletion of financial/audit records; archive or redact under approved retention policy. Index scope, status, next_action_at, dates, source IDs, normalized contact keys and geospatial coordinates (licensed sources only). Default currency SEK, integer minor units, percentages basis points. Instants timestamptz, local dates date + timezone. Unknown values NULL, not zero. Separate estimated vs agreed values.

## Entities
| Table | Core attributes / purpose |
|---|---|
| agencies | id, name, locale, timezone, status |
| profiles | auth_user_id, display_name, locale; self access |
| agency_memberships | agency_id, user_id, role, status; unique pair |
| artists | agency_id, id, stage_name, home_city, timezone, genre tags, status |
| artist_memberships | agency_id, artist_id, user_id, role, capabilities, status; unique scope/user/role |
| booker_assignments | agency_id, artist_id, user_id |
| invitations | scope, role, hashed token, recipient, expires_at, accepted_at, revoked_at |
| artist_private | mandate, min_fee_minor, target_fee, approved areas, travel rules; internal |
| artist_public_profiles | approved bio, EPK asset refs, genre, public links |
| artist_audience_snapshots | period, geography, metric, value, source_id, confidence, permitted visibility |
| organizations | agency_id, name, legal_name, org_number nullable, type, website, status |
| venues | agency_id, name, normalized address, city, location with source/license, capacity range, active status |
| venue_organizations | venue_id, org_id, relationship_type, source_id, valid_from/to |
| contacts | organization_id, name, role, email/phone, contact_type, source, verified_at, eligibility_state |
| source_records | scope, URL/provider ref, fetched_at, observed_at, license, method, content hash, permitted retention |
| evidence_facts | entity ref with scoped FK or typed relation, field, value, source_id, confidence, review_state, expires_at |
| opportunity_signals | source, type, observed_at, deadline, entity refs, review state, dedupe key |
| opportunities | artist_id, org_id, venue_id nullable, proposed_date/window, stage, assigned_to, next_action_at, outcome |
| opportunity_private | opportunity_id, notes, fit_score, estimated fee, probabilities, fee strategy |
| offers | opportunity_id, revision, fee_minor, currency, fee_basis, terms JSON validated, status, valid_until, source |
| availability_blocks | artist_id, user_id nullable, start/end or local date range, kind, status, visibility; private reason separate |
| holds | opportunity_id, artist_id, start/end, priority, expires_at, status, version |
| approval_requests | scope, object type/id, revision/hash, approver, decision, expires_at, decision_at |
| gigs | opportunity_id, artist_id, venue_id, org_id, start/end, timezone, lifecycle, agreed_offer_id |
| gig_internal | gig_id, internal notes, production risks, assigned staff |
| gig_commercial | gig_id, fee, commission terms, cost allocation, taxes review, settlement basis; internal |
| portal_gig_publications | gig_id or shared opportunity via typed tables, audience, allowlisted snapshot, revision, state |
| gig_schedule_items | gig_id, type, starts_at, ends_at, visibility, owner |
| tours | artist_id, name, date window, base, status |
| tour_gigs | tour_id, gig_id, anchor flag, sequence |
| route_runs | tour/anchor, inputs, provider, result reference/retention, status, computed_at |
| route_candidates | run_id, venue_id, opportunity_id nullable, estimated detour/economics if retention permitted, evidence, decision |
| documents | scope, object_key, classification, document_type, checksum, revision, parent typed reference, scan_state |
| document_publications | document_id, artist_id, audience, status, revision |
| tasks | scoped parent, assignee, due_at, status, visibility, description |
| email_accounts | agency_id, provider, external account ID, encrypted secret reference, status |
| email_threads | account_id, external_thread_id, internal links, last_message_at |
| email_messages | thread_id, provider ID, direction, sanitized body/ref, headers, received_at |
| outreach_sequences | artist_id, contact_id, opportunity_id, current_step, next_at, status |
| outreach_drafts | sequence_id nullable, recipient, subject/body, snapshot_hash, version, status |
| send_intents | draft version/hash, approved_by, approval_id, idempotency_key, provider_message_id, state |
| contact_suppressions | agency_id, normalized recipient, scope, reason, created_at, minimal retention |
| finance_costs | gig/tour ID, amount_minor, currency, type, payer, actual/estimated, deductibility status |
| artist_settlements | gig_id, revision, agreed basis, gross, deductions, commission, artist payable, status |
| financial_receipts | gig_id, amount_minor, currency, external ref, received_at, allocation type |
| notifications | user_id, scope, safe payload, read_at, dedupe_key |
| jobs | type, scope, idempotency_key, state, attempts, run_after, lease_until, input refs, error code |
| outbox_events | scoped event type, payload refs, idempotency_key, state |
| ai_runs | purpose, model/version, prompt/schema version, source refs, output ref, status, cost, review |
| audit_events | scope, actor_type/id, action, target, request_id, safe metadata, occurred_at |

## Data rules
DM-01: no cross-tenant FK or orphan publication; many-to-many venue/promoter relationship; contacts can be associated with organizations and relevant venues without duplicating people. DM-02: opportunity and gig distinct; one opportunity can create at most one active gig in MVP; repeat performances create separate opportunities. DM-03: offer versions immutable after submission; amendments create new version and invalidate stale approvals. DM-04: calendar conflict check and confirm atomically, serialize per artist or use exclusion constraint on blocking intervals; expired holds not blocking only after deterministic expiration handling. DM-05: money fields integer; FX explicit and no sum across currencies without conversion record. DM-06: evidence stores provenance and retrieval time; if provider prohibits storing content, retain only permitted IDs/own notes and recompute. DM-07: unique idempotency keys per tenant/job/provider account; no duplicate external side effects. DM-08: document and publication revisions immutable; enforce classification. DM-09: internal note and shared note separate, never use a frontend filter to conceal a raw row. DM-10: account deletion and retention policies preserve only required accounting/security data, with legal review.

## States (authoritative names)
Opportunity: discovered, qualified, contacted, in_dialogue, option, negotiating, contract_sent, won, lost, archived. Gig: confirmed, in_preparation, completed, cancelled. Offer: draft, proposed, accepted, rejected, expired, superseded. Hold: active, released, expired, converted. Publication: draft, published, revoked. Approval: pending, approved, rejected, expired, invalidated. Outreach: draft, active, paused, replied, opted_out, completed, failed. Send: pending, approved, sending, sent, failed, uncertain, cancelled. Jobs: queued, running, retry_wait, succeeded, failed, dead_letter, cancelled. Settlement: draft, approved, invoiced, partially_paid, paid, disputed, void. Financial states must be derived/reconciled, not inferred from email alone.
