-- M01 Foundation: tenants, memberships, invitations, gig publications, documents, audit.
-- Deny by default. RLS on every exposed table. Helpers in private schema.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Core tables
-- ---------------------------------------------------------------------------

create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  locale text not null default 'sv-SE',
  timezone text not null default 'Europe/Stockholm',
  status text not null default 'active'
    check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  locale text not null default 'sv-SE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.agency_memberships (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  user_id uuid not null references auth.users (id),
  role text not null check (role in ('owner', 'booker')),
  status text not null default 'active'
    check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, user_id)
);

create unique index agency_memberships_agency_id_id_uidx
  on public.agency_memberships (agency_id, id);

create table public.artists (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  stage_name text not null,
  home_city text,
  timezone text not null default 'Europe/Stockholm',
  status text not null default 'active'
    check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create unique index artists_agency_id_id_uidx
  on public.artists (agency_id, id);

create table public.artist_memberships (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  artist_id uuid not null,
  user_id uuid not null references auth.users (id),
  role text not null check (role in ('management', 'member')),
  capabilities jsonb not null default '{}'::jsonb,
  status text not null default 'active'
    check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, artist_id, user_id, role),
  foreign key (agency_id, artist_id)
    references public.artists (agency_id, id)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  artist_id uuid,
  scope text not null check (scope in ('agency', 'artist')),
  role text not null check (role in ('owner', 'booker', 'management', 'member')),
  recipient_email text not null,
  token_hash text not null unique,
  capabilities jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  foreign key (agency_id, artist_id)
    references public.artists (agency_id, id),
  check (
    (scope = 'agency' and artist_id is null and role in ('owner', 'booker'))
    or (scope = 'artist' and artist_id is not null and role in ('management', 'member'))
  )
);

create table public.gigs (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  artist_id uuid not null,
  title text not null,
  venue_name text,
  venue_address text,
  city text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  timezone text not null default 'Europe/Stockholm',
  lifecycle text not null default 'confirmed'
    check (lifecycle in ('confirmed', 'in_preparation', 'completed', 'cancelled')),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id),
  foreign key (agency_id, artist_id)
    references public.artists (agency_id, id)
);

create unique index gigs_agency_id_id_uidx
  on public.gigs (agency_id, id);

create table public.gig_internal (
  gig_id uuid primary key,
  agency_id uuid not null,
  internal_notes text,
  production_risks text,
  assigned_staff text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (agency_id, gig_id)
    references public.gigs (agency_id, id)
);

create table public.gig_commercial (
  gig_id uuid primary key,
  agency_id uuid not null,
  fee_minor integer,
  currency text not null default 'SEK',
  commission_bps integer,
  settlement_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (agency_id, gig_id)
    references public.gigs (agency_id, id)
);

create table public.portal_gig_publications (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  artist_id uuid not null,
  gig_id uuid not null,
  audience text not null check (audience in ('management', 'member', 'both')),
  snapshot jsonb not null,
  revision int not null default 1,
  state text not null default 'draft'
    check (state in ('draft', 'published', 'revoked')),
  published_by uuid references auth.users (id),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (agency_id, artist_id)
    references public.artists (agency_id, id),
  foreign key (agency_id, gig_id)
    references public.gigs (agency_id, id)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  artist_id uuid,
  gig_id uuid,
  object_key text not null unique,
  classification text not null
    check (classification in ('internal', 'shared', 'portal')),
  document_type text not null,
  mime_type text,
  byte_size integer,
  checksum text,
  revision int not null default 1,
  scan_state text not null default 'pending'
    check (scan_state in ('pending', 'clean', 'quarantine')),
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  foreign key (agency_id, artist_id)
    references public.artists (agency_id, id)
);

create table public.document_publications (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id),
  agency_id uuid not null,
  artist_id uuid not null,
  audience text not null check (audience in ('management', 'member', 'both')),
  status text not null default 'published'
    check (status in ('draft', 'published', 'revoked')),
  revision int not null default 1,
  created_at timestamptz not null default now(),
  foreign key (agency_id, artist_id)
    references public.artists (agency_id, id)
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid,
  artist_id uuid,
  actor_user_id uuid,
  action text not null,
  target_type text,
  target_id uuid,
  request_id text,
  outcome text not null default 'ok',
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Private helpers (SECURITY DEFINER, fixed search_path)
-- ---------------------------------------------------------------------------

create or replace function private.is_agency_member(p_agency_id uuid, p_roles text[] default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.agency_memberships m
    where m.agency_id = p_agency_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and (p_roles is null or m.role = any (p_roles))
  );
