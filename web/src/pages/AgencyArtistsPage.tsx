import { type FormEvent, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { agencyLinks } from '../lib/agencyNav'
import { supabase } from '../lib/supabase'
import type { Database } from '../types/database'

type Artist = Database['public']['Tables']['artists']['Row']
type Membership = Database['public']['Tables']['artist_memberships']['Row']

type InviteResult = {
  invitation_id: string
  raw_token: string
  expires_at: string
}

export function AgencyArtistsPage() {
  const { agencyId = '' } = useParams()
  const [artists, setArtists] = useState<Artist[]>([])
  const [memberships, setMemberships] = useState<Membership[]>([])
  const [stageName, setStageName] = useState('')
  const [homeCity, setHomeCity] = useState('Stockholm')
  const [inviteArtistId, setInviteArtistId] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'management' | 'member'>('management')
  const [lastInvite, setLastInvite] = useState<InviteResult | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function reload() {
    const [artistsRes, memRes] = await Promise.all([
      supabase.from('artists').select('*').eq('agency_id', agencyId).order('stage_name'),
      supabase
        .from('artist_memberships')
        .select('*')
        .eq('agency_id', agencyId)
        .order('created_at', { ascending: false }),
    ])
    if (artistsRes.error) {
      setError('Kunde inte hämta artister.')
      return
    }
    setArtists(artistsRes.data ?? [])
    setMemberships(memRes.data ?? [])
    if (!inviteArtistId && artistsRes.data?.[0]) setInviteArtistId(artistsRes.data[0].id)
  }

  useEffect(() => {
    void reload()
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

  async function onRevoke(membershipId: string) {
    setError(null)
    setMessage(null)
    const { error: err } = await supabase.rpc('revoke_artist_membership', {
      p_membership_id: membershipId,
      p_reason: 'Owner revoke from UI',
    })
    if (err) {
      setError('Kunde inte återkalla medlemskap.')
      return
    }
    setMessage('Medlemskap återkallat. Portalen tappar åtkomst vid nästa begäran.')
    await reload()
  }

  const artistName = (id: string) => artists.find((a) => a.id === id)?.stage_name ?? id

  return (
    <Shell
      title="Artister"
      subtitle="Skapa artist, bjud in och återkalla åtkomst"
      links={agencyLinks(agencyId)}
    >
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
            <div className="muted">
              {a.home_city ?? '—'} · {a.status}
            </div>
          </div>
        ))}
      </div>

      <div className="panel">
        <h2>Medlemskap</h2>
        {memberships.length === 0 ? <p className="muted">Inga medlemskap.</p> : null}
        {memberships.map((m) => (
          <div className="compact-row" key={m.id}>
            <div>
              <strong>{m.user_id.slice(0, 8)}…</strong>
              <div className="muted">
                {artistName(m.artist_id)} · {m.role === 'management' ? 'Management' : 'Medlem'} ·{' '}
                {m.status === 'active' ? 'aktiv' : 'återkallad'}
              </div>
            </div>
            {m.status === 'active' ? (
              <button type="button" className="btn btn-ghost" onClick={() => void onRevoke(m.id)}>
                Återkalla
              </button>
            ) : (
              <span className="badge badge-danger">Återkallad</span>
            )}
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
          </div>
        ) : null}
      </form>

      {message ? <p className="success">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </Shell>
  )
}
