-- M02 CRM booking slice + T06 membership revoke.
-- External integrations remain disabled.

-- ---------------------------------------------------------------------------
-- T06: revoke artist membership (owner only)
-- ---------------------------------------------------------------------------

create or replace function public.revoke_artist_membership(
  p_membership_id uuid,
  p_reason text default null
)
returns public.artist_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.artist_memberships;
begin
  select * into v_row
  from public.artist_memberships m
  where m.id = p_membership_id
  for update;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if not private.is_agency_owner(v_row.agency_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if v_row.status = 'revoked' then
    return v_row;
  end if;

  update public.artist_memberships
  set status = 'revoked',
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  -- Pending invitations for same recipient/role/artist become revoked
  update public.invitations i
  set revoked_at = now()
  where i.agency_id = v_row.agency_id
    and i.artist_id = v_row.artist_id
    and i.role = v_row.role
    and i.accepted_at is null
    and i.revoked_at is null;

  insert into public.audit_events (
    agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome, metadata
  ) values (
    v_row.agency_id, v_row.artist_id, auth.uid(), 'membership.revoke', 'artist_membership',
    v_row.id, 'ok', jsonb_build_object('reason', p_reason, 'user_id', v_row.user_id, 'role', v_row.role)
  );

  return v_row;
end;
$$;

revoke all on function public.revoke_artist_membership(uuid, text) from public;
grant execute on function public.revoke_artist_membership(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- M02 tables
-- ---------------------------------------------------------------------------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  name text not null,
  legal_name text,
  org_number text,
  type text not null default 'promoter'
    check (type in ('promoter', 'venue_company', 'festival', 'other')),
  website text,
  status text not null default 'active'
    check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create unique index organizations_agency_id_id_uidx
  on public.organizations (agency_id, id);

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  artist_id uuid not null,
  organization_id uuid not null,
  venue_name text,
  city text,
  proposed_starts_at timestamptz not null,
  proposed_ends_at timestamptz,
  stage text not null default 'discovered'
    check (stage in (
      'discovered', 'qualified', 'contacted', 'in_dialogue', 'option',
      'negotiating', 'contract_sent', 'won', 'lost', 'archived'
    )),
  next_action_at timestamptz,
  next_action_label text,
  outcome_reason text,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id),
  foreign key (agency_id, artist_id) references public.artists (agency_id, id),
  foreign key (agency_id, organization_id) references public.organizations (agency_id, id)
);

create unique index opportunities_agency_id_id_uidx
  on public.opportunities (agency_id, id);

create index opportunities_artist_stage_idx
  on public.opportunities (agency_id, artist_id, stage);

create table public.opportunity_private (
  opportunity_id uuid primary key,
  agency_id uuid not null,
  notes text,
  fit_score numeric,
  estimated_fee_minor integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (agency_id, opportunity_id)
    references public.opportunities (agency_id, id)
);

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  opportunity_id uuid not null,
  revision int not null,
  fee_minor integer not null,
  currency text not null default 'SEK',
  fee_basis text not null default 'fixed'
    check (fee_basis in ('fixed', 'guarantee_plus', 'door_deal')),
  terms jsonb not null default '{}'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'proposed', 'accepted', 'rejected', 'expired', 'superseded')),
  valid_until timestamptz,
  acceptance_evidence text,
  accepted_at timestamptz,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  unique (opportunity_id, revision),
  foreign key (agency_id, opportunity_id)
    references public.opportunities (agency_id, id)
);

create table public.holds (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  opportunity_id uuid not null,
  artist_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  priority text not null default 'blocking'
    check (priority in ('blocking', 'soft')),
  expires_at timestamptz not null,
  status text not null default 'active'
    check (status in ('active', 'released', 'expired', 'converted')),
  version int not null default 1,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (agency_id, opportunity_id)
    references public.opportunities (agency_id, id),
  foreign key (agency_id, artist_id)
    references public.artists (agency_id, id)
);

create index holds_artist_active_idx
  on public.holds (artist_id, status, starts_at, ends_at);

