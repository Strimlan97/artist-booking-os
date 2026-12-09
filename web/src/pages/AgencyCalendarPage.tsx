import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { agencyLinks } from '../lib/agencyNav'
import {
  formatStockholmDate,
  formatStockholmTime,
  stockholmDateKey,
} from '../lib/stockholm'
import { supabase } from '../lib/supabase'

type Artist = { id: string; stage_name: string }

type CalGig = {
  kind: 'gig'
  id: string
  opportunity_id: string | null
  title: string
  venue_name: string | null
  city: string | null
  starts_at: string
  ends_at: string | null
  lifecycle: string
}

type CalHold = {
  kind: 'hold'
  id: string
  opportunity_id: string
  starts_at: string
  ends_at: string
  expires_at: string
  status: string
  priority: string
  occupies_slot: boolean
}

type CalendarPayload = {
  artist_id: string
  timezone: string
  gigs: CalGig[]
  holds: CalHold[]
}

export function AgencyCalendarPage() {
  const { agencyId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const [artists, setArtists] = useState<Artist[]>([])
  const [artistId, setArtistId] = useState(params.get('artist') ?? '')
  const [cal, setCal] = useState<CalendarPayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      const { data } = await supabase
        .from('artists')
        .select('id, stage_name')
        .eq('agency_id', agencyId)
        .order('stage_name')
      setArtists(data ?? [])
      if (!artistId && data?.[0]) setArtistId(data[0].id)
    })()
  }, [agencyId])

  useEffect(() => {
    if (!artistId) return
    setParams({ artist: artistId }, { replace: true })
    void (async () => {
      setError(null)
      const { data, error: err } = await supabase.rpc('artist_calendar', {
        p_artist_id: artistId,
      })
      if (err) {
        setError('Kunde inte läsa kalender.')
        setCal(null)
        return
      }
      setCal(data as CalendarPayload)
    })()
  }, [artistId])

  const rows = useMemo(() => {
    if (!cal) return []
    const items: Array<
      | { type: 'gig'; data: CalGig; sort: string }
      | { type: 'hold'; data: CalHold; sort: string }
    > = [
      ...cal.gigs.map((g) => ({ type: 'gig' as const, data: g, sort: g.starts_at })),
      ...cal.holds.map((h) => ({ type: 'hold' as const, data: h, sort: h.starts_at })),
    ]
    return items.sort((a, b) => a.sort.localeCompare(b.sort))
  }, [cal])

  const occupiedDates = useMemo(() => {
    const set = new Set<string>()
    for (const row of rows) {
      if (row.type === 'gig' && row.data.lifecycle !== 'cancelled') {
        set.add(stockholmDateKey(row.data.starts_at))
      }
      if (row.type === 'hold' && row.data.occupies_slot) {
        set.add(stockholmDateKey(row.data.starts_at))
      }
    }
    return set
  }, [rows])

  return (
    <Shell
      title="Kalender"
      subtitle="Bekräftade spelningar och aktiva hold · Europe/Stockholm"
      links={agencyLinks(agencyId)}
    >
      <div className="panel stack">
        <label>
          Artist
          <select value={artistId} onChange={(e) => setArtistId(e.target.value)}>
            {artists.map((a) => (
              <option key={a.id} value={a.id}>
                {a.stage_name}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">
          Hold visas bredvid gig. Utgången hold frigör datumet. Tider i Europe/Stockholm.
        </p>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="panel">
        <h2>Schema</h2>
        {rows.length === 0 ? <p className="muted">Inga gig eller hold för vald artist.</p> : null}
        {rows.map((row) => {
          if (row.type === 'gig') {
            const g = row.data
            return (
              <div className="compact-row" key={`gig-${g.id}`}>
                <div>
                  <div className="row">
                    <span className="badge badge-ok">Bekräftad spelning</span>
                    <span className="badge">{g.lifecycle}</span>
                  </div>
                  <strong>{g.title}</strong>
                  <div className="muted">
                    {formatStockholmDate(g.starts_at)} · {formatStockholmTime(g.starts_at)}
                    {g.ends_at ? `–${formatStockholmTime(g.ends_at)}` : ''} · {g.city ?? '—'}
                    {g.venue_name ? ` · ${g.venue_name}` : ''}
                  </div>
                </div>
                <Link
                  className="btn btn-ghost"
                  to={
                    g.opportunity_id
                      ? `/agency/${agencyId}/opportunities?opp=${g.opportunity_id}`
                      : `/agency/${agencyId}/gigs`
                  }
                >
                  Öppna
                </Link>
              </div>
            )
          }

          const h = row.data
          const freed = !h.occupies_slot
          const dateKey = stockholmDateKey(h.starts_at)
          return (
            <div className="compact-row" key={`hold-${h.id}`}>
              <div>
                <div className="row">
                  <span className={`badge ${freed ? 'badge-danger' : 'badge-demo'}`}>
                    {freed ? 'Hold utgången · datum fritt' : 'Aktiv hold'}
                  </span>
                  <span className="badge">{h.priority === 'blocking' ? 'Blockerande' : 'Mjuk'}</span>
                  {freed && !occupiedDates.has(dateKey) ? (
                    <span className="badge badge-ok">Ledigt {dateKey}</span>
                  ) : null}
                </div>
                <strong>
                  {formatStockholmDate(h.starts_at)} · {formatStockholmTime(h.starts_at)}–
                  {formatStockholmTime(h.ends_at)}
                </strong>
                <div className="muted">
                  Utgår {formatStockholmDate(h.expires_at)} {formatStockholmTime(h.expires_at)} ·
                  status {h.status}
                </div>
              </div>
              <Link
                className="btn btn-ghost"
                to={`/agency/${agencyId}/opportunities?opp=${h.opportunity_id}`}
              >
                Öppna affär
              </Link>
            </div>
          )
        })}
      </div>
    </Shell>
  )
}
