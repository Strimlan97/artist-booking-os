import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { supabase } from '../lib/supabase'
import type { Database } from '../types/database'

type Artist = Database['public']['Tables']['artists']['Row']
type Gig = Database['public']['Tables']['gigs']['Row']

export function AgencyTodayPage() {
  const { agencyId = '' } = useParams()
  const [agencyName, setAgencyName] = useState('')
  const [artists, setArtists] = useState<Artist[]>([])
  const [gigs, setGigs] = useState<Gig[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [{ data: agency, error: aErr }, { data: artistRows, error: artErr }, { data: gigRows, error: gErr }] =
        await Promise.all([
          supabase.from('agencies').select('*').eq('id', agencyId).maybeSingle(),
          supabase.from('artists').select('*').eq('agency_id', agencyId).order('stage_name'),
          supabase.from('gigs').select('*').eq('agency_id', agencyId).order('starts_at'),
        ])
      if (cancelled) return
      if (aErr || artErr || gErr || !agency) {
        setError('Kunde inte läsa byrådata (saknar behörighet eller hittades inte).')
        return
      }
      setAgencyName(agency.name)
      setArtists(artistRows ?? [])
      setGigs(gigRows ?? [])
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [agencyId])

  const links = [
    { to: `/agency/${agencyId}/today`, label: 'Idag' },
    { to: `/agency/${agencyId}/artists`, label: 'Artister' },
    { to: `/agency/${agencyId}/gigs`, label: 'Spelningar' },
  ]

  return (
    <Shell title={agencyName || 'Byrå'} subtitle="Byråworkspace" links={links}>
      {error ? <p className="error">{error}</p> : null}
      <div className="panel">
        <h2>Beslutskö (demo)</h2>
        <p className="muted">
          M01 visar behörighet och publicering. CRM, outreach och turnéoptimering kommer senare.
        </p>
        <div className="row">
          <span className="badge badge-ok">{artists.length} artister</span>
          <span className="badge">{gigs.length} spelningar</span>
        </div>
      </div>
      <div className="panel">
        <h2>Senaste artister</h2>
        {artists.slice(0, 5).map((a) => (
          <div className="compact-row" key={a.id}>
            <div>
              <strong>{a.stage_name}</strong>
              <div className="muted">{a.home_city ?? '—'}</div>
            </div>
            <Link className="btn btn-ghost" to={`/agency/${agencyId}/artists`}>
              Hantera
            </Link>
          </div>
        ))}
      </div>
    </Shell>
  )
}
