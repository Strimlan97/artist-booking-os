# 18 — Decisions, assumptions & open questions

Status vocabulary: confirmed_context (stated by user), proposed (not approved), open (needs input), superseded. No commercial agreement implied. Review with owner before production.

| ID | Status | Decision / rationale |
|---|---|---|
| DEC-001 | confirmed_context | Swedish band, approx. 200k monthly listeners as described; owner has full-time job and family. |
| DEC-002 | confirmed_context | CRM + AI venue discovery + route-aware adjacent gigs are key; artist and management require own restricted login/views. |
| DEC-003 | proposed | Agency tenant, explicit artist memberships; management finance access opt-in; member default no fees. Security before UI. |
| DEC-004 | proposed | Swedish UI, English code, SEK minor units, Europe/Stockholm. |
| DEC-005 | proposed | TypeScript/React + Supabase modular monolith; adapt to existing Cursor repo. |
| DEC-006 | proposed | Five active hours/week target; contribution per active hour north star. |
| DEC-007 | proposed | 30 min total extra driving default, configurable; schedule/rest/hard constraints override geography. |
| DEC-008 | proposed | All external commercial messages require exact-payload human approval initially; no autonomous negotiation. |
| DEC-009 | proposed | Artist-facing publication workflow, private documents and optional finance capability. |
| DEC-010 | proposed | One artist per agency relationship MVP; multiple artist assignments supported; no SaaS billing. |
| DEC-011 | proposed | Use licensed/own venue data; live provider routing/discovery only per terms. |
| DEC-012 | proposed | Build before agreement with synthetic data; real integration/data gated. |

## Owner/management input required
- Legal artist/management entity, genre, lineup, base city, actual audience geography, historical ticket and fee data, prior promoter contacts and rights to use them.
- Commission %, exact basis, when earned/paid, VAT/invoicing setup, principal vs agent, expenses, fee floor/target, territory/exclusivity, inbound/rebook commission, termination and pipeline tail.
- Maximum gig frequency, availability and required members, travel vehicle, rest and drive constraints, geographic exclusivity, performance windows, who handles production/transport/hotels and urgent issues during owner's work hours.
- Who may approve date/fee/contract, whether management sees finance, whether individual members see commercial terms, what can auto-publish, notification channels and cadence.
- Dedicated domain/mailbox, identity/signature, provider budget and lawful outreach policy, data processing and retention, source rights, deployment region.
- Product name, visual identity, current repository stack, whether existing code needs migration, target pilot size and success thresholds.

## ADR template
ID/date/status/owner; context; alternatives; decision; rationale; affected requirements; security/privacy implications; migration/rollback; verification; supersedes. Record decision only as approved after actual owner approval. Do not fabricate answers to open questions.