$$;

create or replace function private.is_agency_owner(p_agency_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_agency_member(p_agency_id, array['owner']::text[]);
$$;

create or replace function private.is_artist_member(
  p_artist_id uuid,
  p_roles text[] default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.artist_memberships m
    where m.artist_id = p_artist_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and (p_roles is null or m.role = any (p_roles))
  );
$$;

create or replace function private.has_artist_capability(
  p_artist_id uuid,
  p_capability text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.artist_memberships m
    where m.artist_id = p_artist_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and coalesce((m.capabilities ->> p_capability)::boolean, false)
  );
$$;

revoke all on function private.is_agency_member(uuid, text[]) from public;
revoke all on function private.is_agency_owner(uuid) from public;
revoke all on function private.is_artist_member(uuid, text[]) from public;
revoke all on function private.has_artist_capability(uuid, text) from public;
grant execute on function private.is_agency_member(uuid, text[]) to authenticated;
grant execute on function private.is_agency_owner(uuid) to authenticated;
grant execute on function private.is_artist_member(uuid, text[]) to authenticated;
grant execute on function private.has_artist_capability(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Profile bootstrap
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, locale)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'locale', 'sv-SE')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Invitation RPCs (email delivery disabled; plaintext token returned once)
-- ---------------------------------------------------------------------------

