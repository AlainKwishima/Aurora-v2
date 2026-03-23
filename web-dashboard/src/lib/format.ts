export function formatNumber(value: number, opts?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1, ...opts }).format(
    value,
  )
}

export function formatUtcTimestamp(value: string | number | Date) {
  const d = new Date(value)
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(d)
}

