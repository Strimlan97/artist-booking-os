# 05 — CRM & booking lifecycle

## Sales flow
CRM-01: discovery -> qualified (verified buyer fit and plausible booking window) -> contacted (message actually sent or logged call) -> in_dialogue (real reply) -> option (tentative hold with expiry) -> negotiating -> contract_sent -> won (confirmed gig created). Lost requires reason, archived separate. Permit legitimate skips such as inbound -> negotiating, but record transition and required fields. Do not equate 'interested' with a booking. Next action required for every active opportunity; overdue escalates in daily briefing.

CRM-02: an offer includes artist, contracting party, venue/city, date/time window, currency, gage and VAT treatment status, fee model, travel/hotel/tech responsibilities, cancellation/exclusivity terms, validity and version. Unknown terms remain pending. A proposal is not contract acceptance. Fee below internal floor or nonstandard terms triggers additional explicit approval; no automated price promises. Record buyer's acceptance evidence and artist/management approval if mandate requires it. Do not interpret an email as legal confirmation automatically.

CRM-03: holds are temporary soft options or blocking holds per artist policy; default one blocking hold per time interval, competing inquiries allowed as nonblocking. Distinguish day/time windows, travel and buffer. Expiry reminders and transactionally release holds; late acceptance requires revalidation. Overlap with confirmed gig or hard block is hard stop; exceptions only documented authorized override for non-hard restrictions, never actual impossible travel. No silent override. Artist availability is necessary but not sufficient for confirmation.

CRM-04: confirmation is an explicit atomic command: validate scope, latest offer, authority, acceptance/required approvals, no conflicts, route feasibility for adjacent gigs, required terms; create gig, convert hold, mark won, enqueue idempotent downstream events. Signed agreement or other approved binding evidence stored by owner per policy. `gig.confirmed` emits once. Reschedule/cancel requires authorized amendment and recalculation; keep history.

CRM-05: duplicates: normalized organization name/domain/org number, venue address + name, contact email, opportunity artist/org/date/window. Suggest merge, never silently merge distinct venues or companies; preserve provenance and redirects. Multiple venues per promoter supported.

## Daily decision rules
1. Urgent conflict, expiring option, high-priority reply or due commitment.
2. Ready-to-send outreach and terms needing approval.
3. Anchor route opportunities with positive marginal economics.
4. New qualified leads and research gaps.
Score for priority (not truth): expected agency contribution = probability * commission potential - expected incremental agency costs; divide by estimated active minutes (min 1) with urgency tie-breaker. Missing probability is unknown; start with owner-set stage assumptions labeled uncalibrated. Avoid false precision and never score away hard blockers.

## Acceptance
A complete synthetic case moves from discovery to approved offer, hold, confirmation, publication and operations. Concurrent confirm attempts produce only one gig and one event. An accepted expired offer cannot be confirmed without revalidation. Lost opportunities retain reason and source history; opted-out contacts never automatically re-enter outreach.
