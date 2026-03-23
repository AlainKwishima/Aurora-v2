export type AirportIcao = 'HRYR' | 'HRZA' | 'HRYG' | 'HRYH' | 'NYAB'

export type FlightRules = 'VFR' | 'MVFR' | 'IFR' | 'LIFR' | 'UNKNOWN'
export type ForecastSource = 'model' | 'api'

export type CurrentConditions = {
  airport: AirportIcao
  observedAtUtc: string
  temperatureC: number | null
  dewpointC: number | null
  pressureHpa: number | null
  windDirDeg: number | null
  windSpeedKt: number | null
  windGustKt: number | null
  visibilityM: number | null
  ceilingFtAgl: number | null
  flightRules: FlightRules
  rawMetar?: string
}

export type AlertLevel = 'info' | 'advisory' | 'warning'

export type Alert = {
  id: string
  level: AlertLevel
  title: string
  detail?: string
  createdAtUtc: string
}

export type TimeseriesPoint = {
  tsUtc: string
  temperatureC?: number | null
  windSpeedKt?: number | null
  windGustKt?: number | null
  visibilityM?: number | null
  pressureHpa?: number | null
  precipMm?: number | null
  ceilingFtAgl?: number | null
  flightRules?: FlightRules
}

export type ForecastSeries = {
  airport: AirportIcao
  source: ForecastSource
  horizonHours: number
  generatedAtUtc: string
  points: TimeseriesPoint[]
}

export type RegressionMetric = {
  horizonHours: number
  target: string
  mae: number
  rmse: number
  mapePct: number
  n: number
}

export type ClassificationMetric = {
  horizonHours: number
  accuracy: number
  f1: number
  n: number
}

export type ConfusionMatrix = {
  labels: FlightRules[]
  counts: number[][]
}

export type BacktestSummary = {
  airport: AirportIcao
  trainYears: string
  valYears: string
  testYears: string
  generatedAtUtc: string
  regression: RegressionMetric[]
  classification: ClassificationMetric[]
  confusion: ConfusionMatrix
}
