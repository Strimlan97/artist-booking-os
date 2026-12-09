/**
 * M02 CRM: happy path, expired hold, stale offer, concurrent overlapping confirms, cross-scope.
 */
import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { account, clientAs, env, loadSeed, type Seed } from './helpers'
import type { SupabaseClient } from '@supabase/supabase-js'

async function buildDeal(
  owner: SupabaseClient,
  agencyId: string,
  artistId: string,
  opts?: {
    startsAt?: string
    endsAt?: string
    holdExpiresAt?: string
    feeMinor?: number
    orgName?: string
  },
) {
  const starts = opts?.startsAt ?? '2027-04-10T19:00:00+02:00'
  const ends = opts?.endsAt ?? '2027-04-10T21:30:00+02:00'
  const org = await owner.rpc('create_organization', {
    p_agency_id: agencyId,
    p_name: opts?.orgName ?? `Promoter ${randomUUID().slice(0, 8)}`,
    p_type: 'promoter',
  })
  if (org.error) throw org.error

  const opp = await owner.rpc('create_opportunity', {
    p_agency_id: agencyId,
    p_artist_id: artistId,
    p_organization_id: org.data.id,
    p_venue_name: 'Demo Venue CRM',
    p_city: 'Uppsala',
    p_proposed_starts_at: starts,
    p_proposed_ends_at: ends,
    p_next_action_at: new Date(Date.now() + 3600_000).toISOString(),
    p_next_action_label: 'Confirm terms',
    p_private_notes: 'Internal only',
    p_estimated_fee_minor: opts?.feeMinor ?? 2500000,
  })
  if (opp.error) throw opp.error

  const hold = await owner.rpc('place_hold', {
    p_opportunity_id: opp.data.id,
    p_starts_at: starts,
    p_ends_at: ends,
    p_expires_at: opts?.holdExpiresAt ?? new Date(Date.now() + 86400_000).toISOString(),
    p_priority: 'blocking',
  })
  if (hold.error) throw hold.error

  const offer = await owner.rpc('create_offer', {
    p_opportunity_id: opp.data.id,
    p_fee_minor: opts?.feeMinor ?? 2500000,
    p_currency: 'SEK',
    p_fee_basis: 'fixed',
    p_terms: { travel: 'buyer' },
  })
  if (offer.error) throw offer.error

  return { org: org.data, opp: opp.data, hold: hold.data, offer: offer.data, starts, ends }
}

