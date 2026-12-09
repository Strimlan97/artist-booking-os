import { type FormEvent, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'

export function LoginPage() {
  const { session, loading, signIn, signUp } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState(params.get('email') ?? '')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!loading && session) {
    const next = params.get('next') || '/'
    return <Navigate to={next} replace />
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const result =
      mode === 'signin'
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password, displayName.trim() || email.split('@')[0])
    setBusy(false)
    if (result.error) {
      setError(result.error)
      return
    }
    navigate(params.get('next') || '/', { replace: true })
  }

  return (
    <div className="login-layout">
      <form className="login-card stack" onSubmit={onSubmit}>
        <div>
          <h1>Artist Booking OS</h1>
          <p className="muted">Svensk booking-demo · lokal testinloggning</p>
        </div>
        <label>
          E-post
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {mode === 'signup' ? (
          <label>
            Visningsnamn
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </label>
        ) : null}
        <label>
          Lösenord
          <input
            type="password"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Väntar…' : mode === 'signin' ? 'Logga in' : 'Skapa konto'}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setMode((m) => (m === 'signin' ? 'signup' : 'signin'))}
        >
          {mode === 'signin' ? 'Skapa testkonto' : 'Har redan konto'}
        </button>
        <p className="muted" style={{ fontSize: '0.8rem' }}>
          E-postutskick är avstängt. Inbjudningar accepteras med token i appen.
        </p>
      </form>
    </div>
  )
}
