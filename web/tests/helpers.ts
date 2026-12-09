import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type Seed = {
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

export function env() {
  const path = join(process.cwd(), '.env.local')
  const map: Record<string, string> = {}
  try {
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([^#=]+)=(.*)$/)
      if (m) map[m[1].trim()] = m[2].trim()
    }
  } catch {
    /* process env */
  }
  return {
    url: process.env.VITE_SUPABASE_URL || map.VITE_SUPABASE_URL || 'http://127.0.0.1:54331',
    anon: process.env.VITE_SUPABASE_ANON_KEY || map.VITE_SUPABASE_ANON_KEY || '',
    service: process.env.SUPABASE_SERVICE_ROLE_KEY || map.SUPABASE_SERVICE_ROLE_KEY || '',
  }
}

export function loadSeed(): Seed {
  return JSON.parse(readFileSync(join(process.cwd(), 'fixtures', 'seed-ids.json'), 'utf8')) as Seed
}

export function account(seed: Seed, key: string) {
  const a = seed.accounts.find((x) => x.key === key)
  if (!a) throw new Error(`missing account ${key}`)
  return a
}

export async function clientAs(email: string, password: string): Promise<SupabaseClient> {
  const { url, anon } = env()
  const client = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw error
  return client
}

export function adminClient() {
  const { url, service } = env()
  return createClient(url, service, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

/** Unique Europe/Stockholm evening window so re-runs do not collide with leftover gigs. */
export function uniqueWindow(opts?: { durationHours?: number; offsetDays?: number }) {
  const durationHours = opts?.durationHours ?? 2.5
  const base = Date.UTC(2030, 0, 5, 18, 0, 0) // 19:00 Stockholm (UTC+1 winter)
  const dayMs = 24 * 60 * 60 * 1000
  const bump = (opts?.offsetDays ?? 0) * dayMs + Math.floor(Math.random() * 400) * dayMs
  const start = new Date(base + bump)
  const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000)
  return { startsAt: start.toISOString(), endsAt: end.toISOString() }
}
