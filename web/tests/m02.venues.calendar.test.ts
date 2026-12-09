/**
 * M02 venues + agency calendar: cross-scope, expired holds, overlap, Stockholm boundaries, portal denial.
 */
import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { account, clientAs, env, loadSeed, uniqueWindow, type Seed } from './helpers'
import type { SupabaseClient } from '@supabase/supabase-js'
import { stockholmDateKey } from '../src/lib/stockholm'

async function confirmableDeal(
  owner: SupabaseClient,
  agencyId: string,
  artistId: string,
  opts: {
    startsAt: string
    endsAt: string
    venueId?: string | null
    holdExpiresAt?: string
    orgName?: string
  },
) {
  const org = await owner.rpc('create_organization', {
    p_agency_id: agencyId,
    p_name: opts.orgName ?? `Org ${randomUUID().slice(0, 6)}`,
    p_type: 'promoter',
  })
  if (org.error) throw org.error

  const opp = await owner.rpc('create_opportunity', {
    p_agency_id: agencyId,
    p_artist_id: artistId,
    p_organization_id: org.data.id,
    p_venue_id: opts.venueId ?? null,
    p_venue_name: opts.venueId ? null : 'Legacy text venue',
    p_city: opts.venueId ? null : 'Stockholm',
    p_proposed_starts_at: opts.startsAt,
    p_proposed_ends_at: opts.endsAt,
    p_next_action_at: new Date(Date.now() + 3600_000).toISOString(),
    p_next_action_label: 'Hold + offer',
  })
  if (opp.error) throw opp.error

  const hold = await owner.rpc('place_hold', {
    p_opportunity_id: opp.data.id,
    p_starts_at: opts.startsAt,
    p_ends_at: opts.endsAt,
    p_expires_at: opts.holdExpiresAt ?? new Date(Date.now() + 86400_000).toISOString(),
    p_priority: 'blocking',
  })
  if (hold.error) throw hold.error

  const offer = await owner.rpc('create_offer', {
    p_opportunity_id: opp.data.id,
    p_fee_minor: 2800000,
    p_fee_basis: 'fixed',
  })
  if (offer.error) throw offer.error

  await owner.rpc('record_offer_acceptance', {
    p_offer_id: offer.data.id,
    p_expected_revision: offer.data.revision,
    p_acceptance_evidence: 'Synthetic buyer acceptance',
  })

  return { org: org.data, opp: opp.data, hold: hold.data, offer: offer.data }
}

