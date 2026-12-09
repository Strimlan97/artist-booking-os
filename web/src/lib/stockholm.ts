const TZ = 'Europe/Stockholm'

export function formatStockholm(iso: string, opts?: Intl.DateTimeFormatOptions) {
  return new Date(iso).toLocaleString('sv-SE', {
    timeZone: TZ,
    ...opts,
  })
}

export function formatStockholmDate(iso: string) {
  return formatStockholm(iso, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

export function formatStockholmTime(iso: string) {
  return formatStockholm(iso, {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function stockholmDateKey(iso: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso))
}

export { TZ as STOCKHOLM_TZ }
