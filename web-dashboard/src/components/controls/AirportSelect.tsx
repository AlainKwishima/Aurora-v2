import { useAppPreferences, type AirportIcao } from '../../state/preferences'
import { cn } from '../../lib/cn'

const airports: Array<{ icao: AirportIcao; name: string }> = [
  { icao: 'HRYR', name: 'Kigali Intl' },
  { icao: 'HRZA', name: 'Kamembe' },
  { icao: 'HRYG', name: 'Gisenyi' },
  { icao: 'HRYH', name: 'Huye' },
  { icao: 'NYAB', name: 'Nyabihu (Site)' },
]

export function AirportSelect() {
  const { airport, setAirport } = useAppPreferences()
  return (
    <select
      className={cn(
        'h-9 rounded-md border border-border bg-panel2 px-3 text-[13px]',
        'text-text focus:outline-none focus:ring-2 focus:ring-accent/30',
      )}
      value={airport}
      onChange={(e) => setAirport(e.target.value as AirportIcao)}
    >
      {airports.map((a) => (
        <option key={a.icao} value={a.icao}>
          {a.icao} — {a.name}
        </option>
      ))}
    </select>
  )
}
