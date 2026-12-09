/**
 * G1 authorization tests using real user JWTs against local Supabase.
 * Covers T01–T05, T07–T08 portions for M01.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

type Seed = {
  ids: {
    agencyA: string
    agencyB: string
    artistA1: string
    artistA2: string
    artistB1: string
    users: Record<string, string>
    gigId: string
  }
  accounts: Array<{ key: string; email: string; password: string }>
}

function env() {
  const path = join(process.cwd(), '.env.local')
  const map: Record<string, string> = {}
  try {
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([^#=]+)=(.*)$/)
      if (m) map[m[1].trim()] = m[2].trim()
    }
  } catch {
    /* use process env */
  }
  return {
    url: process.env.VITE_SUPABASE_URL || map.VITE_SUPABASE_URL || 'http://127.0.0.1:54331',
    anon: process.env.VITE_SUPABASE_ANON_KEY || map.VITE_SUPABASE_ANON_KEY || '',
    service: process.env.SUPABASE_SERVICE_ROLE_KEY || map.SUPABASE_SERVICE_ROLE_KEY || '',
  }
}

async function clientAs(email: string, password: string): Promise<SupabaseClient> {
  const { url, anon } = env()
  const client = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw error
  return client
}

function account(seed: Seed, key: string) {
  const a = seed.accounts.find((x) => x.key === key)
  if (!a) throw new Error(`missing account ${key}`)
  return a
}