describe('M02 CRM booking', () => {
  let seed: Seed
  let ownerA: SupabaseClient
  let ownerB: SupabaseClient
  let managerA1: SupabaseClient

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
  })

  it('T10 happy path: org → opportunity → hold → offer → accept → confirm → publish', async () => {
    const deal = await buildDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: '2027-05-01T19:00:00+02:00',
      endsAt: '2027-05-01T21:30:00+02:00',
      orgName: 'Happy Path Promoter',
    })

    const accept = await ownerA.rpc('record_offer_acceptance', {
      p_offer_id: deal.offer.id,
      p_expected_revision: deal.offer.revision,
      p_acceptance_evidence: 'Buyer email: we accept fixed 25 000 SEK.',
    })
    expect(accept.error).toBeNull()

    const confirm = await ownerA.rpc('confirm_gig', {
      p_opportunity_id: deal.opp.id,
      p_offer_id: deal.offer.id,
      p_hold_id: deal.hold.id,
      p_expected_offer_revision: deal.offer.revision,
      p_idempotency_key: `happy-${deal.opp.id}`,
    })
    expect(confirm.error).toBeNull()
    expect(confirm.data.lifecycle).toBe('confirmed')
    expect(confirm.data.opportunity_id).toBe(deal.opp.id)

    // Idempotent replay
    const replay = await ownerA.rpc('confirm_gig', {
      p_opportunity_id: deal.opp.id,
      p_offer_id: deal.offer.id,
      p_hold_id: deal.hold.id,
      p_expected_offer_revision: deal.offer.revision,
      p_idempotency_key: `happy-${deal.opp.id}`,
    })
    expect(replay.error).toBeNull()
    expect(replay.data.id).toBe(confirm.data.id)

    const { data: outbox } = await ownerA
      .from('outbox_events')
      .select('*')
      .eq('idempotency_key', `happy-${deal.opp.id}`)
    expect(outbox?.length).toBe(1)
    expect(outbox?.[0]?.event_type).toBe('gig.confirmed')

    const pub = await ownerA.rpc('publish_gig_sheet', {
      p_gig_id: confirm.data.id,
      p_audience: 'both',
      p_expected_version: confirm.data.version,
    })
    expect(pub.error).toBeNull()

    const portal = await managerA1
      .from('portal_gig_publications')
      .select('snapshot, state')
      .eq('gig_id', confirm.data.id)
      .eq('state', 'published')
    expect((portal.data?.length ?? 0) > 0).toBe(true)
    const snap = JSON.stringify(portal.data?.[0]?.snapshot ?? {})
    expect(snap).not.toContain('2500000')
    expect(snap.toLowerCase()).not.toContain('internal')

    const commercial = await managerA1.from('gig_commercial').select('*').eq('gig_id', confirm.data.id)
    expect(commercial.data).toEqual([])
  })

  it('place_hold rejects already-expired expiry timestamp', async () => {
    const org = await ownerA.rpc('create_organization', {
      p_agency_id: seed.ids.agencyA,
      p_name: `Past Hold Org ${Date.now()}`,
      p_type: 'promoter',
    })
    const opp = await ownerA.rpc('create_opportunity', {
      p_agency_id: seed.ids.agencyA,
      p_artist_id: seed.ids.artistA1,
      p_organization_id: org.data.id,
      p_venue_name: 'Past Hold Venue',
      p_city: 'Örebro',
      p_proposed_starts_at: '2027-05-08T19:00:00+02:00',
      p_proposed_ends_at: '2027-05-08T21:30:00+02:00',
      p_next_action_at: new Date(Date.now() + 3600_000).toISOString(),
      p_next_action_label: 'x',
    })
    const hold = await ownerA.rpc('place_hold', {
      p_opportunity_id: opp.data.id,
      p_starts_at: '2027-05-08T19:00:00+02:00',
      p_ends_at: '2027-05-08T21:30:00+02:00',
      p_expires_at: new Date(Date.now() - 60_000).toISOString(),
      p_priority: 'blocking',
    })
    expect(hold.error).toBeTruthy()
  })

  it('expired hold blocked at confirm', async () => {
    const deal = await buildDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: '2027-05-09T19:00:00+02:00',
      endsAt: '2027-05-09T21:30:00+02:00',
      orgName: 'Expire At Confirm',
    })
    await ownerA.rpc('record_offer_acceptance', {
      p_offer_id: deal.offer.id,
      p_expected_revision: deal.offer.revision,
      p_acceptance_evidence: 'Accepted then hold expires',
    })

    // Use owner update? holds RLS allows agency update — set expires_at in the past
    const { error: updErr } = await ownerA
      .from('holds')
      .update({ expires_at: new Date(Date.now() - 1000).toISOString() })
      .eq('id', deal.hold.id)
    expect(updErr).toBeNull()

    const confirm = await ownerA.rpc('confirm_gig', {
      p_opportunity_id: deal.opp.id,
      p_offer_id: deal.offer.id,
      p_hold_id: deal.hold.id,
      p_expected_offer_revision: deal.offer.revision,
      p_idempotency_key: `expired-${deal.opp.id}`,
    })
    expect(confirm.error).toBeTruthy()
  })

  it('T12 stale offer revision cannot be confirmed', async () => {
    const deal = await buildDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: '2027-05-15T19:00:00+02:00',
      endsAt: '2027-05-15T21:30:00+02:00',
      orgName: 'Stale Offer Promoter',
      feeMinor: 3000000,
    })
    await ownerA.rpc('record_offer_acceptance', {
      p_offer_id: deal.offer.id,
      p_expected_revision: deal.offer.revision,
      p_acceptance_evidence: 'Accepted r1',
    })

    const offer2 = await ownerA.rpc('create_offer', {
      p_opportunity_id: deal.opp.id,
      p_fee_minor: 3200000,
      p_fee_basis: 'fixed',
    })
    expect(offer2.error).toBeNull()
    expect(offer2.data.revision).toBe(deal.offer.revision + 1)

    // Prior accepted offer is superseded — cannot confirm
    const stale = await ownerA.rpc('confirm_gig', {
      p_opportunity_id: deal.opp.id,
      p_offer_id: deal.offer.id,
      p_hold_id: deal.hold.id,
      p_expected_offer_revision: deal.offer.revision,
      p_idempotency_key: `stale-${deal.opp.id}`,
    })
    expect(stale.error).toBeTruthy()

    // Wrong revision on the new offer fails accept
    const badAccept = await ownerA.rpc('record_offer_acceptance', {
      p_offer_id: offer2.data.id,
      p_expected_revision: offer2.data.revision - 1,
      p_acceptance_evidence: 'wrong rev',
    })
    expect(badAccept.error).toBeTruthy()
    expect(String(badAccept.error?.message)).toMatch(/STALE_VERSION|P0001/)
  })

  it('T11 concurrent overlapping confirms: at most one gig', async () => {
    const windowStart = '2027-06-01T18:00:00+02:00'
    const windowEnd = '2027-06-01T22:00:00+02:00'

    const deal1 = await buildDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: windowStart,
      endsAt: windowEnd,
      orgName: 'Concurrent A',
    })
    const deal2 = await buildDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: '2027-06-01T19:00:00+02:00',
      endsAt: '2027-06-01T21:00:00+02:00',
      orgName: 'Concurrent B',
    })

    await ownerA.rpc('record_offer_acceptance', {
      p_offer_id: deal1.offer.id,
      p_expected_revision: deal1.offer.revision,
      p_acceptance_evidence: 'Accept A',
    })
    await ownerA.rpc('record_offer_acceptance', {
      p_offer_id: deal2.offer.id,
      p_expected_revision: deal2.offer.revision,
      p_acceptance_evidence: 'Accept B',
    })

    const [r1, r2] = await Promise.all([
      ownerA.rpc('confirm_gig', {
        p_opportunity_id: deal1.opp.id,
        p_offer_id: deal1.offer.id,
        p_hold_id: deal1.hold.id,
        p_expected_offer_revision: deal1.offer.revision,
        p_idempotency_key: `concurrent-a-${deal1.opp.id}`,
      }),
      ownerA.rpc('confirm_gig', {
        p_opportunity_id: deal2.opp.id,
        p_offer_id: deal2.offer.id,
        p_hold_id: deal2.hold.id,
        p_expected_offer_revision: deal2.offer.revision,
        p_idempotency_key: `concurrent-b-${deal2.opp.id}`,
      }),
    ])

    const successes = [r1, r2].filter((r) => !r.error)
    const failures = [r1, r2].filter((r) => r.error)
    expect(successes.length).toBe(1)
    expect(failures.length).toBe(1)

    const { data: gigs } = await ownerA
      .from('gigs')
      .select('id, opportunity_id')
      .in('opportunity_id', [deal1.opp.id, deal2.opp.id])
      .neq('lifecycle', 'cancelled')
    expect(gigs?.length).toBe(1)
  })

  it('cross-scope: portal and other agency cannot read CRM private tables', async () => {
    const deal = await buildDeal(ownerA, seed.ids.agencyA, seed.ids.artistA1, {
      startsAt: '2027-07-01T19:00:00+02:00',
      endsAt: '2027-07-01T21:00:00+02:00',
      orgName: 'Private CRM Promoter',
    })

    const mgrOpp = await managerA1.from('opportunities').select('id').eq('id', deal.opp.id)
    expect(mgrOpp.data).toEqual([])

    const mgrPrivate = await managerA1
      .from('opportunity_private')
      .select('*')
      .eq('opportunity_id', deal.opp.id)
    expect(mgrPrivate.data).toEqual([])

    const mgrOffers = await managerA1.from('offers').select('*').eq('id', deal.offer.id)
    expect(mgrOffers.data).toEqual([])

    const other = await ownerB.from('opportunities').select('id').eq('id', deal.opp.id)
    expect(other.data).toEqual([])

    const otherOrgs = await ownerB.from('organizations').select('id').eq('id', deal.org.id)
    expect(otherOrgs.data).toEqual([])
  })
})
