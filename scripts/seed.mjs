/**
 * Seeds synthetic auth users, memberships, sample gig + private document.
 * Invitation email delivery stays disabled; passwords are local-test only.
 */
import { createClient } from '@supabase/supabase-js'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const envPath = join(root, 'web', '.env.local')

function loadEnv() {
  const fromFile = {}
  try {
    for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([^#=]+)=(.*)$/)
      if (m) fromFile[m[1].trim()] = m[2].trim()
    }
  } catch {
    /* optional */
  }
  return {
    url: process.env.SUPABASE_URL || fromFile.VITE_SUPABASE_URL || 'http://127.0.0.1:54331',
    anon: process.env.SUPABASE_ANON_KEY || fromFile.VITE_SUPABASE_ANON_KEY,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY || fromFile.SUPABASE_SERVICE_ROLE_KEY,
  }
}

const IDS = {
  agencyA: '11111111-1111-1111-1111-111111111101',
  agencyB: '22222222-2222-2222-2222-222222222201',
  artistA1: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
  artistA2: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2',
  artistB1: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
}

const USERS = [
  { email: 'owner@northline.example', password: 'TestOwner123!', name: 'Owner Northline', key: 'ownerA' },
  { email: 'manager@northline.example', password: 'TestManager123!', name: 'Manager Aurora', key: 'managerA1' },
  { email: 'member@northline.example', password: 'TestMember123!', name: 'Member Aurora', key: 'memberA1' },
  { email: 'owner@southline.example', password: 'TestOwnerB123!', name: 'Owner Southline', key: 'ownerB' },
  { email: 'manager-birch@northline.example', password: 'TestManager2123!', name: 'Manager Birch', key: 'managerA2' },
]

async function ensureUser(admin, u) {
  const list = await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
  const existing = list.data?.users?.find((x) => x.email?.toLowerCase() === u.email.toLowerCase())
  if (existing) {
    await admin.auth.admin.updateUserById(existing.id, {
      password: u.password,
      email_confirm: true,
      user_metadata: { display_name: u.name, locale: 'sv-SE' },
    })
    return existing.id
  }
  const { data, error } = await admin.auth.admin.createUser({
    email: u.email,
    password: u.password,
    email_confirm: true,
    user_metadata: { display_name: u.name, locale: 'sv-SE' },
  })
  if (error) throw error
  return data.user.id
}

async function main() {
  const env = loadEnv()
  if (!env.service) {
    console.error('Missing SUPABASE_SERVICE_ROLE_KEY (run supabase start and write web/.env.local)')
    process.exit(1)
  }

  const admin = createClient(env.url, env.service, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const ids = {}
  for (const u of USERS) {
    ids[u.key] = await ensureUser(admin, u)
    console.log('user', u.email, ids[u.key])
  }

  // memberships
  const memberships = [
    { agency_id: IDS.agencyA, user_id: ids.ownerA, role: 'owner' },
    { agency_id: IDS.agencyB, user_id: ids.ownerB, role: 'owner' },
  ]
  for (const row of memberships) {
    const { error } = await admin.from('agency_memberships').upsert(row, {
      onConflict: 'agency_id,user_id',
    })
    if (error) throw error
  }

  const artistMemberships = [
    {
      agency_id: IDS.agencyA,
      artist_id: IDS.artistA1,
      user_id: ids.managerA1,
      role: 'management',
      capabilities: { finance_read: false },
      status: 'active',
    },
    {
      agency_id: IDS.agencyA,
      artist_id: IDS.artistA1,
      user_id: ids.memberA1,
      role: 'member',
      capabilities: {},
      status: 'active',
    },
    {
      agency_id: IDS.agencyA,
      artist_id: IDS.artistA2,
      user_id: ids.managerA2,
      role: 'management',
      capabilities: {},
      status: 'active',
    },
  ]
  for (const row of artistMemberships) {
    const { error } = await admin.from('artist_memberships').upsert(row, {
      onConflict: 'agency_id,artist_id,user_id,role',
    })
    if (error) throw error
  }

  // Sample gig for A1 with internal + commercial
  const { data: existingGigs } = await admin
    .from('gigs')
    .select('id')
    .eq('artist_id', IDS.artistA1)
    .limit(1)

  let gigId = existingGigs?.[0]?.id
  if (!gigId) {
    const { data: gig, error: gigErr } = await admin
      .from('gigs')
      .insert({
        agency_id: IDS.agencyA,
        artist_id: IDS.artistA1,
        title: 'Malmö Hall Demo',
        venue_name: 'Malmo Hall Demo',
        venue_address: 'Demo gatan 1',
        city: 'Malmö',
        starts_at: '2027-02-13T19:00:00+01:00',
        ends_at: '2027-02-13T21:30:00+01:00',
        timezone: 'Europe/Stockholm',
        lifecycle: 'confirmed',
        created_by: ids.ownerA,
      })
      .select('*')
      .single()
    if (gigErr) throw gigErr
    gigId = gig.id

    await admin.from('gig_internal').insert({
      gig_id: gigId,
      agency_id: IDS.agencyA,
      internal_notes: 'INTERNT: förhandla ej under 35k. Kontakt via booker endast.',
      production_risks: 'Sen lastning',
    })
    await admin.from('gig_commercial').insert({
      gig_id: gigId,
      agency_id: IDS.agencyA,
      fee_minor: 4000000,
      currency: 'SEK',
      commission_bps: 1500,
      settlement_notes: 'Agency margin internal only',
    })

    await admin.from('portal_gig_publications').insert({
      agency_id: IDS.agencyA,
      artist_id: IDS.artistA1,
      gig_id: gigId,
      audience: 'both',
      state: 'published',
      revision: 1,
      published_by: ids.ownerA,
      published_at: new Date().toISOString(),
      snapshot: {
        title: 'Malmö Hall Demo',
        venue_name: 'Malmo Hall Demo',
        venue_address: 'Demo gatan 1',
        city: 'Malmö',
        starts_at: '2027-02-13T19:00:00+01:00',
        ends_at: '2027-02-13T21:30:00+01:00',
        timezone: 'Europe/Stockholm',
        lifecycle: 'confirmed',
        load_in: '15:00',
        soundcheck: '17:00',
        set_time: '20:00–21:30',
        contacts: [{ role: 'Produktion', name: 'Demo Kontakt', phone: '+46 70 000 00 00' }],
      },
    })
  }

  // Private internal document + published portal document
  const internalKey = `${IDS.agencyA}/${IDS.artistA1}/internal-fee-notes.txt`
  const portalKey = `${IDS.agencyA}/${IDS.artistA1}/gig-sheet-demo.txt`
  const internalBody = Buffer.from('INTERNAL FEE FLOOR 35000 SEK — never share with portal', 'utf8')
  const portalBody = Buffer.from('Publicerad spelkort: Malmö Hall Demo — logistik endast', 'utf8')

  await admin.storage.from('agency-private').upload(internalKey, internalBody, {
    contentType: 'text/plain',
    upsert: true,
  })
  await admin.storage.from('agency-private').upload(portalKey, portalBody, {
    contentType: 'text/plain',
    upsert: true,
  })

  const { data: docs } = await admin.from('documents').select('id, object_key')
  const byKey = Object.fromEntries((docs || []).map((d) => [d.object_key, d.id]))

  if (!byKey[internalKey]) {
    const { data: d, error } = await admin
      .from('documents')
      .insert({
        agency_id: IDS.agencyA,
        artist_id: IDS.artistA1,
        gig_id: gigId,
        object_key: internalKey,
        classification: 'internal',
        document_type: 'internal_note',
        mime_type: 'text/plain',
        byte_size: internalBody.length,
        checksum: createHash('sha256').update(internalBody).digest('hex'),
        scan_state: 'clean',
        created_by: ids.ownerA,
      })
      .select('id')
      .single()
    if (error) throw error
    byKey[internalKey] = d.id
  }

  if (!byKey[portalKey]) {
    const { data: d, error } = await admin
      .from('documents')
      .insert({
        agency_id: IDS.agencyA,
        artist_id: IDS.artistA1,
        gig_id: gigId,
        object_key: portalKey,
        classification: 'portal',
        document_type: 'gig_sheet',
        mime_type: 'text/plain',
        byte_size: portalBody.length,
        checksum: createHash('sha256').update(portalBody).digest('hex'),
        scan_state: 'clean',
        created_by: ids.ownerA,
      })
      .select('id')
      .single()
    if (error) throw error
    byKey[portalKey] = d.id
    await admin.from('document_publications').insert({
      document_id: d.id,
      agency_id: IDS.agencyA,
      artist_id: IDS.artistA1,
      audience: 'both',
      status: 'published',
      revision: 1,
    })
  }

  const out = {
    ids: { ...IDS, users: ids, gigId },
    accounts: USERS.map(({ email, password, key }) => ({ key, email, password })),
  }
  mkdirSync(join(root, 'web', 'fixtures'), { recursive: true })
  writeFileSync(join(root, 'web', 'fixtures', 'seed-ids.json'), JSON.stringify(out, null, 2))
  console.log('Seed complete', out.ids)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
