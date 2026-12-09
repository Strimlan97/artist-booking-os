export function agencyLinks(agencyId: string) {
  return [
    { to: `/agency/${agencyId}/today`, label: 'Idag' },
    { to: `/agency/${agencyId}/artists`, label: 'Artister' },
    { to: `/agency/${agencyId}/opportunities`, label: 'Affärer' },
    { to: `/agency/${agencyId}/calendar`, label: 'Kalender' },
    { to: `/agency/${agencyId}/gigs`, label: 'Spelningar' },
  ]
}
