import { type FormEvent, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { supabase } from '../lib/supabase'
import type { Database } from '../types/database'

type Artist = Database['public']['Tables']['artists']['Row']

type InviteResult = {
  invitation_id: string
  raw_token: string
  expires_at: string
}

export function AgencyArtistsPage() {
  const { agencyId = '' } = useParams()
  const [artists, setArtists] = useState<Artist[]>([])
  const [stageName, setStageName] = useState('')
  const [homeCity, setHomeCity] = useState('Stockholm')
  const [inviteArtistId, setInviteArtistId] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'management' | 'member'>('management')
  const [lastInvite, setLastInvite] = useState<InviteResult | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const links = [
    { to: `/agency/${agencyId}/today`, label: 'Idag' },
    { to: `/agency/${agencyId}/artists`, label: 'Artister' },
    { to: `/agency/${agencyId}/gigs`, label: 'Spelningar' },
  ]

  async function reload() {
    const { data, error: err } = await supabase
      .from('artists')
      .select('*')
      .eq('agency_id', agencyId)
      .order('stage_name')
    if (err) {
      setError('Kunde inte hämta artister.')
      return
    }
    setArtists(data ?? [])
    if (!inviteArtistId && data?.[0]) setInviteArtistId(data[0].id)
  }

  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agencyId])

  async function onCreateArtist(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    const { data, error: err } = await supabase.rpc('create_artist', {
      p_agency_id: agencyId,
      p_stage_name: stageName.trim(),
      p_home_city: homeCity.trim() || undefined,
    })
    if (err) {
      setError('Kunde inte skapa artist (kräver ägarroll).')
      return
    }
    setMessage(`Artist skapad: ${data.stage_name}`)
    setStageName('')
    await reload()
    setInviteArtistId(data.id)
  }

  async function onInvite(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    setLastInvite(null)
    const { data, error: err } = await supabase.rpc('create_invitation', {
      p_agency_id: agencyId,
      p_scope: 'artist',
      p_role: inviteRole,
      p_recipient_email: inviteEmail.trim(),
      p_artist_id: inviteArtistId,
      p_capabilities: inviteRole === 'management' ? { finance_read: false } : {},
    })
    if (err || !data?.[0]) {
      setError('Kunde inte skapa inbjudan.')
      return
    }
    setLastInvite(data[0] as InviteResult)
    setMessage('Inbjudan skapad. Visa token för mottagaren (ingen e-post skickas).')
  }

  return (
    <Shell title="Artister" subtitle="Skapa artist och bjud in management/medlem" links={links}>
      <form className="panel stack" onSubmit={onCreateArtist}>
        <h2>Ny artist</h2>
        <label>
          Artistnamn
          <input required value={stageName} onChange={(e) => setStageName(e.target.value)} />
        </label>
        <label>
          Hemstad
          <input value={homeCity} onChange={(e) => setHomeCity(e.target.value)} />
        </label>
        <button className="btn" type="submit">
          Skapa artist
        </button>
      </form>

      <div className="panel">
        <h2>Roster</h2>
        {artists.length === 0 ? <p className="muted">Inga artister ännu.</p> : null}
        {artists.map((a) => (
          <div className="compact-card" key={a.id}>
            <strong>{a.stage_name}</strong>
            <div className="muted">{a.home_city ?? '—'} · {a.status}</div>
          </div>
        ))}
      </div>

      <form className="panel stack" onSubmit={onInvite}>
        <h2>Bjud in till artist</h2>
        <label>
          Välj artist
          <select
            required
            value={inviteArtistId}
            onChange={(e) => setInviteArtistId(e.target.value)}
          >
            <option value="" disabled>
              Välj artist
            </option>
            {artists.map((a) => (
              <option key={a.id} value={a.id}>
                {a.stage_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Mottagarens e-post
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="manager@example.test"
          />
        </label>
        <label>
          Roll
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as 'management' | 'member')}
          >
            <option value="management">Management</option>
            <option value="member">Bandmedlem</option>
          </select>
        </label>
        <button className="btn" type="submit">
          Skapa inbjudan
        </button>
        {lastInvite ? (
          <div className="stack">
            <p className="muted">
              Engångstoken (kopiera). Gäller till{' '}
              {new Date(lastInvite.expires_at).toLocaleString('sv-SE', {
                timeZone: 'Europe/Stockholm',
              })}
            </p>
            <div className="token-box">{lastInvite.raw_token}</div>
            <p className="muted">
              Mottagaren loggar in med samma e-post och öppnar /invite/accept
            </p>
          </div>
        ) : null}
      </form>

      {message ? <p className="success">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </Shell>
  )
}
