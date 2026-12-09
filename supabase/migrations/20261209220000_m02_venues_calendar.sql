-- M02 slice: venues + calendar support. Nullable venue links; promoter stays separate.

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  name text not null,
  city text not null,
  address text not null,
  status text not null default 'active'
    check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create unique index venues_agency_id_id_uidx
  on public.venues (agency_id, id);

create index venues_agency_city_idx
  on public.venues (agency_id, city);

alter table public.opportunities
  add column if not exists venue_id uuid;

alter table public.gigs
  add column if not exists venue_id uuid;

-- Composite FKs: venue must belong to same agency. Nullable venue_id allowed.
alter table public.opportunities
  drop constraint if exists opportunities_agency_venue_fkey;
alter table public.opportunities
  add constraint opportunities_agency_venue_fkey
  foreign key (agency_id, venue_id)
  references public.venues (agency_id, id);

alter table public.gigs
  drop constraint if exists gigs_agency_venue_fkey;
alter table public.gigs
  add constraint gigs_agency_venue_fkey
  foreign key (agency_id, venue_id)
  references public.venues (agency_id, id);

alter table public.venues enable row level security;

create policy venues_agency on public.venues
  for all to authenticated
  using (private.is_agency_member(agency_id))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

grant select, insert, update, delete on public.venues to authenticated;

-- ---------------------------------------------------------------------------
-- Venue RPCs
-- ---------------------------------------------------------------------------