create table public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  artist_id uuid,
  object_type text not null,
  object_id uuid not null,
  revision int not null default 1,
  payload_hash text,
  approver_user_id uuid references auth.users (id),
  decision text not null default 'pending'
    check (decision in ('pending', 'approved', 'rejected', 'expired', 'invalidated')),
  expires_at timestamptz,
  decision_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.outbox_events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  artist_id uuid,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  idempotency_key text not null,
  state text not null default 'pending'
    check (state in ('pending', 'processed', 'failed', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (agency_id, idempotency_key)
);

alter table public.gigs
  add column if not exists opportunity_id uuid,
  add column if not exists agreed_offer_id uuid;

create unique index if not exists gigs_one_active_per_opportunity_uidx
  on public.gigs (opportunity_id)
  where opportunity_id is not null and lifecycle <> 'cancelled';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.opportunities enable row level security;
alter table public.opportunity_private enable row level security;
alter table public.offers enable row level security;
alter table public.holds enable row level security;
alter table public.approval_requests enable row level security;
alter table public.outbox_events enable row level security;

create policy organizations_agency on public.organizations
  for all to authenticated
  using (private.is_agency_member(agency_id))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy opportunities_agency on public.opportunities
  for all to authenticated
  using (private.is_agency_member(agency_id))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy opportunity_private_agency on public.opportunity_private
  for all to authenticated
  using (private.is_agency_member(agency_id))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy offers_agency on public.offers
  for all to authenticated
  using (private.is_agency_member(agency_id))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy holds_agency on public.holds
  for all to authenticated
  using (private.is_agency_member(agency_id))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy approval_requests_agency on public.approval_requests
  for all to authenticated
  using (private.is_agency_member(agency_id))
  with check (private.is_agency_member(agency_id, array['owner', 'booker']::text[]));

create policy outbox_events_agency_select on public.outbox_events
  for select to authenticated
  using (private.is_agency_member(agency_id));

grant select, insert, update, delete on public.organizations to authenticated;
grant select, insert, update, delete on public.opportunities to authenticated;
grant select, insert, update, delete on public.opportunity_private to authenticated;
grant select, insert, update, delete on public.offers to authenticated;
grant select, insert, update, delete on public.holds to authenticated;
grant select, insert, update, delete on public.approval_requests to authenticated;
grant select on public.outbox_events to authenticated;

-- ---------------------------------------------------------------------------
-- CRM RPCs
-- ---------------------------------------------------------------------------

create or replace function public.create_organization(
  p_agency_id uuid,
  p_name text,
  p_type text default 'promoter',
  p_city_note text default null
)
returns public.organizations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
begin
  if not private.is_agency_member(p_agency_id, array['owner', 'booker']::text[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  insert into public.organizations (agency_id, name, type, created_by)
  values (p_agency_id, p_name, coalesce(p_type, 'promoter'), auth.uid())
  returning * into v_org;

  insert into public.audit_events (agency_id, actor_user_id, action, target_type, target_id, outcome, metadata)
  values (
    p_agency_id, auth.uid(), 'organization.create', 'organization', v_org.id, 'ok',
    jsonb_build_object('city_note', p_city_note)
  );

  return v_org;
end;
$$;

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
  p_estimated_fee_minor integer default null
)
returns public.opportunities
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_opp public.opportunities;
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

  insert into public.opportunities (
    agency_id, artist_id, organization_id, venue_name, city,
    proposed_starts_at, proposed_ends_at, stage, next_action_at, next_action_label, created_by
  ) values (
    p_agency_id, p_artist_id, p_organization_id, p_venue_name, p_city,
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
    agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome
  ) values (
    p_agency_id, p_artist_id, auth.uid(), 'opportunity.create', 'opportunity', v_opp.id, 'ok'
  );

  return v_opp;
end;
$$;

create or replace function public.place_hold(
  p_opportunity_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_expires_at timestamptz,
  p_priority text default 'blocking'
)
returns public.holds
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_opp public.opportunities;
  v_hold public.holds;
begin
  select * into v_opp from public.opportunities where id = p_opportunity_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if not private.is_agency_member(v_opp.agency_id, array['owner', 'booker']::text[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_ends_at <= p_starts_at or p_expires_at <= now() then
    raise exception 'MISSING_DATA' using errcode = 'P0001';
  end if;

  -- Hard stop: overlapping confirmed gig
  if exists (
    select 1 from public.gigs g
    where g.artist_id = v_opp.artist_id
      and g.lifecycle in ('confirmed', 'in_preparation')
      and g.starts_at < p_ends_at
      and coalesce(g.ends_at, g.starts_at + interval '2 hours') > p_starts_at
  ) then
    raise exception 'CONFLICT' using errcode = 'P0001';
  end if;

  insert into public.holds (
    agency_id, opportunity_id, artist_id, starts_at, ends_at, priority, expires_at, status, created_by
  ) values (
    v_opp.agency_id, v_opp.id, v_opp.artist_id, p_starts_at, p_ends_at,
    coalesce(p_priority, 'blocking'), p_expires_at, 'active', auth.uid()
  )
  returning * into v_hold;

  update public.opportunities
  set stage = 'option',
      version = version + 1,
      updated_at = now()
  where id = v_opp.id;

  insert into public.audit_events (
    agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome
  ) values (
    v_opp.agency_id, v_opp.artist_id, auth.uid(), 'hold.place', 'hold', v_hold.id, 'ok'
  );

  return v_hold;
end;
$$;

create or replace function public.create_offer(
  p_opportunity_id uuid,
  p_fee_minor integer,
  p_currency text default 'SEK',
  p_fee_basis text default 'fixed',
  p_terms jsonb default '{}'::jsonb,
  p_valid_until timestamptz default null
)
returns public.offers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_opp public.opportunities;
  v_offer public.offers;
  v_revision int;
begin
  select * into v_opp from public.opportunities where id = p_opportunity_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if not private.is_agency_member(v_opp.agency_id, array['owner', 'booker']::text[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_fee_minor is null or p_fee_minor < 0 then
    raise exception 'MISSING_DATA' using errcode = 'P0001';
  end if;

  select coalesce(max(revision), 0) + 1 into v_revision
  from public.offers where opportunity_id = p_opportunity_id;

  update public.offers
  set status = 'superseded'
  where opportunity_id = p_opportunity_id
    and status in ('draft', 'proposed', 'accepted');

  -- Invalidate pending approvals for superseded offers
  update public.approval_requests ar
  set decision = 'invalidated'
  where ar.object_type = 'offer'
    and ar.object_id in (
      select o.id from public.offers o
      where o.opportunity_id = p_opportunity_id and o.status = 'superseded'
    )
    and ar.decision = 'pending';

  insert into public.offers (
    agency_id, opportunity_id, revision, fee_minor, currency, fee_basis, terms, status, valid_until, created_by
  ) values (
    v_opp.agency_id, v_opp.id, v_revision, p_fee_minor, coalesce(p_currency, 'SEK'),
    coalesce(p_fee_basis, 'fixed'), coalesce(p_terms, '{}'::jsonb), 'proposed', p_valid_until, auth.uid()
  )
  returning * into v_offer;

  update public.opportunities
  set stage = 'negotiating',
      version = version + 1,
      updated_at = now()
  where id = v_opp.id;

  insert into public.audit_events (
    agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome, metadata
  ) values (
    v_opp.agency_id, v_opp.artist_id, auth.uid(), 'offer.create', 'offer', v_offer.id, 'ok',
    jsonb_build_object('revision', v_revision, 'fee_minor', p_fee_minor)
  );

  return v_offer;
end;
$$;

create or replace function public.record_offer_acceptance(
  p_offer_id uuid,
  p_expected_revision int,
  p_acceptance_evidence text
)
returns public.offers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_offer public.offers;
  v_opp public.opportunities;
begin
  select * into v_offer from public.offers where id = p_offer_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if not private.is_agency_member(v_offer.agency_id, array['owner', 'booker']::text[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if v_offer.revision <> p_expected_revision then
    raise exception 'STALE_VERSION' using errcode = 'P0001';
  end if;

  if v_offer.status not in ('proposed', 'accepted') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_acceptance_evidence is null or length(trim(p_acceptance_evidence)) < 3 then
    raise exception 'MISSING_DATA' using errcode = 'P0001';
  end if;

  update public.offers
  set status = 'accepted',
      acceptance_evidence = trim(p_acceptance_evidence),
      accepted_at = now()
  where id = v_offer.id
  returning * into v_offer;

  select * into v_opp from public.opportunities where id = v_offer.opportunity_id;

  insert into public.approval_requests (
    agency_id, artist_id, object_type, object_id, revision, payload_hash, decision, decision_at
  ) values (
    v_offer.agency_id, v_opp.artist_id, 'offer', v_offer.id, v_offer.revision,
    encode(extensions.digest(coalesce(v_offer.acceptance_evidence, ''), 'sha256'), 'hex'),
    'approved', now()
  );

  update public.opportunities
  set stage = 'contract_sent',
      version = version + 1,
      updated_at = now()
  where id = v_offer.opportunity_id;

  insert into public.audit_events (
    agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome
  ) values (
    v_offer.agency_id, v_opp.artist_id, auth.uid(), 'offer.accept_evidence', 'offer', v_offer.id, 'ok'
  );

  return v_offer;
end;
$$;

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
  v_existing_event uuid;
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

  -- Serialize confirmations per artist
  perform pg_advisory_xact_lock(hashtextextended(v_opp.artist_id::text, 0));

  -- Idempotent replay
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

  -- Required approval: accepted offer must have approved request at same revision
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

  if v_hold.expires_at < now() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  -- Scheduling conflict with existing confirmed/in_preparation gigs
  if exists (
    select 1 from public.gigs g
    where g.artist_id = v_opp.artist_id
      and g.lifecycle in ('confirmed', 'in_preparation')
      and g.starts_at < v_hold.ends_at
      and coalesce(g.ends_at, g.starts_at + interval '2 hours') > v_hold.starts_at
  ) then
    raise exception 'CONFLICT' using errcode = 'P0001';
  end if;

  -- Concurrent overlapping active blocking holds converting? advisory lock covers artist.
  -- Also refuse if another active confirmed gig would be created for same window via unique opportunity.

  insert into public.gigs (
    agency_id, artist_id, opportunity_id, agreed_offer_id, title, venue_name, venue_address, city,
    starts_at, ends_at, timezone, lifecycle, created_by
  ) values (
    v_opp.agency_id, v_opp.artist_id, v_opp.id, v_offer.id,
    coalesce(v_opp.venue_name, 'Bekräftad spelning'),
    v_opp.venue_name, null, v_opp.city,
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
      'hold_id', v_hold.id
    ),
    p_idempotency_key, 'pending'
  );

  insert into public.audit_events (
    agency_id, artist_id, actor_user_id, action, target_type, target_id, outcome, metadata
  ) values (
    v_opp.agency_id, v_opp.artist_id, auth.uid(), 'gig.confirm', 'gig', v_gig.id, 'ok',
    jsonb_build_object('idempotency_key', p_idempotency_key)
  );

  return v_gig;
exception
  when unique_violation then
    -- Concurrent confirm on same opportunity or idempotency key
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

revoke all on function public.create_organization(uuid, text, text, text) from public;
revoke all on function public.create_opportunity(uuid, uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, text, integer) from public;
revoke all on function public.place_hold(uuid, timestamptz, timestamptz, timestamptz, text) from public;
revoke all on function public.create_offer(uuid, integer, text, text, jsonb, timestamptz) from public;
revoke all on function public.record_offer_acceptance(uuid, integer, text) from public;
revoke all on function public.confirm_gig(uuid, uuid, uuid, integer, text) from public;

grant execute on function public.create_organization(uuid, text, text, text) to authenticated;
grant execute on function public.create_opportunity(uuid, uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, text, integer) to authenticated;
grant execute on function public.place_hold(uuid, timestamptz, timestamptz, timestamptz, text) to authenticated;
grant execute on function public.create_offer(uuid, integer, text, text, jsonb, timestamptz) to authenticated;
grant execute on function public.record_offer_acceptance(uuid, integer, text) to authenticated;
grant execute on function public.confirm_gig(uuid, uuid, uuid, integer, text) to authenticated;