create or replace function public.create_artist(
  p_agency_id uuid,
  p_stage_name text,
  p_home_city text default null
)
returns public.artists
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_artist public.artists;
begin
  if not private.is_agency_owner(p_agency_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  insert into public.artists (agency_id, stage_name, home_city, created_by)
  values (p_agency_id, p_stage_name, p_home_city, auth.uid())
  returning * into v_artist;

  insert into public.audit_events (agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome)
  values (p_agency_id, v_artist.id, auth.uid(), 'artist.create', 'artist', v_artist.id, 'ok');

  return v_artist;
end;
$$;

create or replace function public.create_invitation(
  p_agency_id uuid,
  p_scope text,
  p_role text,
  p_recipient_email text,
  p_artist_id uuid default null,
  p_capabilities jsonb default '{}'::jsonb,
  p_expires_hours int default 72
)
returns table (invitation_id uuid, raw_token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
  v_hash text;
  v_id uuid;
  v_expires timestamptz;
begin
  if not private.is_agency_owner(p_agency_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_scope = 'artist' then
    if p_artist_id is null or not exists (
      select 1 from public.artists a
      where a.id = p_artist_id and a.agency_id = p_agency_id
    ) then
      raise exception 'NOT_FOUND' using errcode = 'P0002';
    end if;
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_hash := encode(extensions.digest(v_token, 'sha256'), 'hex');
  v_expires := now() + make_interval(hours => greatest(p_expires_hours, 1));

  insert into public.invitations (
    agency_id, artist_id, scope, role, recipient_email, token_hash,
    capabilities, expires_at, created_by
  ) values (
    p_agency_id, p_artist_id, p_scope, p_role, lower(trim(p_recipient_email)), v_hash,
    coalesce(p_capabilities, '{}'::jsonb), v_expires, auth.uid()
  )
  returning id into v_id;

  insert into public.audit_events (agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome, metadata)
  values (
    p_agency_id, p_artist_id, auth.uid(), 'invitation.create', 'invitation', v_id, 'ok',
    jsonb_build_object('role', p_role, 'recipient', lower(trim(p_recipient_email)))
  );

  invitation_id := v_id;
  raw_token := v_token;
  expires_at := v_expires;
  return next;
end;
$$;

create or replace function public.accept_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations;
  v_email text;
  v_membership_id uuid;
begin
  if auth.uid() is null then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select email into v_email from auth.users where id = auth.uid();
  if v_email is null then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select * into v_inv
  from public.invitations i
  where i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  for update;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_inv.revoked_at is not null or v_inv.accepted_at is not null or v_inv.expires_at < now() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if lower(v_inv.recipient_email) <> lower(v_email) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if v_inv.scope = 'agency' then
    insert into public.agency_memberships (agency_id, user_id, role, status)
    values (v_inv.agency_id, auth.uid(), v_inv.role, 'active')
    on conflict (agency_id, user_id) do update
      set role = excluded.role,
          status = 'active',
          updated_at = now()
    returning id into v_membership_id;
  else
    insert into public.artist_memberships (
      agency_id, artist_id, user_id, role, capabilities, status
    ) values (
      v_inv.agency_id, v_inv.artist_id, auth.uid(), v_inv.role,
      coalesce(v_inv.capabilities, '{}'::jsonb), 'active'
    )
    on conflict (agency_id, artist_id, user_id, role) do update
      set capabilities = excluded.capabilities,
          status = 'active',
          updated_at = now()
    returning id into v_membership_id;
  end if;

  update public.invitations
  set accepted_at = now()
  where id = v_inv.id;

  insert into public.audit_events (agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome)
  values (v_inv.agency_id, v_inv.artist_id, auth.uid(), 'invitation.accept', 'invitation', v_inv.id, 'ok');

  return jsonb_build_object(
    'invitation_id', v_inv.id,
    'agency_id', v_inv.agency_id,
    'artist_id', v_inv.artist_id,
    'role', v_inv.role,
    'scope', v_inv.scope,
    'membership_id', v_membership_id
  );
end;
$$;

create or replace function public.create_sample_gig(
  p_agency_id uuid,
  p_artist_id uuid,
  p_title text,
  p_venue_name text,
  p_venue_address text,
  p_city text,
  p_starts_at timestamptz,
  p_internal_notes text,
  p_fee_minor integer
)
returns public.gigs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gig public.gigs;
begin
  if not private.is_agency_member(p_agency_id, array['owner', 'booker']::text[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.artists a
    where a.id = p_artist_id and a.agency_id = p_agency_id
  ) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  insert into public.gigs (
    agency_id, artist_id, title, venue_name, venue_address, city,
    starts_at, ends_at, lifecycle, created_by
  ) values (
    p_agency_id, p_artist_id, p_title, p_venue_name, p_venue_address, p_city,
    p_starts_at, p_starts_at + interval '2 hours', 'confirmed', auth.uid()
  )
  returning * into v_gig;

  insert into public.gig_internal (gig_id, agency_id, internal_notes)
  values (v_gig.id, p_agency_id, p_internal_notes);

  insert into public.gig_commercial (gig_id, agency_id, fee_minor, currency, commission_bps)
  values (v_gig.id, p_agency_id, p_fee_minor, 'SEK', 1500);

  insert into public.audit_events (agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome)
  values (p_agency_id, p_artist_id, auth.uid(), 'gig.create', 'gig', v_gig.id, 'ok');

  return v_gig;
end;
$$;

create or replace function public.publish_gig_sheet(
  p_gig_id uuid,
  p_audience text,
  p_expected_version int default 1
)
returns public.portal_gig_publications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gig public.gigs;
  v_pub public.portal_gig_publications;
  v_snapshot jsonb;
begin
  select * into v_gig from public.gigs where id = p_gig_id;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if not private.is_agency_member(v_gig.agency_id, array['owner', 'booker']::text[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if v_gig.version <> p_expected_version then
    raise exception 'STALE_VERSION' using errcode = 'P0001';
  end if;

  if p_audience not in ('management', 'member', 'both') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  -- Safe logistics only — never fee, commission, or internal notes.
  v_snapshot := jsonb_build_object(
    'title', v_gig.title,
    'venue_name', v_gig.venue_name,
    'venue_address', v_gig.venue_address,
    'city', v_gig.city,
    'starts_at', v_gig.starts_at,
    'ends_at', v_gig.ends_at,
    'timezone', v_gig.timezone,
    'lifecycle', v_gig.lifecycle,
    'load_in', '15:00',
    'soundcheck', '17:00',
    'set_time', '20:00–21:30',
    'contacts', jsonb_build_array(
      jsonb_build_object('role', 'Produktion', 'name', 'Demo Kontakt', 'phone', '+46 70 000 00 00')
    )
  );

  insert into public.portal_gig_publications (
    agency_id, artist_id, gig_id, audience, snapshot, revision, state, published_by, published_at
  ) values (
    v_gig.agency_id, v_gig.artist_id, v_gig.id, p_audience, v_snapshot,
    1, 'published', auth.uid(), now()
  )
  returning * into v_pub;

  insert into public.audit_events (agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome, metadata)
  values (
    v_gig.agency_id, v_gig.artist_id, auth.uid(), 'gig.publish', 'portal_gig_publication', v_pub.id, 'ok',
    jsonb_build_object('audience', p_audience)
  );

  return v_pub;
end;
$$;

create or replace function public.my_workspaces()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_agencies jsonb;
  v_artists jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'agency_id', a.id,
    'agency_name', a.name,
    'role', m.role
  ) order by a.name), '[]'::jsonb)
  into v_agencies
  from public.agency_memberships m
  join public.agencies a on a.id = m.agency_id
  where m.user_id = auth.uid() and m.status = 'active';

  select coalesce(jsonb_agg(jsonb_build_object(
    'agency_id', am.agency_id,
    'artist_id', am.artist_id,
    'stage_name', ar.stage_name,
    'role', am.role,
    'capabilities', am.capabilities
  ) order by ar.stage_name, am.role), '[]'::jsonb)
  into v_artists
  from public.artist_memberships am
  join public.artists ar on ar.id = am.artist_id
  where am.user_id = auth.uid() and am.status = 'active';

  return jsonb_build_object('agencies', v_agencies, 'artists', v_artists);
end;
$$;

revoke all on function public.create_artist(uuid, text, text) from public;
revoke all on function public.create_invitation(uuid, text, text, text, uuid, jsonb, int) from public;
revoke all on function public.accept_invitation(text) from public;
revoke all on function public.create_sample_gig(uuid, uuid, text, text, text, text, timestamptz, text, integer) from public;
revoke all on function public.publish_gig_sheet(uuid, text, int) from public;
revoke all on function public.my_workspaces() from public;

grant execute on function public.create_artist(uuid, text, text) to authenticated;
grant execute on function public.create_invitation(uuid, text, text, text, uuid, jsonb, int) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.create_sample_gig(uuid, uuid, text, text, text, text, timestamptz, text, integer) to authenticated;
grant execute on function public.publish_gig_sheet(uuid, text, int) to authenticated;
grant execute on function public.my_workspaces() to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.agencies enable row level security;
alter table public.profiles enable row level security;
alter table public.agency_memberships enable row level security;
alter table public.artists enable row level security;
alter table public.artist_memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.gigs enable row level security;
alter table public.gig_internal enable row level security;
alter table public.gig_commercial enable row level security;
alter table public.portal_gig_publications enable row level security;
alter table public.documents enable row level security;
alter table public.document_publications enable row level security;
alter table public.audit_events enable row level security;

-- profiles
create policy profiles_select_self on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- agencies
create policy agencies_select_member on public.agencies
  for select to authenticated
  using (private.is_agency_member(id));

create policy agencies_update_owner on public.agencies
  for update to authenticated
  using (private.is_agency_owner(id))
  with check (private.is_agency_owner(id));

-- agency_memberships
create policy agency_memberships_select on public.agency_memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_agency_owner(agency_id)
  );

create policy agency_memberships_insert_owner on public.agency_memberships
  for insert to authenticated
  with check (private.is_agency_owner(agency_id));

create policy agency_memberships_update_owner on public.agency_memberships
  for update to authenticated
  using (private.is_agency_owner(agency_id))
  with check (private.is_agency_owner(agency_id));

-- artists
create policy artists_select on public.artists
  for select to authenticated
  using (
    private.is_agency_member(agency_id)
    or private.is_artist_member(id)
  );

create policy artists_insert_owner on public.artists
  for insert to authenticated
  with check (private.is_agency_owner(agency_id));

create policy artists_update_agency on public.artists
  for update to authenticated
  using (private.is_agency_member(agency_id, array['owner', 'booker']::text[]))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

-- artist_memberships
create policy artist_memberships_select on public.artist_memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_agency_owner(agency_id)
  );

create policy artist_memberships_insert_owner on public.artist_memberships
  for insert to authenticated
  with check (private.is_agency_owner(agency_id));

create policy artist_memberships_update_owner on public.artist_memberships
  for update to authenticated
  using (private.is_agency_owner(agency_id))
  with check (private.is_agency_owner(agency_id));

-- invitations (owners only; recipients never list others' invites)
create policy invitations_select_owner on public.invitations
  for select to authenticated
  using (private.is_agency_owner(agency_id));

create policy invitations_insert_owner on public.invitations
  for insert to authenticated
  with check (private.is_agency_owner(agency_id));

create policy invitations_update_owner on public.invitations
  for update to authenticated
  using (private.is_agency_owner(agency_id))
  with check (private.is_agency_owner(agency_id));

-- gigs: agency staff full; portal roles only via publication for logistics
create policy gigs_select_agency on public.gigs
  for select to authenticated
  using (private.is_agency_member(agency_id));

create policy gigs_insert_agency on public.gigs
  for insert to authenticated
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy gigs_update_agency on public.gigs
  for update to authenticated
  using (private.is_agency_member(agency_id, array['owner', 'booker']::text[]))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

-- internal + commercial: agency only
create policy gig_internal_agency on public.gig_internal
  for all to authenticated
  using (private.is_agency_member(agency_id))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy gig_commercial_agency on public.gig_commercial
  for all to authenticated
  using (private.is_agency_member(agency_id))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

-- publications: agency all; management/member only published for their audience
create policy portal_pubs_select on public.portal_gig_publications
  for select to authenticated
  using (
    private.is_agency_member(agency_id)
    or (
      state = 'published'
      and (
        (audience in ('management', 'both') and private.is_artist_member(artist_id, array['management']::text[]))
        or (audience in ('member', 'both') and private.is_artist_member(artist_id, array['member']::text[]))
      )
    )
  );

create policy portal_pubs_write_agency on public.portal_gig_publications
  for insert to authenticated
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy portal_pubs_update_agency on public.portal_gig_publications
  for update to authenticated
  using (private.is_agency_member(agency_id, array['owner', 'booker']::text[]))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

-- documents
create policy documents_select on public.documents
  for select to authenticated
  using (
    (
      classification = 'internal'
      and private.is_agency_member(agency_id)
    )
    or (
      classification in ('shared', 'portal')
      and (
        private.is_agency_member(agency_id)
        or (
          artist_id is not null
          and private.is_artist_member(artist_id)
          and exists (
            select 1 from public.document_publications dp
            where dp.document_id = documents.id
              and dp.status = 'published'
              and (
                (dp.audience in ('management', 'both') and private.is_artist_member(artist_id, array['management']::text[]))
                or (dp.audience in ('member', 'both') and private.is_artist_member(artist_id, array['member']::text[]))
              )
          )
        )
      )
    )
  );

create policy documents_insert_agency on public.documents
  for insert to authenticated
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy document_publications_select on public.document_publications
  for select to authenticated
  using (
    private.is_agency_member(agency_id)
    or (
      status = 'published'
      and (
        (audience in ('management', 'both') and private.is_artist_member(artist_id, array['management']::text[]))
        or (audience in ('member', 'both') and private.is_artist_member(artist_id, array['member']::text[]))
      )
    )
  );

create policy document_publications_write on public.document_publications
  for insert to authenticated
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

-- audit: own agency or own actor events
create policy audit_select on public.audit_events
  for select to authenticated
  using (
    actor_user_id = (select auth.uid())
    or (agency_id is not null and private.is_agency_owner(agency_id))
  );

create policy audit_insert_self on public.audit_events
  for insert to authenticated
  with check (actor_user_id = (select auth.uid()));

-- Prevent privilege escalation via direct role/capability writes from clients
-- (owners may update via policies above; JWT metadata is never trusted)

-- Storage bucket (private)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agency-private',
  'agency-private',
  false,
  5242880,
  array['application/pdf', 'text/plain', 'image/png', 'image/jpeg']
)
on conflict (id) do nothing;

create policy storage_select_scoped on storage.objects
  for select to authenticated
  using (
    bucket_id = 'agency-private'
    and exists (
      select 1 from public.documents d
      where d.object_key = name
        and (
          (
            d.classification = 'internal'
            and private.is_agency_member(d.agency_id)
          )
          or (
            d.classification in ('shared', 'portal')
            and (
              private.is_agency_member(d.agency_id)
              or (
                d.artist_id is not null
                and private.is_artist_member(d.artist_id)
                and exists (
                  select 1 from public.document_publications dp
                  where dp.document_id = d.id
                    and dp.status = 'published'
                    and (
                      (dp.audience in ('management', 'both') and private.is_artist_member(d.artist_id, array['management']::text[]))
                      or (dp.audience in ('member', 'both') and private.is_artist_member(d.artist_id, array['member']::text[]))
                    )
                )
              )
            )
          )
        )
    )
  );

create policy storage_insert_agency on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'agency-private'
    and private.is_agency_member((storage.foldername(name))[1]::uuid, array['owner', 'booker']::text[])
  );

create policy storage_update_agency on storage.objects
  for update to authenticated
  using (
    bucket_id = 'agency-private'
    and private.is_agency_member((storage.foldername(name))[1]::uuid, array['owner', 'booker']::text[])
  )
  with check (
    bucket_id = 'agency-private'
    and private.is_agency_member((storage.foldername(name))[1]::uuid, array['owner', 'booker']::text[])
  );

create policy storage_delete_agency on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'agency-private'
    and private.is_agency_owner((storage.foldername(name))[1]::uuid)
  );

-- Table privileges (RLS still deny-by-default)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
revoke all on table public.gig_internal from anon;
revoke all on table public.gig_commercial from anon;
revoke all on table public.invitations from anon;
revoke insert, update, delete on table public.audit_events from anon;
