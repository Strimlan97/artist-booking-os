import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import type { GigSheetSnapshot } from '../types/database'

type PortalKind = 'management' | 'member'

export function PortalPage({ kind }: { kind: PortalKind }) {
  const { artistId = '' } = useParams()
  const { workspaces } = useAuth()
  const [stageName, setStageName] = useState('')
  const [sheets, setSheets] = useState<
    Array<{ id: string; revision: number; snapshot: GigSheetSnapshot }>
  >([])
  const [docs, setDocs] = useState<Array<{ id: string; object_key: string; document_type: string }>>(
    [],
  )
  const [deniedInternal, setDeniedInternal] = useState(false)
  const [deniedCommercial, setDeniedCommercial] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const membership = workspaces?.artists.find((a) => a.artist_id === artistId && a.role === kind)

  useEffect(() => {
    if (!membership) return
    let cancelled = false
    async function load() {
      const artistRes = await supabase
        .from('artists')
        .select('stage_name')
        .eq('id', artistId)
        .maybeSingle()
      const pubRes = await supabase
        .from('portal_gig_publications')
        .select('id, revision, snapshot, state, audience')
        .eq('artist_id', artistId)
        .eq('state', 'published')
      const docRes = await supabase
        .from('documents')
        .select('id, object_key, document_type, classification')
        .eq('artist_id', artistId)

      // Prove private tables are not readable for portal roles
      const internalProbe = await supabase.from('gig_internal').select('gig_id').limit(5)
      const commercialProbe = await supabase.from('gig_commercial').select('gig_id, fee_minor').limit(5)

      if (cancelled) return
      if (artistRes.error || !artistRes.data) {
        setError('Saknar behörighet till artist.')
        return
      }
      setStageName(artistRes.data.stage_name)
      setSheets(
        (pubRes.data ?? []).map((p) => ({
          id: p.id,
          revision: p.revision,
          snapshot: p.snapshot as GigSheetSnapshot,
        })),
      )
      setDocs(
        (docRes.data ?? []).map((d) => ({
          id: d.id,
          object_key: d.object_key,
          document_type: d.document_type,
        })),
      )
      setDeniedInternal((internalProbe.data?.length ?? 0) === 0)
      setDeniedCommercial((commercialProbe.data?.length ?? 0) === 0)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [artistId, membership])

  if (workspaces && !membership) {
    return <Navigate to="/" replace />
  }

  const title = kind === 'management' ? 'Managementportal' : 'Medlemsportal'

  return (
    <Shell title={title} subtitle={stageName || 'Artist'}>
      {error ? <p className="error">{error}</p> : null}

      <div className="panel">
        <h2>{kind === 'management' ? 'Kommande spelningar' : 'Nästa spelning'}</h2>
        {sheets.length === 0 ? (
          <p className="muted">Inget publicerat spelkort ännu.</p>
        ) : (
          sheets.map((s) => (
            <div className="compact-card" key={s.id}>
              <strong>{s.snapshot.title}</strong>
              <dl className="kv" style={{ marginTop: '0.45rem' }}>
                <dt>Plats</dt>
                <dd>
                  {s.snapshot.venue_name}, {s.snapshot.city}
                </dd>
                <dt>Adress</dt>
                <dd>{s.snapshot.venue_address}</dd>
                <dt>Last in</dt>
                <dd>{s.snapshot.load_in}</dd>
                <dt>Soundcheck</dt>
                <dd>{s.snapshot.soundcheck}</dd>
                <dt>Speltid</dt>
                <dd>{s.snapshot.set_time}</dd>
                <dt>Revision</dt>
                <dd>{s.revision}</dd>
              </dl>
            </div>
          ))
        )}
      </div>

      <div className="panel">
        <h2>Delade filer</h2>
        {docs.length === 0 ? <p className="muted">Inga publicerade filer.</p> : null}
        {docs.map((d) => (
          <div className="compact-row" key={d.id}>
            <div>
              <strong>{d.document_type}</strong>
              <div className="muted">{d.object_key.split('/').pop()}</div>
            </div>
            <span className="badge badge-ok">Tillåten</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <h2>Behörighetskontroll</h2>
        <p className="muted">
          Portalen får bara publicerad logistik. Interna bookingnoter och gage stannar i byrån.
        </p>
        <div className="row">
          <span className={`badge ${deniedInternal ? 'badge-ok' : 'badge-danger'}`}>
            Intern not: {deniedInternal ? 'blockerad' : 'LÄCKA'}
          </span>
          <span className={`badge ${deniedCommercial ? 'badge-ok' : 'badge-danger'}`}>
            Gage: {deniedCommercial ? 'blockerad' : 'LÄCKA'}
          </span>
        </div>
      </div>
    </Shell>
  )
}