create or replace function public.create_venue(
  p_agency_id uuid,
  p_name text,
  p_city text,
  p_address text
)
returns public.venues
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venue public.venues;
begin
  if not private.is_agency_member(p_agency_id, array['owner', 'booker']::text[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_name is null or length(trim(p_name)) < 1
     or p_city is null or length(trim(p_city)) < 1
     or p_address is null or length(trim(p_address)) < 1 then
    raise exception 'MISSING_DATA' using errcode = 'P0001';
  end if;

  insert into public.venues (agency_id, name, city, address, created_by)
  values (p_agency_id, trim(p_name), trim(p_city), trim(p_address), auth.uid())
  returning * into v_venue;

  insert into public.audit_events (agency_id, actor_user_id, action, target_type, target_id, outcome)
  values (p_agency_id, auth.uid(), 'venue.create', 'venue', v_venue.id, 'ok');

  return v_venue;
end;
$$;

create or replace function public.set_opportunity_venue(
  p_opportunity_id uuid,
  p_venue_id uuid
)
returns public.opportunities
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_opp public.opportunities;
  v_venue public.venues;
begin
  select * into v_opp from public.opportunities where id = p_opportunity_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if not private.is_agency_member(v_opp.agency_id, array['owner', 'booker']::text[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_venue_id is null then
    update public.opportunities
    set venue_id = null,
        version = version + 1,
        updated_at = now()
    where id = v_opp.id
    returning * into v_opp;
    return v_opp;
  end if;

  select * into v_venue
  from public.venues
  where id = p_venue_id and agency_id = v_opp.agency_id;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  update public.opportunities
  set venue_id = v_venue.id,
      venue_name = v_venue.name,
      city = v_venue.city,
      version = version + 1,
      updated_at = now()
  where id = v_opp.id
  returning * into v_opp;

  insert into public.audit_events (
    agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome, metadata
  ) values (
    v_opp.agency_id, v_opp.artist_id, auth.uid(), 'opportunity.set_venue', 'opportunity', v_opp.id, 'ok',
    jsonb_build_object('venue_id', v_venue.id)
  );

  return v_opp;
end;
$$;

-- Recreate create_opportunity with optional venue_id (drops prior signature).
drop function if exists public.create_opportunity(uuid, uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, text, integer);

create or replace function public.create_opportunity(
  p_agency_id uuid,
  p_artist_id uuid,
  p_organization_id uuid,
  p_venue_name text,
  p_city text,
  p_proposed_starts_at timestamptz,
  p_proposed_ends_at timestamptz,
  p_next_action_at timestamptz,
  p_next_action_label text,
  p_private_notes text default null,
  p_estimated_fee_minor integer default null,
  p_venue_id uuid default null
)
returns public.opportunities
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_opp public.opportunities;
  v_venue public.venues;
  v_venue_name text := p_venue_name;
  v_city text := p_city;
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

  if not exists (
    select 1 from public.organizations o
    where o.id = p_organization_id and o.agency_id = p_agency_id
  ) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if p_venue_id is not null then
    select * into v_venue
    from public.venues
    where id = p_venue_id and agency_id = p_agency_id;
    if not found then
      raise exception 'NOT_FOUND' using errcode = 'P0002';
    end if;
    v_venue_name := v_venue.name;
    v_city := v_venue.city;
  end if;

  insert into public.opportunities (
    agency_id, artist_id, organization_id, venue_id, venue_name, city,
    proposed_starts_at, proposed_ends_at, stage, next_action_at, next_action_label, created_by
  ) values (
    p_agency_id, p_artist_id, p_organization_id, p_venue_id, v_venue_name, v_city,
    p_proposed_starts_at, p_proposed_ends_at, 'qualified',
    p_next_action_at, p_next_action_label, auth.uid()
  )
  returning * into v_opp;

  insert into public.opportunity_private (
    opportunity_id, agency_id, notes, estimated_fee_minor
  ) values (
    v_opp.id, p_agency_id, p_private_notes, p_estimated_fee_minor
  );

  insert into public.audit_events (
    agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome, metadata
  ) values (
    p_agency_id, p_artist_id, auth.uid(), 'opportunity.create', 'opportunity', v_opp.id, 'ok',
    jsonb_build_object('venue_id', p_venue_id)
  );

  return v_opp;
end;
$$;

-- Mark expired active holds (calendar / confirm consistency).
create or replace function public.refresh_expired_holds(p_artist_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_artist_id is not null then
    if not exists (
      select 1 from public.artists a
      where a.id = p_artist_id
        and private.is_agency_member(a.agency_id)
    ) then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
  end if;

  update public.holds h
  set status = 'expired',
      updated_at = now()
  where h.status = 'active'
    and h.expires_at < now()
    and (p_artist_id is null or h.artist_id = p_artist_id)
    and private.is_agency_member(h.agency_id);

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Agency calendar projection (gigs + holds). Portal roles have no execute grant path via RLS helpers.
create or replace function public.artist_calendar(p_artist_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agency_id uuid;
  v_gigs jsonb;
  v_holds jsonb;
begin
  select a.agency_id into v_agency_id
  from public.artists a
  where a.id = p_artist_id;

  if v_agency_id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if not private.is_agency_member(v_agency_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  -- Expire stale holds before projecting
  update public.holds h
  set status = 'expired',
      updated_at = now()
  where h.artist_id = p_artist_id
    and h.status = 'active'
    and h.expires_at < now();

  select coalesce(jsonb_agg(jsonb_build_object(
    'kind', 'gig',
    'id', g.id,
    'opportunity_id', g.opportunity_id,
    'title', g.title,
    'venue_id', g.venue_id,
    'venue_name', g.venue_name,
    'venue_address', g.venue_address,
    'city', g.city,
    'starts_at', g.starts_at,
    'ends_at', g.ends_at,
    'lifecycle', g.lifecycle,
    'timezone', g.timezone
  ) order by g.starts_at), '[]'::jsonb)
  into v_gigs
  from public.gigs g
  where g.artist_id = p_artist_id
    and g.lifecycle in ('confirmed', 'in_preparation', 'completed');

  select coalesce(jsonb_agg(jsonb_build_object(
    'kind', 'hold',
    'id', h.id,
    'opportunity_id', h.opportunity_id,
    'starts_at', h.starts_at,
    'ends_at', h.ends_at,
    'expires_at', h.expires_at,
    'status', h.status,
    'priority', h.priority,
    'occupies_slot', (h.status = 'active' and h.expires_at > now())
  ) order by h.starts_at), '[]'::jsonb)
  into v_holds
  from public.holds h
  where h.artist_id = p_artist_id
    and h.status in ('active', 'expired', 'converted');

  return jsonb_build_object(
    'artist_id', p_artist_id,
    'timezone', 'Europe/Stockholm',
    'gigs', v_gigs,
    'holds', v_holds
  );
end;
$$;

-- Patch confirm_gig to copy venue_id + address from linked venue when present.
create or replace function public.confirm_gig(
  p_opportunity_id uuid,
  p_offer_id uuid,
  p_hold_id uuid,
  p_expected_offer_revision int,
  p_idempotency_key text
)
returns public.gigs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_opp public.opportunities;
  v_offer public.offers;
  v_hold public.holds;
  v_gig public.gigs;
  v_venue public.venues;
  v_address text;
begin
  if p_idempotency_key is null or length(trim(p_idempotency_key)) < 4 then
    raise exception 'MISSING_DATA' using errcode = 'P0001';
  end if;

  select * into v_opp from public.opportunities where id = p_opportunity_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if not private.is_agency_member(v_opp.agency_id, array['owner', 'booker']::text[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_opp.artist_id::text, 0));

  select g.* into v_gig
  from public.outbox_events e
  join public.gigs g on g.id = (e.payload ->> 'gig_id')::uuid
  where e.agency_id = v_opp.agency_id
    and e.idempotency_key = p_idempotency_key
    and e.event_type = 'gig.confirmed';
  if found then
    return v_gig;
  end if;

  if v_opp.stage = 'won' then
    select * into v_gig from public.gigs
    where opportunity_id = v_opp.id and lifecycle <> 'cancelled'
    limit 1;
    if found then
      return v_gig;
    end if;
  end if;

  select * into v_offer from public.offers where id = p_offer_id for update;
  if not found or v_offer.opportunity_id <> v_opp.id then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_offer.revision <> p_expected_offer_revision then
    raise exception 'STALE_VERSION' using errcode = 'P0001';
  end if;

  if v_offer.status <> 'accepted' then
    raise exception 'NEEDS_APPROVAL' using errcode = 'P0001';
  end if;

  if v_offer.valid_until is not null and v_offer.valid_until < now() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.approval_requests ar
    where ar.object_type = 'offer'
      and ar.object_id = v_offer.id
      and ar.revision = v_offer.revision
      and ar.decision = 'approved'
  ) then
    raise exception 'NEEDS_APPROVAL' using errcode = 'P0001';
  end if;

  select * into v_hold from public.holds where id = p_hold_id for update;
  if not found or v_hold.opportunity_id <> v_opp.id then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_hold.status = 'active' and v_hold.expires_at < now() then
    update public.holds set status = 'expired', updated_at = now() where id = v_hold.id;
    v_hold.status := 'expired';
  end if;

  if v_hold.status <> 'active' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.gigs g
    where g.artist_id = v_opp.artist_id
      and g.lifecycle in ('confirmed', 'in_preparation')
      and g.starts_at < v_hold.ends_at
      and coalesce(g.ends_at, g.starts_at + interval '2 hours') > v_hold.starts_at
  ) then
    raise exception 'CONFLICT' using errcode = 'P0001';
  end if;

  v_address := null;
  if v_opp.venue_id is not null then
    select * into v_venue from public.venues where id = v_opp.venue_id;
    if found then
      v_address := v_venue.address;
    end if;
  end if;

  insert into public.gigs (
    agency_id, artist_id, opportunity_id, agreed_offer_id, venue_id, title, venue_name, venue_address, city,
    starts_at, ends_at, timezone, lifecycle, created_by
  ) values (
    v_opp.agency_id, v_opp.artist_id, v_opp.id, v_offer.id, v_opp.venue_id,
    coalesce(v_opp.venue_name, 'Bekräftad spelning'),
    v_opp.venue_name, v_address, v_opp.city,
    v_hold.starts_at, v_hold.ends_at, 'Europe/Stockholm', 'confirmed', auth.uid()
  )
  returning * into v_gig;

  insert into public.gig_internal (gig_id, agency_id, internal_notes)
  values (
    v_gig.id, v_opp.agency_id,
    'Bekräftad via CRM. Interna förhandlingsnoter stannar i byrån.'
  );

  insert into public.gig_commercial (gig_id, agency_id, fee_minor, currency, commission_bps)
  values (v_gig.id, v_opp.agency_id, v_offer.fee_minor, v_offer.currency, 1500);

  update public.holds
  set status = 'converted', updated_at = now()
  where id = v_hold.id;

  update public.opportunities
  set stage = 'won',
      version = version + 1,
      next_action_label = null,
      updated_at = now()
  where id = v_opp.id;

  insert into public.outbox_events (
    agency_id, artist_id, event_type, payload, idempotency_key, state
  ) values (
    v_opp.agency_id, v_opp.artist_id, 'gig.confirmed',
    jsonb_build_object(
      'gig_id', v_gig.id,
      'opportunity_id', v_opp.id,
      'offer_id', v_offer.id,
      'hold_id', v_hold.id,
      'venue_id', v_opp.venue_id
    ),
    p_idempotency_key, 'pending'
  );

  insert into public.audit_events (
    agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome, metadata
  ) values (
    v_opp.agency_id, v_opp.artist_id, auth.uid(), 'gig.confirm', 'gig', v_gig.id, 'ok',
    jsonb_build_object('idempotency_key', p_idempotency_key, 'venue_id', v_opp.venue_id)
  );

  return v_gig;
exception
  when unique_violation then
    select g.* into v_gig
    from public.gigs g
    where g.opportunity_id = p_opportunity_id and g.lifecycle <> 'cancelled'
    limit 1;
    if found then
      return v_gig;
    end if;
    raise exception 'CONFLICT' using errcode = 'P0001';
end;
$$;

revoke all on function public.create_venue(uuid, text, text, text) from public;
revoke all on function public.set_opportunity_venue(uuid, uuid) from public;
revoke all on function public.create_opportunity(uuid, uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, text, integer, uuid) from public;
revoke all on function public.refresh_expired_holds(uuid) from public;
revoke all on function public.artist_calendar(uuid) from public;

grant execute on function public.create_venue(uuid, text, text, text) to authenticated;
grant execute on function public.set_opportunity_venue(uuid, uuid) to authenticated;
grant execute on function public.create_opportunity(uuid, uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, text, integer, uuid) to authenticated;
grant execute on function public.refresh_expired_holds(uuid) to authenticated;
grant execute on function public.artist_calendar(uuid) to authenticated;
grant execute on function public.confirm_gig(uuid, uuid, uuid, integer, text) to authenticated;
