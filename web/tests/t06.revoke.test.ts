/**
 * T06 SEC-01/08: revoke manager membership; subsequent portal/API/file reads denied
 * for the same signed-in session JWT.
 */
import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { account, adminClient, clientAs, env, loadSeed, type Seed } from './helpers'
import type { SupabaseClient } from '@supabase/supabase-js'

describe('T06 membership revoke', () => {
  let seed: Seed
  let ownerA: SupabaseClient
  let revokedManager: SupabaseClient
  let membershipId: string
  let email: string
  let password: string

  beforeAll(async () => {
    const { anon, service } = env()
    if (!anon || !service) throw new Error('Missing keys')
    seed = loadSeed()
    ownerA = await clientAs(account(seed, 'ownerA').email, account(seed, 'ownerA').password)

    email = `revoke-mgr-${Date.now()}@northline.example`
    password = 'RevokeManager123!'
    const admin = adminClient()
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: 'Revoke Target' },
    })
    if (created.error) throw created.error
    const userId = created.data.user.id

    const { data: mem, error } = await admin
      .from('artist_memberships')
      .insert({
        agency_id: seed.ids.agencyA,
        artist_id: seed.ids.artistA1,
        user_id: userId,
        role: 'management',
        capabilities: {},
        status: 'active',
      })
      .select('id')
      .single()
    if (error) throw error
    membershipId = mem.id

    revokedManager = await clientAs(email, password)

    // Prove access before revoke on every existing portal read surface
    const beforeArtist = await revokedManager
      .from('artists')
      .select('id')
      .eq('id', seed.ids.artistA1)
    expect(beforeArtist.data?.length).toBe(1)

    const beforePubs = await revokedManager
      .from('portal_gig_publications')
      .select('id')
      .eq('artist_id', seed.ids.artistA1)
    expect((beforePubs.data?.length ?? 0) > 0).toBe(true)

    const beforeDocs = await revokedManager
      .from('documents')
      .select('id')
      .eq('artist_id', seed.ids.artistA1)
    expect((beforeDocs.data?.length ?? 0) > 0).toBe(true)

    const portalKey = `${seed.ids.agencyA}/${seed.ids.artistA1}/gig-sheet-demo.txt`
    const beforeFile = await revokedManager.storage.from('agency-private').download(portalKey)
    expect(beforeFile.error).toBeNull()

    const beforeWs = await revokedManager.rpc('my_workspaces')
    const artists = (beforeWs.data as { artists: Array<{ artist_id: string }> }).artists
    expect(artists.some((a) => a.artist_id === seed.ids.artistA1)).toBe(true)
  })

  it('owner revokes membership while manager session remains signed in', async () => {
    const { data, error } = await ownerA.rpc('revoke_artist_membership', {
      p_membership_id: membershipId,
      p_reason: 'T06 automated revoke',
    })
    expect(error).toBeNull()
    expect(data.status).toBe('revoked')
  })

  it('revoked manager loses artist row access on subsequent request', async () => {
    const { data } = await revokedManager
      .from('artists')
      .select('id, stage_name')
      .eq('id', seed.ids.artistA1)
    expect(data).toEqual([])
  })

  it('revoked manager loses portal publications', async () => {
    const { data } = await revokedManager
      .from('portal_gig_publications')
      .select('id')
      .eq('artist_id', seed.ids.artistA1)
    expect(data).toEqual([])
  })

  it('revoked manager loses document metadata', async () => {
    const { data } = await revokedManager
      .from('documents')
      .select('id, object_key')
      .eq('artist_id', seed.ids.artistA1)
    expect(data).toEqual([])
  })

  it('revoked manager loses document_publications', async () => {
    const { data } = await revokedManager
      .from('document_publications')
      .select('id')
      .eq('artist_id', seed.ids.artistA1)
    expect(data).toEqual([])
  })

  it('revoked manager cannot download private/portal files', async () => {
    const portalKey = `${seed.ids.agencyA}/${seed.ids.artistA1}/gig-sheet-demo.txt`
    const internalKey = `${seed.ids.agencyA}/${seed.ids.artistA1}/internal-fee-notes.txt`
    const portal = await revokedManager.storage.from('agency-private').download(portalKey)
    const internal = await revokedManager.storage.from('agency-private').download(internalKey)
    expect(portal.data).toBeNull()
    expect(internal.data).toBeNull()
  })

  it('my_workspaces no longer lists the revoked artist', async () => {
    const { data } = await revokedManager.rpc('my_workspaces')
    const artists = (data as { artists: Array<{ artist_id: string }> }).artists
    expect(artists.some((a) => a.artist_id === seed.ids.artistA1)).toBe(false)
  })

  it('revoked manager cannot call publish or confirm RPCs for the artist', async () => {
    const pub = await revokedManager.rpc('publish_gig_sheet', {
      p_gig_id: seed.ids.gigId,
      p_audience: 'both',
      p_expected_version: 1,
    })
    expect(pub.error).toBeTruthy()

    const confirm = await revokedManager.rpc('confirm_gig', {
      p_opportunity_id: randomUUID(),
      p_offer_id: randomUUID(),
      p_hold_id: randomUUID(),
      p_expected_offer_revision: 1,
      p_idempotency_key: `revoke-${Date.now()}`,
    })
    expect(confirm.error).toBeTruthy()
  })

  it('non-owner cannot revoke memberships', async () => {
    const managerA1 = await clientAs(
      account(seed, 'managerA1').email,
      account(seed, 'managerA1').password,
    )
    // Re-create a membership to attempt unauthorized revoke
    const admin = adminClient()
    const email2 = `norevoke-${Date.now()}@northline.example`
    const created = await admin.auth.admin.createUser({
      email: email2,
      password: 'NoRevoke123!',
      email_confirm: true,
    })
    if (created.error) throw created.error
    const { data: mem } = await admin
      .from('artist_memberships')
      .insert({
        agency_id: seed.ids.agencyA,
        artist_id: seed.ids.artistA2,
        user_id: created.data.user.id,
        role: 'member',
        status: 'active',
      })
      .select('id')
      .single()

    const { error } = await managerA1.rpc('revoke_artist_membership', {
      p_membership_id: mem!.id,
      p_reason: 'should fail',
    })
    expect(error).toBeTruthy()
  })
})
