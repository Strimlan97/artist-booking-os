# 03 — User experience & portal information architecture

## UI conventions
Swedish labels, English code routes. Mobile-first action inbox; desktop CRM with list, filters, saved views and detail drawer. Neutral, accessible visual system with a restrained accent; theme/name not decided. Keyboard navigation, focus, contrast, status text not color only. Empty/loading/error/offline states, timestamps, skeletons and clear save feedback. Never present fabricated demo data as live. Show source evidence and freshness for AI cards. Time and money format consistent with locale.

## Agency workspace (`/agency/:agencyId/...`)
| Page | Contents / primary action |
|---|---|
| /today | Decision queue, replies, expiring options, route opportunities, overdue tasks, daily time budget |
| /artists | Artist list, profile, mandate, roster memberships, availability, stats, files |
| /organizations | Promoters, event companies, festivals, relationships, contact history |
| /venues | Map/list, genre fit, capacity, sources, verified contacts |
| /contacts | Contact details, role, source, outreach eligibility, opt-out |
| /opportunities | Pipeline and table, next step, gage, expected commission, date, assigned owner |
| /gigs | Confirmed and past gigs, operations checklist, changes and cancellation |
| /tours | Anchor gigs, route map, filters, detour and contribution, candidate review |
| /inbox | Email thread, extracted terms, drafts, approval, follow-ups |
| /calendar | Availability blocks, tentative holds, gigs, time zones, conflicts |
| /documents | Templates, riders, EPK, agreements, versioned shares |
| /finance | Forecast vs contracted vs received, commission, settlements |
| /intelligence | Research jobs, signals, evidence, review queue |
| /settings | Roles, integrations, policies, sending controls, audit |

Opportunity detail: summary, linked artist/promoter/venue, timeline, offers, availability/holds, internal notes, source facts, shared publication preview, next action. All sensitive components omitted at server projection for portal.

## Management portal (`/portal/:artistId/management/...`)
- Dashboard: upcoming gigs, outstanding decisions, missing riders/production info, relevant updates; no agency prospect counts or internal sales metrics.
- Bookings: confirmed published dates, plus explicitly shared offers/options. Each shows status and expiry, not private negotiation chain. Approve/reject/request change only where designated, with terms version.
- Calendar: shared availability, holds and gigs; propose blocks, review conflicts, no unrelated user calendar details.
- Production: gig sheets, contacts explicitly shared for operations, rider updates, tasks, document uploads.
- Finance: optional capability; agreed artist-facing fees and settlement status, documented deductions and contracted commission, not agency margin or other artists. Hidden entirely without capability.
- Artist profile: EPK, images, profile update requests, audience data imports, notification settings.

## Artist/member portal (`/portal/:artistId/member/...`)
- Start: next performance, arrival, soundcheck, stage time, hotel/transport if shared, actionable requests.
- Calendar: own availability controls plus shared artist schedule; all-day or time-specific blocks, private reason optional and not exposed to others.
- Gigs: published logistical information, venue/address, approved contacts, task list, downloadable current gig sheet.
- Files: published riders, EPK, itinerary, setlist if shared; can submit permitted files or changes as draft.
- Notifications: changes and reminders; no full commercial inbox, prospecting or undisclosed offers. No default fee view.

## UX requirements
UX-01: route guard + server policy for every route; a user with both roles chooses workspace; no role escalation via query string. UX-02: owner sees preview of management/member publication before publishing; test actual role not just preview. UX-03: mobile approval includes exact message/offer version, scope and consequences; approve/reject buttons require confirmation on commitments. UX-04: calendar labels hold vs confirmed vs blocked; show conflict reasons without private details. UX-05: daily briefing prioritizes time-sensitive replies, approvals, conflicts, expiring holds, then high expected value leads; actions snooze/assign/approve/open; no automatic sending by clicking unrelated controls. UX-06: all forms validate on server and preserve drafts on recoverable errors. UX-07: portal notifications contain only published fields and links requiring login; no sensitive content in push/email by default.
