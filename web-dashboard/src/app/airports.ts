import type { AirportIcao } from '../state/preferences'

export type AirportMeta = {
  icao: AirportIcao
  name: string
  city: string
  lat: number
  lon: number
}

export const AIRPORTS: AirportMeta[] = [
  { icao: 'HRYR', name: 'Kigali International', city: 'Kigali', lat: -1.9686, lon: 30.1395 },
  { icao: 'HRZA', name: 'Kamembe International', city: 'Kamembe', lat: -2.4622, lon: 28.9076 },
  { icao: 'HRYG', name: 'Gisenyi', city: 'Gisenyi', lat: -1.6772, lon: 29.2586 },
  { icao: 'HRYH', name: 'Huye', city: 'Huye', lat: -2.5967, lon: 29.74 },
  { icao: 'NYAB', name: 'Nyabihu (Site)', city: 'Nyabihu', lat: -1.68, lon: 29.55 },
]

export function airportMeta(icao: AirportIcao): AirportMeta {
  const found = AIRPORTS.find((a) => a.icao === icao)
  if (!found) throw new Error(`Unknown airport/site: ${icao}`)
  return found
}