describe('M02 venues and calendar', () => {
  let seed: Seed
  let ownerA: SupabaseClient
  let ownerB: SupabaseClient
  let managerA1: SupabaseClient
  let memberA1: SupabaseClient
  let venueA: { id: string; name: string; city: string; address: string }

  beforeAll(async () => {
    const { anon, service } = env()
    if (!anon || !service) throw new Error('Missing keys')
    seed = loadSeed()
    ownerA = await clientAs(account(seed, 'ownerA').email, account(seed, 'ownerA').password)
    ownerB = await clientAs(account(seed, 'ownerB').email, account(seed, 'ownerB').password)
    managerA1 = await clientAs(
      account(seed, 'managerA1').email,
      account(seed, 'managerA1').password,
    )
    memberA1 = await clientAs(account(seed, 'memberA1').email, account(seed, 'memberA1').password)

    const venue = await ownerA.rpc('create_venue', {
      p_agency_id: seed.ids.agencyA,
      p_name: 'Stockholm Arena Demo',
      p_city: 'Stockholm',
      p_address: 'Arenavägen 1',
    })
    if (venue.error) throw venue.error
    venueA = venue.data
  })

  it('creates venue-linked opportunity and allows opportunities without venue', async () => {
    const win1 = uniqueWindow()
    const win2 = uniqueWindow()
    const withVenue = await ownerA.rpc('create_opportunity', {
      p_agency_id: seed.ids.agencyA,
      p_artist_id: seed.ids.artistA1,
      p_organization_id: (
        await ownerA.rpc('create_organization', {
          p_agency_id: seed.ids.agencyA,
          p_name: `Promoter Venue ${Date.now()}`,
          p_type: 'promoter',
        })
      ).data.id,
      p_venue_id: venueA.id,
      p_venue_name: null,
      p_city: null,
      p_proposed_starts_at: win1.startsAt,
      p_proposed_ends_at: win1.endsAt,
      p_next_action_at: new Date(Date.now() + 3600_000).toISOString(),
      p_next_action_label: 'Offer',
    })
    expect(withVenue.error).toBeNull()
    expect(withVenue.data.venue_id).toBe(venueA.id)
    expect(withVenue.data.venue_name).toBe('Stockholm Arena Demo')
    expect(withVenue.data.city).toBe('Stockholm')

    const without = await ownerA.rpc('create_opportunity', {
      p_agency_id: seed.ids.agencyA,
      p_artist_id: seed.ids.artistA1,
      p_organization_id: withVenue.data.organization_id,
      p_venue_id: null,
      p_venue_name: 'Text-only hall',
      p_city: 'Uppsala',
      p_proposed_starts_at: win2.startsAt,
      p_proposed_ends_at: win2.endsAt,
      p_next_action_at: new Date(Date.now() + 3600_000).toISOString(),
      p_next_action_label: 'Find venue later',
    })
    expect(without.error).toBeNull()
    expect(without.data.venue_id).toBeNull()
    expect(without.data.venue_name).toBe('Text-only hall')
  })

  it('confirm copies venue address; publish keeps logistics only', async () => {
    const deal = await confirmableDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      ...uniqueWindow(),
      venueId: venueA.id,
      orgName: 'Publish Venue Promoter',
    })
    const confirm = await ownerA.rpc('confirm_gig', {
      p_opportunity_id: deal.opp.id,
      p_offer_id: deal.offer.id,
      p_hold_id: deal.hold.id,
      p_expected_offer_revision: deal.offer.revision,
      p_idempotency_key: `venue-pub-${deal.opp.id}`,
    })
    expect(confirm.error).toBeNull()
    expect(confirm.data.venue_id).toBe(venueA.id)
    expect(confirm.data.venue_address).toBe('Arenavägen 1')

    const pub = await ownerA.rpc('publish_gig_sheet', {
      p_gig_id: confirm.data.id,
      p_audience: 'both',
      p_expected_version: confirm.data.version,
    })
    expect(pub.error).toBeNull()

    const portal = await managerA1
      .from('portal_gig_publications')
      .select('snapshot')
      .eq('gig_id', confirm.data.id)
      .eq('state', 'published')
    expect((portal.data?.length ?? 0) > 0).toBe(true)
    const snap = JSON.stringify(portal.data?.[0]?.snapshot ?? {})
    expect(snap).toContain('Stockholm Arena Demo')
    expect(snap).not.toContain('2800000')
    expect(snap.toLowerCase()).not.toContain('internal')
  })

  it('cross-scope: other agency and portal cannot read venues or calendar holds', async () => {
    const otherVenue = await ownerB.from('venues').select('id').eq('id', venueA.id)
    expect(otherVenue.data).toEqual([])

    const mgrVenues = await managerA1.from('venues').select('id').eq('id', venueA.id)
    expect(mgrVenues.data).toEqual([])

    const memberHolds = await memberA1
      .from('holds')
      .select('id')
      .eq('artist_id', seed.ids.artistA1)
    expect(memberHolds.data).toEqual([])

    const mgrCal = await managerA1.rpc('artist_calendar', { p_artist_id: seed.ids.artistA1 })
    expect(mgrCal.error).toBeTruthy()

    const ownerBCal = await ownerB.rpc('artist_calendar', { p_artist_id: seed.ids.artistA1 })
    expect(ownerBCal.error).toBeTruthy()
  })

  it('expired hold frees date in calendar projection', async () => {
    const win = uniqueWindow()
    const deal = await confirmableDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: win.startsAt,
      endsAt: win.endsAt,
      venueId: venueA.id,
      orgName: 'Expire Calendar Hold',
    })

    await ownerA
      .from('holds')
      .update({ expires_at: new Date(Date.now() - 5000).toISOString() })
      .eq('id', deal.hold.id)

    const cal = await ownerA.rpc('artist_calendar', { p_artist_id: seed.ids.artistA1 })
    expect(cal.error).toBeNull()
    const holds = (cal.data as { holds: Array<{ id: string; status: string; occupies_slot: boolean }> })
      .holds
    const row = holds.find((h) => h.id === deal.hold.id)
    expect(row?.status).toBe('expired')
    expect(row?.occupies_slot).toBe(false)

    // Same Stockholm date can take a new overlapping booking after expiry
    const deal2 = await confirmableDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: win.startsAt,
      endsAt: win.endsAt,
      venueId: venueA.id,
      orgName: 'Reuse Freed Date',
    })
    const confirm = await ownerA.rpc('confirm_gig', {
      p_opportunity_id: deal2.opp.id,
      p_offer_id: deal2.offer.id,
      p_hold_id: deal2.hold.id,
      p_expected_offer_revision: deal2.offer.revision,
      p_idempotency_key: `freed-${deal2.opp.id}`,
    })
    expect(confirm.error).toBeNull()
  })

  it('overlapping active bookings still conflict', async () => {
    // Place both holds first (place_hold only blocks confirmed gigs), then confirm.
    const win = uniqueWindow({ durationHours: 4 })
    const midStart = new Date(new Date(win.startsAt).getTime() + 60 * 60 * 1000).toISOString()
    const midEnd = new Date(new Date(win.endsAt).getTime() - 60 * 60 * 1000).toISOString()
    const a = await confirmableDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: win.startsAt,
      endsAt: win.endsAt,
      orgName: 'Overlap A',
    })
    const b = await confirmableDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: midStart,
      endsAt: midEnd,
      orgName: 'Overlap B',
    })
    const first = await ownerA.rpc('confirm_gig', {
      p_opportunity_id: a.opp.id,
      p_offer_id: a.offer.id,
      p_hold_id: a.hold.id,
      p_expected_offer_revision: a.offer.revision,
      p_idempotency_key: `overlap-a-${a.opp.id}`,
    })
    expect(first.error).toBeNull()

    const second = await ownerA.rpc('confirm_gig', {
      p_opportunity_id: b.opp.id,
      p_offer_id: b.offer.id,
      p_hold_id: b.hold.id,
      p_expected_offer_revision: b.offer.revision,
      p_idempotency_key: `overlap-b-${b.opp.id}`,
    })
    expect(second.error).toBeTruthy()
  })

  it('Stockholm date boundary: late evening stays on local calendar date', async () => {
    // Use a unique New Year's Eve far ahead so UTC date would flip but Stockholm stays Dec 31.
    const year = 2035 + Math.floor(Math.random() * 40)
    const starts = `${year}-12-31T23:30:00+01:00`
    const ends = `${year + 1}-01-01T01:00:00+01:00`
    const deal = await confirmableDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: starts,
      endsAt: ends,
      venueId: venueA.id,
      orgName: 'NYE Boundary',
    })
    const confirm = await ownerA.rpc('confirm_gig', {
      p_opportunity_id: deal.opp.id,
      p_offer_id: deal.offer.id,
      p_hold_id: deal.hold.id,
      p_expected_offer_revision: deal.offer.revision,
      p_idempotency_key: `nye-${deal.opp.id}`,
    })
    expect(confirm.error).toBeNull()
    expect(stockholmDateKey(confirm.data.starts_at)).toBe(`${year}-12-31`)

    const cal = await ownerA.rpc('artist_calendar', { p_artist_id: seed.ids.artistA1 })
    const gigs = (cal.data as { gigs: Array<{ id: string; starts_at: string }> }).gigs
    const row = gigs.find((g) => g.id === confirm.data.id)
    expect(row).toBeTruthy()
    expect(stockholmDateKey(row!.starts_at)).toBe(`${year}-12-31`)
  })

  it('set_opportunity_venue rejects cross-agency venue id', async () => {
    const foreign = await ownerB.rpc('create_venue', {
      p_agency_id: seed.ids.agencyB,
      p_name: 'South Hall',
      p_city: 'Malmö',
      p_address: 'Södra 1',
    })
    expect(foreign.error).toBeNull()

    const win = uniqueWindow()
    const opp = await ownerA.rpc('create_opportunity', {
      p_agency_id: seed.ids.agencyA,
      p_artist_id: seed.ids.artistA1,
      p_organization_id: (
        await ownerA.rpc('create_organization', {
          p_agency_id: seed.ids.agencyA,
          p_name: `Cross Venue Org ${Date.now()}`,
          p_type: 'promoter',
        })
      ).data.id,
      p_venue_id: null,
      p_venue_name: 'Pending',
      p_city: 'Stockholm',
      p_proposed_starts_at: win.startsAt,
      p_proposed_ends_at: win.endsAt,
      p_next_action_at: new Date(Date.now() + 3600_000).toISOString(),
      p_next_action_label: 'Attach venue',
    })
    const attach = await ownerA.rpc('set_opportunity_venue', {
      p_opportunity_id: opp.data.id,
      p_venue_id: foreign.data.id,
    })
    expect(attach.error).toBeTruthy()
  })
})
