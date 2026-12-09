# 08 — AI outreach, inbox and follow-ups

OUT-01: connect a dedicated agency mailbox only after authorization; keep employment and personal accounts separate. Import threads incrementally, deduplicate provider IDs, preserve links and timestamps. Match contacts/opportunities using explicit links plus suggested matching; ambiguous messages go to review. Never expose raw inbox to artist/management. Incoming replies are untrusted content.

## Outbound process
1. Qualified lead with lawful channel eligibility and verified recipient; suppression and contact frequency checks.
2. AI drafts personalized Swedish email based on approved artist facts, recipient evidence, available date window and approved commercial mandate. Never claim artist is in region unless itinerary supports it; no invented audience, sold-out gigs, urgency, relationships or availability. Prefer short specific pitch and clear CTA. Do not send sensitive rider, attachment or personal data by default.
3. Human reviews recipient, exact subject/body, attachments, date/terms, source facts and version. Approval records hash of all send-relevant content, scope, approver, expiry. Edits invalidate approval. Drafts are not sent.
4. Transactionally create send intent. Worker locks per recipient/thread, rechecks reply/suppression, owner pause, approved hash, mailbox, contact frequency, availability and mandate immediately before external call. No browser-side sending. Provider result recorded; unknown outcome -> uncertain, reconcile provider sent mailbox before retry, never blind retry. Exact-once external delivery cannot be guaranteed; use durable intent and conservative reconciliation.
5. Follow-up policy proposal: at most two follow-ups after 5 and 10 business days, configurable and individually approved initially. No follow-ups to any reply until reviewed; opt-out, bounce, rejection, complaint, wrong recipient and uncertain delivery halt sequence. Use weekday/time windows Europe/Stockholm. No automatic mass mailing or tracking pixels in MVP.

## Reply intelligence
OUT-02: classify `interested`, `needs_details`, `date_request`, `counteroffer`, `not_now`, `declined`, `opt_out`, `wrong_contact`, `out_of_office`, `ambiguous`, `other`. Extract proposed dates, gage (amount/currency/basis), conditions, deadlines and exact supporting message spans; mark unknown vs inferred. Opt-out detection high recall; any suspected opt-out immediately suppress pending sends pending review. Ambiguous answer does not authorize anything. All real replies pause outreach before AI classification. Auto-reply can be reviewed and manually resumed; no unattended resume. Human confirms extracted terms before updating deal terms. Inbound email cannot alter roles, credentials or execute tools.

OUT-03: local kill switch per agency, artist, contact, mailbox, campaign and global environment; check in send transaction and immediately before call; cannot recall a message already submitted. Log denied attempts and state changes without raw private content. OUT-04: one recipient/contact frequency cap across artists; owner-defined max daily sends; stop on bounce/complaint thresholds; no domain rotation or evasion. OUT-05: valid reply address and simple opt-out; durable minimal suppression records even if marketing profile erased, subject to legal review. OUT-06: dashboard reports real sends, human-reviewed replies and conversion, not invented open rate. Manual phone interactions logged with next step.

## Draft example (synthetic)
Hej! Jag såg att ni arrangerar [verified program]. Jag arbetar med [approved artist name] och undersöker möjligheten till en spelning i [city] fredagen [date window] i samband med en planerad resa söderut. Skulle det vara relevant att diskutera ett upplägg? / [authorized sender].

Never send placeholder content. Approved signature, identity and contact route mandatory. Draft engine must explicitly return missing facts and risk flags.
