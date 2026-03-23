import type {
  Alert,
  AirportIcao,
  BacktestSummary,
  CurrentConditions,
  ForecastSeries,
  ForecastSource,
  FlightRules,
  TimeseriesPoint,
} from './types'

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seeded(airport: AirportIcao) {
  const map: Record<AirportIcao, number> = { HRYR: 42, HRZA: 7, HRYG: 99, HRYH: 13, NYAB: 55 }
  return mulberry32(map[airport])
}

function nowUtcIso() {
  return new Date().toISOString()
}

function rulesFrom(visM: number | null, ceilFt: number | null): FlightRules {
  if (visM == null && ceilFt == null) return 'UNKNOWN'
  const vis = visM ?? Infinity
  const ceil = ceilFt ?? Infinity
  const lifr = vis < 1600 || ceil < 500
  const ifr = vis < 5000 || ceil < 1000
  const mvfr = vis < 8000 || ceil < 3000
  if (lifr) return 'LIFR'
  if (ifr) return 'IFR'
  if (mvfr) return 'MVFR'
  return 'VFR'
}

export function mockCurrentConditions(airport: AirportIcao): CurrentConditions {
  const r = seeded(airport)
  const temperatureC = 17 + r() * 7
  const dewpointC = temperatureC - (2 + r() * 6)
  const pressureHpa = 1009 + r() * 16
  const windSpeedKt = 1 + r() * 10
  const windGustKt = windSpeedKt + r() * 6
  const windDirDeg = Math.round(r() * 360)
  const visibilityM = Math.round((5000 + r() * 6000) / 100) * 100
  const ceilingFtAgl = r() < 0.35 ? Math.round((600 + r() * 2400) / 100) * 100 : null
  const flightRules = rulesFrom(visibilityM, ceilingFtAgl)
  return {
    airport,
    observedAtUtc: nowUtcIso(),
    temperatureC,
    dewpointC,
    pressureHpa,
    windDirDeg,
    windSpeedKt,
    windGustKt,
    visibilityM,
    ceilingFtAgl,
    flightRules,
    rawMetar: `${airport} 170600Z ${String(windDirDeg).padStart(3, '0')}${String(
      Math.round(windSpeedKt),
    ).padStart(2, '0')}KT ${visibilityM === 10000 ? '9999' : visibilityM} ${
      ceilingFtAgl ? `BKN${String(Math.round(ceilingFtAgl / 100)).padStart(3, '0')}` : 'FEW023'
    } ${Math.round(temperatureC)}/${Math.round(dewpointC)} Q${Math.round(pressureHpa)}`,
  }
}

export function mockAlerts(airport: AirportIcao): Alert[] {
  const c = mockCurrentConditions(airport)
  const alerts: Alert[] = []
  if (c.visibilityM != null && c.visibilityM < 5000) {
    alerts.push({
      id: 'vis-low',
      level: 'warning',
      title: 'Reduced visibility',
      detail: 'Potential IFR procedures; monitor runway operations.',
      createdAtUtc: nowUtcIso(),
    })
  }
  if (c.ceilingFtAgl != null && c.ceilingFtAgl < 1000) {
    alerts.push({
      id: 'ceil-low',
      level: 'warning',
      title: 'Low ceiling',
      detail: 'Expect instrument approach constraints.',
      createdAtUtc: nowUtcIso(),
    })
  }
  if (c.windGustKt != null && c.windGustKt >= 20) {
    alerts.push({
      id: 'gusts',
      level: 'advisory',
      title: 'Gusty winds',
      detail: 'Review crosswind limits and ground operations.',
      createdAtUtc: nowUtcIso(),
    })
  }
  if (alerts.length === 0) {
    alerts.push({
      id: 'ok',
      level: 'info',
      title: 'No operational alerts',
      detail: 'Conditions within normal bounds.',
      createdAtUtc: nowUtcIso(),
    })
  }
  return alerts
}

export function mockForecastSeries(
  airport: AirportIcao,
  source: ForecastSource,
  horizonHours: number,
): ForecastSeries {
  const r = seeded(airport)
  const points: TimeseriesPoint[] = []
  const start = Date.now()
  const stepMs = horizonHours <= 24 ? 60 * 60_000 : 3 * 60 * 60_000
  const count = horizonHours <= 24 ? 25 : horizonHours <= 72 ? 25 : 57
  const baseline = 18 + r() * 5
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const diurnal = Math.sin((t * Math.PI * 2) * (horizonHours <= 24 ? 1 : 0.75))
    const noise = (r() - 0.5) * (source === 'model' ? 0.9 : 1.2)
    const temperatureC = baseline + 3.2 * diurnal + noise
    const windSpeedKt = 3 + 6 * Math.max(0, diurnal) + (r() - 0.5) * 1.6
    const windGustKt = windSpeedKt + (source === 'api' ? 4.5 : 3.0) * Math.max(0, r() - 0.4)
    const visibilityM = 9000 - 3500 * Math.max(0, -diurnal) + (r() - 0.5) * 500
    const ceiling = r() < 0.18 ? 800 + r() * 1800 : null
    points.push({
      tsUtc: new Date(start + i * stepMs).toISOString(),
      temperatureC,
      windSpeedKt,
      windGustKt,
      visibilityM: Math.max(800, visibilityM),
      pressureHpa: 1013 + (r() - 0.5) * 5,
      precipMm: Math.max(0, (r() - 0.85) * 10),
      ceilingFtAgl: ceiling,
      flightRules: rulesFrom(visibilityM, ceiling),
    })
  }
  return {
    airport,
    source,
    horizonHours,
    generatedAtUtc: nowUtcIso(),
    points,
  }
}

export function mockBacktestSummary(airport: AirportIcao): BacktestSummary {
  const r = seeded(airport)
  const regressionTargets = [
    'temp_c',
    'dew_c',
    'pressure_hpa',
    'wind_speed',
    'wind_gust',
    'visibility_m',
    'ceiling_ft',
  ]
  const horizons = [1, 3, 6, 12, 24, 48, 72]
  const regression = horizons.flatMap((h) =>
    regressionTargets.map((t) => {
      const base = t.includes('visibility') ? 700 : t.includes('ceiling') ? 1200 : 1.1
      const scale = 1 + (h / 72) * 1.2
      const mae = base * scale * (0.75 + r() * 0.55)
      const rmse = mae * (1.25 + r() * 0.25)
      const mapePct = t.includes('visibility') ? 25 + r() * 22 : 5 + r() * 8
      return { horizonHours: h, target: t, mae, rmse, mapePct, n: 4000 + Math.round(r() * 2000) }
    }),
  )
  const classification = horizons.map((h) => {
    const accuracy = 0.62 - (h / 72) * 0.12 + r() * 0.03
    const f1 = accuracy - 0.06 + r() * 0.03
    return { horizonHours: h, accuracy, f1, n: 4500 + Math.round(r() * 1500) }
  })
  const labels: FlightRules[] = ['VFR', 'MVFR', 'IFR', 'LIFR']
  const counts = labels.map(() => labels.map(() => 0))
  for (let i = 0; i < labels.length; i++) {
    for (let j = 0; j < labels.length; j++) {
      const center = i === j ? 2500 + r() * 1200 : 250 + r() * 450
      counts[i][j] = Math.round(center)
    }
  }
  return {
    airport,
    trainYears: '1997-2012',
    valYears: '2013-2014',
    testYears: '2015',
    generatedAtUtc: nowUtcIso(),
    regression,
    classification,
    confusion: { labels, counts },
  }
}
