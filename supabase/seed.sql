-- Deterministic synthetic agencies/artists. Auth users are created by scripts/seed.mjs
-- Stable UUIDs for cross-test assertions.

insert into public.agencies (id, name, locale, timezone, status) values
  ('11111111-1111-1111-1111-111111111101', 'Northline Demo', 'sv-SE', 'Europe/Stockholm', 'active'),
  ('22222222-2222-2222-2222-222222222201', 'Southline Demo', 'sv-SE', 'Europe/Stockholm', 'active');

insert into public.artists (id, agency_id, stage_name, home_city, timezone, status) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111101', 'Band Aurora Demo', 'Stockholm', 'Europe/Stockholm', 'active'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', '11111111-1111-1111-1111-111111111101', 'Band Birch Demo', 'Göteborg', 'Europe/Stockholm', 'active'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '22222222-2222-2222-2222-222222222201', 'Band Southline Demo', 'Malmö', 'Europe/Stockholm', 'active');
