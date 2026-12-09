import { type FormEvent, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { agencyLinks } from '../lib/agencyNav'
import { supabase } from '../lib/supabase'

type Artist = { id: string; stage_name: string }
type Org = { id: string; name: string }
type Venue = { id: string; name: string; city: string; address: string }
type Opportunity = {
  id: string
  artist_id: string
  organization_id: string
  venue_id: string | null
  venue_name: string | null
  city: string | null
  proposed_starts_at: string
  stage: string
  next_action_label: string | null
  next_action_at: string | null
}
type Hold = { id: string; opportunity_id: string; status: string; expires_at: string }
type Offer = {
  id: string
  opportunity_id: string
  revision: number
  fee_minor: number
  currency: string
  status: string
}
type Gig = { id: string; opportunity_id: string | null; title: string; version: number }

export function AgencyOpportunitiesPage() {
  const { agencyId = '' } = useParams()
  const [search] = useSearchParams()
  const [artists, setArtists] = useState<Artist[]>([])
  const [orgs, setOrgs] = useState<Org[]>([])
  const [venues, setVenues] = useState<Venue[]>([])
  const [opps, setOpps] = useState<Opportunity[]>([])
  const [holds, setHolds] = useState<Hold[]>([])
  const [offers, setOffers] = useState<Offer[]>([])
  const [gigs, setGigs] = useState<Gig[]>([])
  const [orgName, setOrgName] = useState('South Events Demo')
  const [venueName, setVenueName] = useState('Linkoping Hall Demo')
  const [venueCity, setVenueCity] = useState('Linköping')
  const [venueAddress, setVenueAddress] = useState('Demoallén 12')
  const [artistId, setArtistId] = useState('')
  const [orgId, setOrgId] = useState('')
  const [venueId, setVenueId] = useState('')
  const [selectedOpp, setSelectedOpp] = useState(search.get('opp') ?? '')
  const [feeMinor, setFeeMinor] = useState(4000000)
  const [evidence, setEvidence] = useState('Syntetiskt köparmail: vi accepterar 40 000 SEK fixed.')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastGigId, setLastGigId] = useState<string | null>(null)

  async function reload() {
    const [a, o, v, opp, h, of, g] = await Promise.all([
      supabase.from('artists').select('id, stage_name').eq('agency_id', agencyId).order('stage_name'),
      supabase.from('organizations').select('id, name').eq('agency_id', agencyId).order('name'),
      supabase
        .from('venues')
        .select('id, name, city, address')
        .eq('agency_id', agencyId)
        .order('name'),
      supabase
        .from('opportunities')
        .select(
          'id, artist_id, organization_id, venue_id, venue_name, city, proposed_starts_at, stage, next_action_label, next_action_at',
        )
        .eq('agency_id', agencyId)
        .order('created_at', { ascending: false }),
      supabase.from('holds').select('id, opportunity_id, status, expires_at').eq('agency_id', agencyId),
      supabase
        .from('offers')
        .select('id, opportunity_id, revision, fee_minor, currency, status')
        .eq('agency_id', agencyId),
      supabase.from('gigs').select('id, opportunity_id, title, version').eq('agency_id', agencyId),
    ])
    setArtists(a.data ?? [])
    setOrgs(o.data ?? [])
    setVenues(v.data ?? [])
    setOpps(opp.data ?? [])
    setHolds(h.data ?? [])
    setOffers(of.data ?? [])
    setGigs(g.data ?? [])
    if (!artistId && a.data?.[0]) setArtistId(a.data[0].id)
    if (!orgId && o.data?.[0]) setOrgId(o.data[0].id)
    if (!venueId && v.data?.[0]) setVenueId(v.data[0].id)
    const fromQuery = search.get('opp')
    if (fromQuery && (opp.data ?? []).some((x) => x.id === fromQuery)) {
      setSelectedOpp(fromQuery)
    } else if (!selectedOpp && opp.data?.[0]) {
      setSelectedOpp(opp.data[0].id)
    }
  }

  useEffect(() => {
    void reload()
  }, [agencyId, search])

  function flashOk(text: string) {
    setMessage(text)
    setError(null)
  }
  function flashErr(text: string) {
    setError(text)
    setMessage(null)
  }

  async function onCreateOrg(e: FormEvent) {
    e.preventDefault()
    const { data, error: err } = await supabase.rpc('create_organization', {
      p_agency_id: agencyId,
      p_name: orgName.trim(),
      p_type: 'promoter',
      p_city_note: 'Malmö',
    })
    if (err) return flashErr('Kunde inte skapa arrangör.')
    flashOk(`Arrangör skapad: ${data.name}`)
    setOrgId(data.id)
    await reload()
  }

  async function onCreateVenue(e: FormEvent) {
    e.preventDefault()
    const { data, error: err } = await supabase.rpc('create_venue', {
      p_agency_id: agencyId,
      p_name: venueName.trim(),
      p_city: venueCity.trim(),
      p_address: venueAddress.trim(),
    })
    if (err) return flashErr('Kunde inte skapa scen.')
    flashOk(`Scen skapad: ${data.name}`)
    setVenueId(data.id)
    await reload()
  }

  async function onCreateOpportunity(e: FormEvent) {
    e.preventDefault()
    const starts = '2027-03-20T19:00:00+01:00'
    const { data, error: err } = await supabase.rpc('create_opportunity', {
      p_agency_id: agencyId,
      p_artist_id: artistId,
      p_organization_id: orgId,
      p_venue_id: venueId || null,
      p_venue_name: venueId ? null : 'TBD Venue',
      p_city: venueId ? null : 'Stockholm',
      p_proposed_starts_at: starts,
      p_proposed_ends_at: '2027-03-20T21:30:00+01:00',
      p_next_action_at: new Date(Date.now() + 86400000).toISOString(),
      p_next_action_label: 'Skicka offert och säkra hold',
      p_private_notes: 'Intern fit: bra corridor från Malmö-ankare.',
      p_estimated_fee_minor: 2500000,
    })
    if (err) return flashErr('Kunde inte skapa affär.')
    flashOk('Affär skapad med nästa steg.')
    setSelectedOpp(data.id)
    await reload()
  }

  async function onAttachVenue() {
    if (!selectedOpp) return
    const { error: err } = await supabase.rpc('set_opportunity_venue', {
      p_opportunity_id: selectedOpp,
      p_venue_id: venueId || null,
    })
    if (err) return flashErr('Kunde inte koppla scen.')
    flashOk(venueId ? 'Scen kopplad till affär.' : 'Scen borttagen från affär.')
    await reload()
  }

  async function onPlaceHold() {
    if (!selectedOpp) return
    const { error: err } = await supabase.rpc('place_hold', {
      p_opportunity_id: selectedOpp,
      p_starts_at: '2027-03-20T19:00:00+01:00',
      p_ends_at: '2027-03-20T21:30:00+01:00',
      p_expires_at: new Date(Date.now() + 3 * 86400000).toISOString(),
      p_priority: 'blocking',
    })
    if (err) return flashErr(`Hold misslyckades: ${err.message}`)
    flashOk('Hold placerad (utgår om 3 dagar).')
    await reload()
  }

  async function onCreateOffer() {
    if (!selectedOpp) return
    const { data, error: err } = await supabase.rpc('create_offer', {
      p_opportunity_id: selectedOpp,
      p_fee_minor: feeMinor,
      p_currency: 'SEK',
      p_fee_basis: 'fixed',
      p_terms: { travel: 'buyer', hotel: 'buyer', tech: 'shared' },
      p_valid_until: new Date(Date.now() + 7 * 86400000).toISOString(),
    })
    if (err) return flashErr(`Offert misslyckades: ${err.message}`)
    flashOk(`Offert revision ${data.revision} skapad.`)
    await reload()
  }

  async function onAcceptOffer() {
    const offer = offers
      .filter((o) => o.opportunity_id === selectedOpp)
      .sort((a, b) => b.revision - a.revision)[0]
    if (!offer) return flashErr('Ingen offert att acceptera.')
    const { error: err } = await supabase.rpc('record_offer_acceptance', {
      p_offer_id: offer.id,
      p_expected_revision: offer.revision,
      p_acceptance_evidence: evidence.trim(),
    })
    if (err) return flashErr(`Acceptans misslyckades: ${err.message}`)
    flashOk('Köparens acceptans registrerad.')
    await reload()
  }

  async function onConfirm() {
    const offer = offers
      .filter((o) => o.opportunity_id === selectedOpp && o.status === 'accepted')
      .sort((a, b) => b.revision - a.revision)[0]
    const hold = holds.find((h) => h.opportunity_id === selectedOpp && h.status === 'active')
    if (!offer || !hold) return flashErr('Kräver accepterad offert och aktiv hold.')
    const key = `confirm-${selectedOpp}-${offer.revision}`
    const { data, error: err } = await supabase.rpc('confirm_gig', {
      p_opportunity_id: selectedOpp,
      p_offer_id: offer.id,
      p_hold_id: hold.id,
      p_expected_offer_revision: offer.revision,
      p_idempotency_key: key,
    })
    if (err) return flashErr(`Bekräftelse misslyckades: ${err.message}`)
    setLastGigId(data.id)
    flashOk('Spelning bekräftad. Publicera spelkort under Spelningar.')
    await reload()
  }

  const stageLabel: Record<string, string> = {
    discovered: 'Upptäckt',
    qualified: 'Kvalificerad',
    contacted: 'Kontaktad',
    in_dialogue: 'Dialog',
    option: 'Option',
    negotiating: 'Förhandling',
    contract_sent: 'Avtal',
    won: 'Vunnen',
    lost: 'Förlorad',
    archived: 'Arkiverad',
  }

  const venueLabel = (id: string | null) =>
    id ? (venues.find((v) => v.id === id)?.name ?? 'Scen') : 'Ingen scen'

  return (
    <Shell
      title="Affärer"
      subtitle="Arrangör och scen är separata · hold → offert → bekräftelse"
      links={agencyLinks(agencyId)}
    >
      <form className="panel stack" onSubmit={onCreateOrg}>
        <h2>1. Arrangör</h2>
        <label>
          Namn
          <input required value={orgName} onChange={(e) => setOrgName(e.target.value)} />
        </label>
        <button className="btn" type="submit">
          Skapa arrangör
        </button>
      </form>

      <form className="panel stack" onSubmit={onCreateVenue}>
        <h2>2. Scen</h2>
        <label>
          Namn
          <input required value={venueName} onChange={(e) => setVenueName(e.target.value)} />
        </label>
        <label>
          Stad
          <input required value={venueCity} onChange={(e) => setVenueCity(e.target.value)} />
        </label>
        <label>
          Adress
          <input required value={venueAddress} onChange={(e) => setVenueAddress(e.target.value)} />
        </label>
        <button className="btn" type="submit">
          Skapa scen
        </button>
      </form>

      <form className="panel stack" onSubmit={onCreateOpportunity}>
        <h2>3. Affärsmöjlighet</h2>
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
          Arrangör
          <select required value={orgId} onChange={(e) => setOrgId(e.target.value)}>
            <option value="" disabled>
              Välj arrangör
            </option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Scen (valfritt)
          <select value={venueId} onChange={(e) => setVenueId(e.target.value)}>
            <option value="">Ingen scen ännu</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} · {v.city}
              </option>
            ))}
          </select>
        </label>
        <button className="btn" type="submit" disabled={!orgId}>
          Skapa affär med nästa steg
        </button>
      </form>

      <div className="panel stack">
        <h2>4. Hold, offert och bekräftelse</h2>
        <label>
          Vald affär
          <select value={selectedOpp} onChange={(e) => setSelectedOpp(e.target.value)}>
            <option value="" disabled>
              Välj affär
            </option>
            {opps.map((o) => (
              <option key={o.id} value={o.id}>
                {o.venue_name ?? 'Utan scen'} · {stageLabel[o.stage] ?? o.stage}
              </option>
            ))}
          </select>
        </label>
        <div className="row">
          <button type="button" className="btn btn-ghost" onClick={() => void onAttachVenue()}>
            Koppla vald scen
          </button>
          <button type="button" className="btn" onClick={() => void onPlaceHold()}>
            Placera hold
          </button>
          <button type="button" className="btn" onClick={() => void onCreateOffer()}>
            Skapa offert
          </button>
        </div>
        <label>
          Gage (öre)
          <input
            type="number"
            value={feeMinor}
            onChange={(e) => setFeeMinor(Number(e.target.value))}
          />
        </label>
        <label>
          Acceptansbevis
          <textarea rows={2} value={evidence} onChange={(e) => setEvidence(e.target.value)} />
        </label>
        <div className="row">
          <button type="button" className="btn" onClick={() => void onAcceptOffer()}>
            Registrera acceptans
          </button>
          <button type="button" className="btn" onClick={() => void onConfirm()}>
            Bekräfta spelning
          </button>
          <Link className="btn btn-ghost" to={`/agency/${agencyId}/calendar`}>
            Öppna kalender
          </Link>
        </div>
        {lastGigId ? (
          <p className="muted">
            Gig-id {lastGigId}.{' '}
            <Link to={`/agency/${agencyId}/gigs`}>Gå till Spelningar för publicering</Link>
          </p>
        ) : null}
      </div>

      <div className="panel">
        <h2>Pipeline</h2>
        {opps.length === 0 ? <p className="muted">Inga affärer ännu.</p> : null}
        {opps.map((o) => {
          const hold = holds.find((h) => h.opportunity_id === o.id)
          const offer = offers
            .filter((x) => x.opportunity_id === o.id)
            .sort((a, b) => b.revision - a.revision)[0]
          const gig = gigs.find((g) => g.opportunity_id === o.id)
          return (
            <div className="compact-card" key={o.id}>
              <strong>
                {o.venue_name ?? 'Utan scen'} · {o.city ?? '—'}
              </strong>
              <div className="muted">
                {stageLabel[o.stage] ?? o.stage} · Arrangör skild från {venueLabel(o.venue_id)}
                {o.next_action_label ? ` · Nästa: ${o.next_action_label}` : ''}
              </div>
              <div className="row" style={{ marginTop: '0.35rem' }}>
                <span className="badge">{hold ? `Hold: ${hold.status}` : 'Ingen hold'}</span>
                <span className="badge">
                  {offer
                    ? `Offert r${offer.revision}: ${offer.status} (${(offer.fee_minor / 100).toLocaleString('sv-SE')} ${offer.currency})`
                    : 'Ingen offert'}
                </span>
                {gig ? <span className="badge badge-ok">Gig skapad</span> : null}
              </div>
            </div>
          )
        })}
      </div>

      {message ? <p className="success">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </Shell>
  )
}
