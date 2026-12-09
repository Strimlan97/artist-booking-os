import { Link } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { useAuth } from '../lib/auth'

export function HomePage() {
  const { workspaces, refreshWorkspaces } = useAuth()

  return (
    <Shell title="Arbetsytor" subtitle="Välj byrå eller artistportal">
      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>Mina byråer</h2>
          <button type="button" className="btn btn-ghost" onClick={() => void refreshWorkspaces()}>
            Uppdatera
          </button>
        </div>
        {(workspaces?.agencies.length ?? 0) === 0 ? (
          <p className="muted">Ingen byråkoppling ännu.</p>
        ) : (
          <div className="stack">
            {workspaces!.agencies.map((a) => (
              <div className="compact-row" key={a.agency_id}>
                <div>
                  <strong>{a.agency_name}</strong>
                  <div className="muted">Roll: {a.role === 'owner' ? 'Ägare' : 'Booker'}</div>
                </div>
                <Link className="btn" to={`/agency/${a.agency_id}/today`}>
                  Öppna
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <h2>Artistportaler</h2>
        {(workspaces?.artists.length ?? 0) === 0 ? (
          <p className="muted">Inga artistmedlemskap ännu. Acceptera en inbjudan först.</p>
        ) : (
          <div className="stack">
            {workspaces!.artists.map((a) => {
              const path =
                a.role === 'management'
                  ? `/portal/${a.artist_id}/management`
                  : `/portal/${a.artist_id}/member`
              return (
                <div className="compact-row" key={`${a.artist_id}-${a.role}`}>
                  <div>
                    <strong>{a.stage_name}</strong>
                    <div className="muted">
                      {a.role === 'management' ? 'Management' : 'Bandmedlem'}
                    </div>
                  </div>
                  <Link className="btn" to={path}>
                    Öppna portal
                  </Link>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="panel">
        <h2>Inbjudan</h2>
        <p className="muted">Har du fått en token från byrån?</p>
        <Link className="btn btn-ghost" to="/invite/accept">
          Acceptera inbjudan
        </Link>
      </div>
    </Shell>
  )
}
