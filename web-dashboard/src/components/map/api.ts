import type { AirportIcao } from '../../api/types'
import { API_BASE } from '../../api/config'

export type LatLonBounds = { lamin: number; lomin: number; lamax: number; lomax: number }

export type FlightState = {
  icao24: string
  callsign?: string | null
  originCountry?: string | null
  longitude?: number | null
  latitude?: number | null
  baroAltitudeM?: number | null
  geoAltitudeM?: number | null
  velocityMps?: number | null
  trueTrackDeg?: number | null
}

export type FlightsResponse = {
  fetchedAtUtc: string
  bounds: LatLonBounds
  flights: FlightState[]
}

export type MetarStation = {
  airport: AirportIcao
  name: string
  lat: number
  lon: number
  observedAtUtc: string
  temperatureC?: number | null
  pressureHpa?: number | null
  windDirDeg?: number | null
  windSpeedKt?: number | null
  windGustKt?: number | null
  visibilityM?: number | null
  ceilingFtAgl?: number | null
  flightRules: 'VFR' | 'MVFR' | 'IFR' | 'LIFR' | 'UNKNOWN'
  rawMetar?: string | null
}

export type MetarStationsResponse = {
  fetchedAtUtc: string
  stations: MetarStation[]
}

async function getJson<T>(path: string): Promise<T> {
  if (!API_BASE) throw new Error('Missing VITE_API_BASE_URL')
  const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as T
}

export async function fetchFlights(bounds: LatLonBounds): Promise<FlightsResponse> {
  const qs = new URLSearchParams({
    lamin: String(bounds.lamin),
    lomin: String(bounds.lomin),
    lamax: String(bounds.lamax),
    lomax: String(bounds.lomax),
  })
  return getJson(`/flights?${qs.toString()}`)
}

export async function fetchStations(airports: AirportIcao[]): Promise<MetarStationsResponse> {
  const qs = new URLSearchParams()
  airports.forEach((a) => qs.append('icao', a))
  return getJson(`/stations/metar?${qs.toString()}`)
}

export function owmTileUrl(layer: string) {
  if (!API_BASE) return ''
  return `${API_BASE}/owm/tiles/${layer}/{z}/{x}/{y}.png`
}
