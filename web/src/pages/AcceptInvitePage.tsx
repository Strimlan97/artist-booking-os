import { type FormEvent, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

export function AcceptInvitePage() {
  const [params] = useSearchParams()
  const { refreshWorkspaces, user } = useAuth()
  const navigate = useNavigate()
  const [token, setToken] = useState(params.get('token') ?? '')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setOk(null)
    const { data, error: rpcError } = await supabase.rpc('accept_invitation', {
      p_token: token.trim(),
    })
    setBusy(false)
    if (rpcError) {
      setError('Inbjudan kunde inte accepteras (fel mottagare, utgången eller återanvänd).')
      return
    }
    await refreshWorkspaces()
    const payload = data as { role?: string; artist_id?: string; agency_id?: string }
    setOk('Inbjudan accepterad.')
    if (payload.role === 'management' && payload.artist_id) {
      navigate(`/portal/${payload.artist_id}/management`)
    } else if (payload.role === 'member' && payload.artist_id) {
      navigate(`/portal/${payload.artist_id}/member`)
    } else if (payload.agency_id) {
      navigate(`/agency/${payload.agency_id}/today`)
    }
  }

  return (
    <Shell title="Acceptera inbjudan" subtitle={`Inloggad som ${user?.email ?? ''}`}>
      <form className="panel stack" onSubmit={onSubmit}>
        <p className="muted">
          Token är bunden till din e-post och artist/byrå. E-postleverans är avstängd i demot.
        </p>
        <label>
          Inbjudningstoken
          <textarea rows={3} required value={token} onChange={(e) => setToken(e.target.value)} />
        </label>
        {error ? <p className="error">{error}</p> : null}
        {ok ? <p className="success">{ok}</p> : null}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Sparar…' : 'Acceptera'}
        </button>
      </form>
    </Shell>
  )
}
