# 06 — Venue & promoter intelligence

VEN-01: build an agency-owned evidence-based database, not a scraped directory. Discover concert venues, festivals, student organizations, folk parks, municipal events, event companies, private/corporate buyers and restaurants/clubs with relevant live programming. Separate physical venue and legal/event organizer. Research region, genre, similar acts, past programs, capacity (seated/standing distinction), price range only with evidence, booking contact and lead time. No assumption that a venue buys music merely because it exists.

## Pipeline
1. Query approved sources by geography, event type and artist profile; ingest source records with retrieval date and permitted retention.
2. Normalize names and domains; deduplicate; identify promoter/venue relationships; retain source provenance.
3. Extract structured facts using schema validation; exact links and short permitted excerpts; conflicting evidence flagged. Verify contact via published booking page or official business source; never guess email pattern and mark verified.
4. Score fit and create review item; human approves lead before outreach; enrich gaps as needed. Do not contact individual/consumer addresses without eligibility review.
5. Refresh stale facts on demand; mark closed, outdated, moved or unverified. Keep history where permitted, do not overwrite verified fact with weaker inference.

## Fit rubric (proposal, configurable)
Score each dimension 0..1 with evidence: genre/programming 30%, audience/capacity 20%, commercial fit 20%, timing/booking window 15%, geography 10%, contact readiness 5%. Unknown is NULL, not zero: display coverage = sum known weights; normalized fit = sum(weight*score)/coverage. Require coverage >=0.65 and verified buyer/venue identity to qualify automatically for human review, never for send. Exclude closed venues, known hard genre mismatch, geographic/exclusivity conflict, invalid outreach eligibility from ready-to-contact; keep research record. Score explanations list evidence and uncertainty. Capacity isn't ticket sales. Monthly listeners do not directly predict turnout.

## Structured extraction contract
`{entity_type, name, city, country, official_url, facts:[{field,value,source_url,observed_at,confidence,evidence_excerpt}], missing_fields:[], conflicts:[], next_research_actions:[]}`. Schema rejects unrecognized keys, invalid URLs/dates, impossible capacity and monetary values without currency. Model confidence is heuristic, not evidence. Source access failures return status, not fabricated facts. Store only permitted data.

## Data sources & rights
Use official venue/organizer websites, permitted industry directories (e.g. Svensk Live), public event calendars, ticketing APIs with approved terms, verified direct contacts and owner imports. Ticketmaster Discovery API can be explored but coverage is incomplete. Google Places may help live discovery; do not bulk copy business names, addresses, coordinates or route data into permanent CRM without contractual permission. Use independently sourced or appropriately licensed venue data. No scraping gated/private sites or bypassing rate limits. Maintain source registry, rights classification and deletion deadlines; see 14 and 21.

VEN-02: CSV import with preview, mapping, provenance, duplicates, invalid rows, dry-run and rollback; exports scoped to agency. VEN-03: research jobs have maximum requests/cost, per-domain limits, retry policy and cancel. VEN-04: tests cover fake contacts, conflicting sources, stale dates, duplicate organizer/venue and license restrictions. Seed only fictional examples before live launch.
