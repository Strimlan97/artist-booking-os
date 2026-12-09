import { type FormEvent, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { supabase } from '../lib/supabase'
import type { Database } from '../types/database'

type Artist = Database['public']['Tables']['artists']['Row']
type Gig = Database['public']['Tables']['gigs']['Row']
type GigInternal = Database['public']['Tables']['gig_internal']['Row']
type GigCommercial = Database['public']['Tables']['gig_commercial']['Row']
type Publication = Database['public']['Tables']['portal_gig_publications']['Row']

export function AgencyGigsPage() {
  const { agencyId = '' } = useParams()
  const [artists, setArtists] = useState<Artist[]>([])
  const [gigs, setGigs] = useState<Gig[]>([])
  const [internals, setInternals] = useState<Record<string, GigInternal>>({})
  const [commercials, setCommercials] = useState<Record<string, GigCommercial>>({})
  const [pubs, setPubs] = useState<Publication[]>([])
  const [artistId, setArtistId] = useState('')
  const [title, setTitle] = useState('Malmö Hall Demo')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const links = [
    { to: `/agency/${agencyId}/today`, label: 'Idag' },
    { to: `/agency/${agencyId}/artists`, label: 'Artister' },
    { to: `/agency/${agencyId}/gigs`, label: 'Spelningar' },
  ]

  async function reload() {
    const [artistsRes, gigsRes, intRes, comRes, pubRes] = await Promise.all([
      supabase.from('artists').select('*').eq('agency_id', agencyId).order('stage_name'),
      supabase.from('gigs').select('*').eq('agency_id', agencyId).order('starts_at'),
      supabase.from('gig_internal').select('*').eq('agency_id', agencyId),
      supabase.from('gig_commercial').select('*').eq('agency_id', agencyId),
      supabase.from('portal_gig_publications').select('*').eq('agency_id', agencyId),
    ])
    if (artistsRes.error || gigsRes.error) {
      setError('Kunde inte läsa spelningar.')
      return
    }
    setArtists(artistsRes.data ?? [])
    setGigs(gigsRes.data ?? [])
    setInternals(Object.fromEntries((intRes.data ?? []).map((r) => [r.gig_id, r])))
    setCommercials(Object.fromEntries((comRes.data ?? []).map((r) => [r.gig_id, r])))
    setPubs(pubRes.data ?? [])
    if (!artistId && artistsRes.data?.[0]) setArtistId(artistsRes.data[0].id)
  }

  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agencyId])

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    const { data, error: err } = await supabase.rpc('create_sample_gig', {
      p_agency_id: agencyId,
      p_artist_id: artistId,
      p_title: title,
      p_venue_name: 'Malmo Hall Demo',
      p_venue_address: 'Demo gatan 1',
      p_city: 'Malmö',
      p_starts_at: '2027-02-13T19:00:00+01:00',
      p_internal_notes: 'INTERNT: fee-golv och förhandlingsläge — portal får ej se.',
      p_fee_minor: 4000000,
    })
    if (err) {
      setError('Kunde inte skapa spelning.')
      return
    }
    setMessage(`Spelning skapad: ${data.title}`)
    await reload()
  }

  async function onPublish(gigId: string, version: number) {
    setError(null)
    setMessage(null)
    const { error: err } = await supabase.rpc('publish_gig_sheet', {
      p_gig_id: gigId,
      p_audience: 'both',
      p_expected_version: version,
    })
    if (err) {
      setError('Publicering misslyckades.')
      return
    }
    setMessage('Spelkort publicerat till management och medlem.')
    await reload()
  }

  return (
    <Shell title="Spelningar" subtitle="Interna noter och gage stannar i byrån" links={links}>
      <form className="panel stack" onSubmit={onCreate}>
        <h2>Skapa exempelspelning</h2>
        <label>
          Artist
          <select required value={artistId} onChange={(e) => setArtistId(e.target.value)}>
            {artists.map((a) => (
              <option key={a.id} value={a.id}>
                {a.stage_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Titel
          <input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <button className="btn" type="submit">
          Skapa med intern not och gage
        </button>
      </form>

      <div className="panel">
        <h2>Byråvy</h2>
        {gigs.length === 0 ? <p className="muted">Inga spelningar.</p> : null}
        {gigs.map((g) => {
          const pub = pubs.find((p) => p.gig_id === g.id && p.state === 'published')
          const fee = commercials[g.id]?.fee_minor
          return (
            <div className="compact-card" key={g.id}>
              <div className="compact-row" style={{ border: 'none', padding: 0, background: 'transparent' }}>
                <div>
                  <strong>{g.title}</strong>
                  <div className="muted">
                    {g.city} ·{' '}
                    {new Date(g.starts_at).toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm' })}
                  </div>
                </div>
                {pub ? (
                  <span className="badge badge-ok">Publicerad</span>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void onPublish(g.id, g.version)}
                  >
                    Publicera spelkort
                  </button>
                )}
              </div>
              <dl className="kv" style={{ marginTop: '0.55rem' }}>
                <dt>Intern not</dt>
                <dd>{internals[g.id]?.internal_notes ?? '—'}</dd>
                <dt>Gage</dt>
                <dd>
                  {fee != null
                    ? `${(fee / 100).toLocaleString('sv-SE')} ${commercials[g.id]?.currency ?? 'SEK'}`
                    : '—'}
                </dd>
              </dl>
            </div>
          )
        })}
      </div>

      {message ? <p className="success">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </Shell>
  )
}