describe('M01 RLS authorization', () => {
  let seed: Seed
  let ownerA: SupabaseClient
  let ownerB: SupabaseClient
  let managerA1: SupabaseClient
  let memberA1: SupabaseClient
  let managerA2: SupabaseClient

  beforeAll(async () => {
    const { url, anon, service } = env()
    if (!anon || !service) {
      throw new Error('Missing anon/service keys — start supabase and write web/.env.local')
    }
    seed = JSON.parse(
      readFileSync(join(process.cwd(), 'fixtures', 'seed-ids.json'), 'utf8'),
    ) as Seed

    // sanity: service can see both agencies
    const admin = createClient(url, service, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: agencies } = await admin.from('agencies').select('id')
    expect(agencies?.length).toBeGreaterThanOrEqual(2)

    ownerA = await clientAs(account(seed, 'ownerA').email, account(seed, 'ownerA').password)
    ownerB = await clientAs(account(seed, 'ownerB').email, account(seed, 'ownerB').password)
    managerA1 = await clientAs(
      account(seed, 'managerA1').email,
      account(seed, 'managerA1').password,
    )
    memberA1 = await clientAs(account(seed, 'memberA1').email, account(seed, 'memberA1').password)
    managerA2 = await clientAs(
      account(seed, 'managerA2').email,
      account(seed, 'managerA2').password,
    )
  })

  it('T01 owner A cannot read agency B rows', async () => {
    const { data, error } = await ownerA
      .from('agencies')
      .select('id, name')
      .eq('id', seed.ids.agencyB)
    expect(error).toBeNull()
    expect(data).toEqual([])

    const { count } = await ownerA
      .from('artists')
      .select('*', { count: 'exact', head: true })
      .eq('agency_id', seed.ids.agencyB)
    expect(count ?? 0).toBe(0)
  })

  it('T02 manager A1 cannot read artist A2 resources', async () => {
    const { data: artists } = await managerA1
      .from('artists')
      .select('id, stage_name')
      .eq('id', seed.ids.artistA2)
    expect(artists).toEqual([])

    const { data: pubs } = await managerA1
      .from('portal_gig_publications')
      .select('id')
      .eq('artist_id', seed.ids.artistA2)
    expect(pubs).toEqual([])

    const { data: docs } = await managerA1
      .from('documents')
      .select('id')
      .eq('artist_id', seed.ids.artistA2)
    expect(docs).toEqual([])
  })

  it('T03 member cannot read fees, internal notes or private fields', async () => {
    const { data: internal } = await memberA1.from('gig_internal').select('*')
    expect(internal).toEqual([])

    const { data: commercial } = await memberA1.from('gig_commercial').select('*')
    expect(commercial).toEqual([])

    const { data: gigs } = await memberA1.from('gigs').select('*')
    expect(gigs).toEqual([])

    const { data: pubs } = await memberA1
      .from('portal_gig_publications')
      .select('snapshot, state')
      .eq('artist_id', seed.ids.artistA1)
    expect((pubs ?? []).length).toBeGreaterThan(0)
    const snap = JSON.stringify(pubs?.[0]?.snapshot ?? {})
    expect(snap.toLowerCase()).not.toContain('fee')
    expect(snap.toLowerCase()).not.toContain('intern')
    expect(snap).not.toContain('4000000')
  })

  it('T04 forged agency_id / role updates are denied', async () => {
    const { data: inserted, error: insertErr } = await managerA1
      .from('artists')
      .insert({
        agency_id: seed.ids.agencyA,
        stage_name: 'Forged Artist',
      })
      .select()
    expect(inserted ?? []).toEqual([])
    expect(insertErr).toBeTruthy()

    const { data: membershipUpdate } = await managerA1
      .from('artist_memberships')
      .update({ capabilities: { finance_read: true } })
      .eq('artist_id', seed.ids.artistA1)
      .eq('user_id', seed.ids.users.managerA1)
      .select()
    // RLS yields zero rows (no error) when UPDATE is unauthorized
    expect(membershipUpdate ?? []).toEqual([])

    const { data: still } = await managerA1
      .from('artist_memberships')
      .select('capabilities')
      .eq('artist_id', seed.ids.artistA1)
      .eq('user_id', seed.ids.users.managerA1)
      .single()
    expect(still?.capabilities?.finance_read).not.toBe(true)

    const { data: crossAgency, error: crossErr } = await ownerA
      .from('agency_memberships')
      .insert({
        agency_id: seed.ids.agencyB,
        user_id: seed.ids.users.ownerA,
        role: 'owner',
      })
      .select()
    expect(crossAgency ?? []).toEqual([])
    expect(crossErr).toBeTruthy()
  })

  it('T05 unpublished/internal storage objects are denied to portal users', async () => {
    const internalKey = `${seed.ids.agencyA}/${seed.ids.artistA1}/internal-fee-notes.txt`
    const portalKey = `${seed.ids.agencyA}/${seed.ids.artistA1}/gig-sheet-demo.txt`

    const denied = await memberA1.storage.from('agency-private').download(internalKey)
    expect(denied.data).toBeNull()
    expect(denied.error).toBeTruthy()

    const allowed = await memberA1.storage.from('agency-private').download(portalKey)
    expect(allowed.error).toBeNull()
    expect(allowed.data).toBeTruthy()

    const guess = await managerA1.storage
      .from('agency-private')
      .download(`${seed.ids.agencyB}/${seed.ids.artistB1}/secret.txt`)
    expect(guess.data).toBeNull()
  })

  it('T07 wrong recipient / reused invitation cannot grant access', async () => {
    const { data: inviteRows, error } = await ownerA.rpc('create_invitation', {
      p_agency_id: seed.ids.agencyA,
      p_scope: 'artist',
      p_role: 'member',
      p_recipient_email: 'fresh-member@northline.example',
      p_artist_id: seed.ids.artistA1,
    })
    expect(error).toBeNull()
    const token = inviteRows?.[0]?.raw_token as string
    expect(token).toBeTruthy()

    // Wrong recipient (manager) must fail
    const wrong = await managerA1.rpc('accept_invitation', { p_token: token })
    expect(wrong.error).toBeTruthy()

    // Create intended user and accept once
    const { url, service } = env()
    const admin = createClient(url, service, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const email = 'fresh-member@northline.example'
    const password = 'FreshMember123!'
    const existing = await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
    let userId = existing.data.users.find((u) => u.email === email)?.id
    if (!userId) {
      const created = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { display_name: 'Fresh Member' },
      })
      if (created.error) throw created.error
      userId = created.data.user.id
    } else {
      await admin.auth.admin.updateUserById(userId, { password, email_confirm: true })
    }

    const fresh = await clientAs(email, password)
    const first = await fresh.rpc('accept_invitation', { p_token: token })
    expect(first.error).toBeNull()

    const reuse = await fresh.rpc('accept_invitation', { p_token: token })
    expect(reuse.error).toBeTruthy()
  })

  it('T08 management sees published logistics; raw commercial stays agency-only', async () => {
    const { data: pubs } = await managerA1
      .from('portal_gig_publications')
      .select('*')
      .eq('artist_id', seed.ids.artistA1)
      .eq('state', 'published')
    expect((pubs ?? []).length).toBeGreaterThan(0)

    const { data: commercial } = await managerA1.from('gig_commercial').select('*')
    expect(commercial).toEqual([])

    const { data: agencyCommercial } = await ownerA
      .from('gig_commercial')
      .select('fee_minor')
      .eq('gig_id', seed.ids.gigId)
    expect((agencyCommercial ?? [])[0]?.fee_minor).toBe(4000000)

    // Birch manager cannot see Aurora publication
    const { data: leak } = await managerA2
      .from('portal_gig_publications')
      .select('id')
      .eq('artist_id', seed.ids.artistA1)
    expect(leak).toEqual([])
  })

  it('owner B cannot mutate agency A artist', async () => {
    const { data } = await ownerB
      .from('artists')
      .update({ stage_name: 'Hijacked' })
      .eq('id', seed.ids.artistA1)
      .select()
    expect(data ?? []).toEqual([])

    const { data: verify } = await ownerA
      .from('artists')
      .select('stage_name')
      .eq('id', seed.ids.artistA1)
      .single()
    expect(verify?.stage_name).toBe('Band Aurora Demo')
  })

  it('document metadata for internal files is hidden from portal', async () => {
    const { data } = await memberA1
      .from('documents')
      .select('object_key, classification')
      .eq('classification', 'internal')
    expect(data).toEqual([])
  })

  it('expired invitation hash cannot be accepted', async () => {
    const { url, service } = env()
    const admin = createClient(url, service, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const raw = randomBytes(32).toString('hex')
    const hash = createHash('sha256').update(raw).digest('hex')
    const { error } = await admin.from('invitations').insert({
      agency_id: seed.ids.agencyA,
      artist_id: seed.ids.artistA1,
      scope: 'artist',
      role: 'member',
      recipient_email: account(seed, 'memberA1').email,
      token_hash: hash,
      expires_at: new Date(Date.now() - 60_000).toISOString(),
      created_by: seed.ids.users.ownerA,
    })
    expect(error).toBeNull()
    const res = await memberA1.rpc('accept_invitation', { p_token: raw })
    expect(res.error).toBeTruthy()
  })
})
