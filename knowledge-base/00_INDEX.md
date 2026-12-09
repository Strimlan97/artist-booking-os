# Artist Booking OS — Knowledge Base

Version 0.1.0 • 2026-12-09 • Language: Swedish UI, English code identifiers.

This is the initial living product and engineering specification, not a finished application. Extract the archive into the root of your Cursor repository, preserving `.cursor/` and `AGENTS.md`. If those files already exist, merge rather than overwrite. Open the repository in Cursor and use the kickoff prompt below.

## Document map
| File | Purpose |
|---|---|
| 01_PRODUCT.md | Product vision, requirements, boundaries and KPIs |
| 02_ROLES_SECURITY.md | Tenant model, roles, access matrix, data protection |
| 03_UX_PORTALS.md | Agency, management and artist views, mobile UI |
| 04_DATA_MODEL.md | Canonical entities, constraints, state definitions |
| 05_CRM_BOOKING.md | Sales pipeline, options, negotiation and confirmation |
| 06_VENUE_INTELLIGENCE.md | Prospect discovery, evidence, scoring and imports |
| 07_TOUR_OPTIMIZER.md | Route corridors, scheduling and marginal economics |
| 08_AI_OUTREACH.md | Drafts, sequencing, inbox and approval controls |
| 09_OPPORTUNITY_RADAR.md | Signal monitoring, demand and prioritization |
| 10_BOOKING_OPERATIONS.md | Contracts, riders, gig sheets, handover |
| 11_FINANCE.md | Gage, commission, costs, settlement and forecasts |
| 12_ARTIST_MANAGEMENT.md | Availability, approvals, notifications and onboarding |
| 13_AI_KNOWLEDGE.md | AI architecture, retrieval, evidence, model contracts |
| 14_INTEGRATIONS_COMPLIANCE.md | Provider interfaces, data rights, legal checkpoints |
| 15_ARCHITECTURE.md | Stack, API, jobs, environments, observability |
| 16_TESTS.md | Acceptance, authorization, AI and route test matrix |
| 17_ROADMAP.md | Milestones, gates, first implementation plan |
| 18_DECISIONS.md | Decision records, unknowns, owner input |
| 19_CHANGELOG.md | Version history and documentation maintenance |
| 20_FIXTURES.md | Synthetic walkthroughs and expected outcomes |
| 21_SOURCES.md | Verified technical/legal references |
| 22_DESIGN_GUIDELINES.md | Aurora visual direction for foundation UI |
| 23_TRACEABILITY.md | Requirement-to-test status for implemented slices |

## Kickoff prompt (paste in Cursor)

> Read AGENTS.md and all files in knowledge-base/. Inspect the existing repository before choosing implementation details. Create an implementation plan and a traceability matrix mapping requirement IDs to modules and tests. Do not build every milestone at once. Start with M01 Foundation: tenant and artist memberships, secure auth, RLS, private storage, separate agency/management/artist routes, and deterministic synthetic demo data. Implement and test a vertical slice proving that an agency owner can create an artist, invite a manager and member, and each user sees only their authorized records. Test direct API requests, cross-artist and cross-tenant access, exports and file reads. No real emails or provider connections. Run checks and report commands, results, remaining risks and next milestone. Update the knowledge base as you implement. Preserve existing project conventions and ask for approval before irreversible changes or enabling live integrations.

## Reading rules
`MUST` = required control; `SHOULD` = recommended; `MAY` = optional. Requirements carry IDs by domain. The security document takes precedence for access. Domain documents specify business behavior. Data model is the shared naming contract. Roadmap describes sequence, not completion. Decisions distinguish approved facts from proposals. No real artist name, gage or contractual rights are known yet. Examples are synthetic. Do not promote examples to facts.

## Maintenance
For each code change, update affected document, mark requirement and test status, add changelog entry and record any material architectural decision. Use Git as version history. Do not put credentials, personal contact data, raw emails or artist-private documents into this repository.
