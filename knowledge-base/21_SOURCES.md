# 21 — Reference sources

Checked 2026-12-09 for feasibility and constraints. These links support technical/legal design, not proof of actual provider connection or legal compliance. Verify terms and API documentation again before implementation and live use. No venue or artist research performed for a real band.

- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security — database policies, role restrictions, security definer cautions.
- Supabase Storage access: https://supabase.com/docs/guides/storage/security/access-control — object policies and signed URL behavior.
- Supabase private buckets: https://supabase.com/docs/guides/storage/buckets/fundamentals — authenticated access and time-limited URLs.
- Supabase serving files: https://supabase.com/docs/guides/storage/serving/downloads — signed URLs and revocation limitations.
- Google Routes: https://developers.google.com/maps/documentation/routes — route and matrix services.
- Google Places search along route: https://developers.google.com/maps/documentation/places/web-service/sar-overview — live discovery along existing route.
- Google Routes policies: https://developers.google.com/maps/documentation/routes/policies — restrictions on caching/storage, derivation and attribution; review EEA terms.
- Google Routes billing: https://developers.google.com/maps/documentation/routes/usage-and-billing — quotas and cost controls.
- Gmail push: https://developers.google.com/workspace/gmail/api/guides/push — mailbox history and watch renewal.
- Google Calendar push: https://developers.google.com/workspace/calendar/api/guides/push — resource change notifications and channels.
- Ticketmaster Discovery API: https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/ — search events, attractions and venues; incomplete market coverage.
- OpenStreetMap Foundation Nominatim usage policy: https://operations.osmfoundation.org/policies/nominatim/ — public service limits and attribution/licensing; not suitable for unrestricted bulk jobs.
- Swedish Marketing Act (2008:486), sections 19–20: https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/marknadsforingslag-2008486_sfs-2008-486/ — electronic direct marketing requirements.
- IMY objection to direct marketing: https://www.imy.se/vanliga-fragor-och-svar/kan-jag-begara-att-ett-foretag-ska-sluta-skicka-reklam-till-mig/ — right to object.

Potential additional sources to validate before use: Svensk Live membership register, venue/organizer official websites, Tickster/Billetto and municipal event calendars, artist-authorized Spotify for Artists exports. No API access or retention permission assumed.
