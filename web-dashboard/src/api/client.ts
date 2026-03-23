import type {
  Alert,
  AirportIcao,
  BacktestSummary,
  CurrentConditions,
  ForecastSeries,
  ForecastSource,
} from './types'
import { mockAlerts, mockBacktestSummary, mockCurrentConditions, mockForecastSeries } from './mock'
import { API_BASE, USE_MOCK } from './config'

async function httpGet<T>(path: string): Promise<T> {
  if (!API_BASE) throw new Error('Missing VITE_API_BASE_URL')
  const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as T
}

export const api = {
  async getCurrent(airport: AirportIcao): Promise<CurrentConditions> {
    if (USE_MOCK) return mockCurrentConditions(airport)
    return httpGet(`/conditions/current?icao=${airport}`)
  },

  async getAlerts(airport: AirportIcao): Promise<Alert[]> {
    if (USE_MOCK) return mockAlerts(airport)
    return httpGet(`/alerts?icao=${airport}`)
  },

  async getForecast(airport: AirportIcao, source: ForecastSource, horizonHours: number): Promise<ForecastSeries> {
    if (USE_MOCK) return mockForecastSeries(airport, source, horizonHours)
    return httpGet(`/forecast?icao=${airport}&source=${source}&h=${horizonHours}`)
  },

  async getBacktestSummary(airport: AirportIcao): Promise<BacktestSummary> {
    if (USE_MOCK) return mockBacktestSummary(airport)
    return httpGet(`/backtest/summary?icao=${airport}`)
  },
}
