import { api } from './client'
import type { AirportIcao, FlightRules } from './types'
import { airportMeta } from '../app/airports'
import { API_BASE, USE_MOCK } from './config'

type OwmCurrent = {
  fetchedAtUtc: string
  lat: number
  lon: number
  temperatureC?: number | null
  humidityPct?: number | null
  pressureHpa?: number | null
  windSpeedMps?: number | null
  windGustMps?: number | null
  windDirDeg?: number | null
  cloudsPct?: number | null
  visibilityM?: number | null
  weatherMain?: string | null
  weatherDesc?: string | null
}

export type AirportBriefing = {
  airport: AirportIcao
  name: string
  city: string

  observedAtUtc: string
  generatedAtUtc: string

  // Critical ops fields (prefer METAR when available)
  temperatureC: number | null
  windSpeedKt: number | null
  windDirDeg: number | null
  windGustKt: number | null
  visibilityM: number | null
  ceilingFtAgl: number | null
  pressureHpa: number | null
  flightRules: FlightRules

  // Weather intensity/context (OWM)
  humidityPct: number | null
  cloudsPct: number | null
  conditionLabel: string
  conditionDetail?: string
}

async function getOwmCurrent(icao: AirportIcao): Promise<OwmCurrent | null> {
  if (!API_BASE || USE_MOCK) return null
  const m = airportMeta(icao)
  const qs = new URLSearchParams({ lat: String(m.lat), lon: String(m.lon) })
  const res = await fetch(`${API_BASE}/weather/current?${qs.toString()}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) return null
  return (await res.json()) as OwmCurrent
}

export async function getAirportBriefing(icao: AirportIcao): Promise<AirportBriefing> {
  const meta = airportMeta(icao)
  const metar = await api.getCurrent(icao)
  let owm: OwmCurrent | null = null
  try {
    owm = await getOwmCurrent(icao)
  } catch {
    owm = null
  }

  const temperatureC = metar.temperatureC ?? owm?.temperatureC ?? null
  const pressureHpa = metar.pressureHpa ?? owm?.pressureHpa ?? null
  const windDirDeg = metar.windDirDeg ?? owm?.windDirDeg ?? null
  const humidityPct = owm?.humidityPct ?? null
  const cloudsPct = owm?.cloudsPct ?? null

  const conditionLabel =
    owm?.weatherMain?.toString() ||
    (metar.flightRules === 'VFR'
      ? 'Operational VFR'
      : metar.flightRules === 'MVFR'
        ? 'Marginal conditions'
        : metar.flightRules === 'IFR'
          ? 'Instrument conditions'
          : metar.flightRules === 'LIFR'
            ? 'Low instrument conditions'
            : 'Conditions')

  const conditionDetail = owm?.weatherDesc ?? undefined

  return {
    airport: icao,
    name: meta.name,
    city: meta.city,
    observedAtUtc: metar.observedAtUtc,
    generatedAtUtc: new Date().toISOString(),
    temperatureC,
    windSpeedKt: metar.windSpeedKt ?? null,
    windDirDeg,
    windGustKt: metar.windGustKt ?? null,
    visibilityM: metar.visibilityM ?? null,
    ceilingFtAgl: metar.ceilingFtAgl ?? null,
    pressureHpa,
    flightRules: metar.flightRules,
    humidityPct,
    cloudsPct,
    conditionLabel,
    conditionDetail,
  }
}
