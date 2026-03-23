import { useMemo, useState } from 'react'
import { useForecast } from '../api/queries'
import type { ForecastSource, TimeseriesPoint } from '../api/types'
import { useAppPreferences } from '../state/preferences'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '../components/ui/Panel'
import { SectionHeader } from '../components/ui/SectionHeader'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { Metric } from '../components/ui/Metric'
import { TimeseriesChart, type ChartLine } from '../components/charts/TimeseriesChart'
import { LegendRow } from '../components/charts/LegendRow'
import { cn } from '../lib/cn'

const horizons = [
  { label: '1h', hours: 1 },
  { label: '3h', hours: 3 },
  { label: '6h', hours: 6 },
  { label: '12h', hours: 12 },
  { label: '24h', hours: 24 },
  { label: '48h', hours: 48 },
  { label: '72h', hours: 72 },
  { label: '7d', hours: 168 },
] as const

type Variable = 'temperature' | 'wind' | 'visibility'
type Mode = ForecastSource | 'compare'

export function ForecastPage() {
  const { airport } = useAppPreferences()
  const [mode, setMode] = useState<Mode>('model')
  const [horizon, setHorizon] = useState<(typeof horizons)[number]>(horizons[4])
  const [variable, setVariable] = useState<Variable>('temperature')

  const model = useForecast(airport as any, 'model', horizon.hours, mode !== 'api')
  const api = useForecast(airport as any, 'api', horizon.hours, mode !== 'model')

  const active = mode === 'api' ? api : model
  const compareEnabled = mode === 'compare'

  const { chartData, lines, legend } = useMemo(() => {
    if (!compareEnabled) {
      if (variable === 'temperature') {
        return {
          chartData: active.data?.points ?? [],
          lines: [{ key: 'temperatureC', label: 'Temperature', color: 'rgb(var(--accent))', unit: '°C' }] satisfies ChartLine[],
          legend: [{ label: 'Temperature', swatch: 'rgb(var(--accent))', right: '°C' }],
        }
      }
      if (variable === 'wind') {
        return {
          chartData: active.data?.points ?? [],
          lines: [
            { key: 'windSpeedKt', label: 'Wind', color: 'rgb(var(--blue))', unit: 'kt' },
            { key: 'windGustKt', label: 'Gust', color: 'rgb(var(--amber))', unit: 'kt' },
          ] satisfies ChartLine[],
          legend: [
            { label: 'Wind', swatch: 'rgb(var(--blue))', right: 'kt' },
            { label: 'Gust', swatch: 'rgb(var(--amber))', right: 'kt' },
          ],
        }
      }
      return {
        chartData: active.data?.points ?? [],
        lines: [{ key: 'visibilityM', label: 'Visibility', color: 'rgb(var(--green))', unit: 'm' }] satisfies ChartLine[],
        legend: [{ label: 'Visibility', swatch: 'rgb(var(--green))', right: 'm' }],
      }
    }

    const merged = mergeByTimestamp(model.data?.points ?? [], api.data?.points ?? [])
    if (variable === 'temperature') {
      return {
        chartData: merged,
        lines: [
          { key: 'temperature_model', label: 'Temperature (Model)', color: 'rgb(var(--accent))', unit: '°C' },
          { key: 'temperature_api', label: 'Temperature (API)', color: 'rgb(var(--muted))', unit: '°C' },
        ] satisfies ChartLine[],
        legend: [
          { label: 'Temperature (Model)', swatch: 'rgb(var(--accent))', right: '°C' },
          { label: 'Temperature (API)', swatch: 'rgb(var(--muted))', right: '°C' },
        ],
      }
    }
    if (variable === 'wind') {
      return {
        chartData: merged,
        lines: [
          { key: 'wind_model', label: 'Wind (Model)', color: 'rgb(var(--blue))', unit: 'kt' },
          { key: 'wind_api', label: 'Wind (API)', color: 'rgb(var(--muted))', unit: 'kt' },
        ] satisfies ChartLine[],
        legend: [
          { label: 'Wind (Model)', swatch: 'rgb(var(--blue))', right: 'kt' },
          { label: 'Wind (API)', swatch: 'rgb(var(--muted))', right: 'kt' },
        ],
      }
    }
    return {
      chartData: merged,
      lines: [
        { key: 'vis_model', label: 'Visibility (Model)', color: 'rgb(var(--green))', unit: 'm' },
        { key: 'vis_api', label: 'Visibility (API)', color: 'rgb(var(--muted))', unit: 'm' },
      ] satisfies ChartLine[],
      legend: [
        { label: 'Visibility (Model)', swatch: 'rgb(var(--green))', right: 'm' },
        { label: 'Visibility (API)', swatch: 'rgb(var(--muted))', right: 'm' },
      ],
    }
  }, [active.data?.points, api.data?.points, compareEnabled, model.data?.points, variable])

  const summary = useMemo(() => {
    const points = (compareEnabled ? model.data?.points : active.data?.points) ?? []
    const temps = points.map((p) => p.temperatureC).filter((x): x is number => typeof x === 'number')
    const winds = points.map((p) => p.windSpeedKt).filter((x): x is number => typeof x === 'number')
    const prec = points.map((p) => p.precipMm).filter((x): x is number => typeof x === 'number')
    const hi = temps.length ? Math.max(...temps) : null
    const lo = temps.length ? Math.min(...temps) : null
    const windMax = winds.length ? Math.max(...winds) : null
    const precipSum = prec.length ? prec.reduce((a, c) => a + c, 0) : null
    return { hi, lo, windMax, precipSum, n: points.length }
  }, [active.data?.points, compareEnabled, model.data?.points])

  const generated = useMemo(() => {
    if (compareEnabled) return model.data?.generatedAtUtc ?? null
    return active.data?.generatedAtUtc ?? null
  }, [active.data?.generatedAtUtc, compareEnabled, model.data?.generatedAtUtc])

  return (
    <div className="space-y-6">
      <Panel>
        <PanelHeader>
          <SectionHeader
            title="Forecast workbench"
            subtitle="Select horizon, variable, and source. Compare overlays help validate model vs API."
            right={
              <SegmentedControl
                ariaLabel="Forecast mode"
                value={mode}
                onChange={(v) => setMode(v as Mode)}
                options={[
                  { value: 'model', label: 'Model' },
                  { value: 'api', label: 'API' },
                  { value: 'compare', label: 'Compare' },
                ]}
              />
            }
          />
        </PanelHeader>
        <PanelBody>
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-7">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Horizon</div>
              <div className="mt-2">
                <SegmentedControl
                  ariaLabel="Horizon"
                  value={horizon.hours}
                  onChange={(h) => setHorizon(horizons.find((x) => x.hours === Number(h)) ?? horizons[4])}
                  options={horizons.map((h) => ({ value: h.hours, label: h.label }))}
                />
              </div>
            </div>
            <div className="col-span-5">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Variable</div>
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => setVariable('temperature')}
                  className={cn(
                    'h-9 px-3 rounded-md border border-border text-[13px] bg-panel2 hover:bg-panel2/80',
                    variable === 'temperature' && 'border-accent/30 bg-accent/15',
                  )}
                >
                  Temperature
                </button>
                <button
                  onClick={() => setVariable('wind')}
                  className={cn(
                    'h-9 px-3 rounded-md border border-border text-[13px] bg-panel2 hover:bg-panel2/80',
                    variable === 'wind' && 'border-accent/30 bg-accent/15',
                  )}
                >
                  Wind
                </button>
                <button
                  onClick={() => setVariable('visibility')}
                  className={cn(
                    'h-9 px-3 rounded-md border border-border text-[13px] bg-panel2 hover:bg-panel2/80',
                    variable === 'visibility' && 'border-accent/30 bg-accent/15',
                  )}
                >
                  Visibility
                </button>
              </div>
            </div>
          </div>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader className="flex items-center justify-between gap-6">
          <div>
            <PanelTitle>Forecast chart</PanelTitle>
            <div className="text-[12px] text-muted mt-0.5">
              {airport} • {compareEnabled ? 'COMPARE' : (mode as ForecastSource).toUpperCase()} • {horizon.label}
            </div>
          </div>
          <div className="text-[12px] text-muted whitespace-nowrap">Generated {generated ?? '—'}</div>
        </PanelHeader>
        <PanelBody>
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-9">
              <LegendRow items={legend} />
              <div className="mt-3">
                {active.isLoading && !compareEnabled ? (
                  <div className="text-[12px] text-muted">Loading…</div>
                ) : compareEnabled && (model.isLoading || api.isLoading) ? (
                  <div className="text-[12px] text-muted">Loading…</div>
                ) : (
                  <TimeseriesChart data={chartData} lines={lines} height={360} />
                )}
              </div>
            </div>
            <div className="col-span-3 space-y-3">
              <Metric label="Samples" value={summary.n ? summary.n.toLocaleString() : '—'} sub="Points in series" />
              <Metric
                label="High / Low"
                value={summary.hi == null || summary.lo == null ? '—' : `${Math.round(summary.hi)} / ${Math.round(summary.lo)}`}
                unit="°C"
                sub={compareEnabled ? 'Model (reference)' : 'Active source'}
              />
              <Metric label="Wind max" value={summary.windMax == null ? '—' : Math.round(summary.windMax)} unit="kt" />
              <Metric label="Precip total" value={summary.precipSum == null ? '—' : summary.precipSum.toFixed(1)} unit="mm" />
            </div>
          </div>
        </PanelBody>
      </Panel>
    </div>
  )
}

function mergeByTimestamp(modelPoints: TimeseriesPoint[], apiPoints: TimeseriesPoint[]) {
  const byTs = new Map<string, any>()

  for (const p of modelPoints) {
    const row = byTs.get(p.tsUtc) ?? { tsUtc: p.tsUtc }
    row.temperature_model = p.temperatureC ?? null
    row.wind_model = p.windSpeedKt ?? null
    row.vis_model = p.visibilityM ?? null
    byTs.set(p.tsUtc, row)
  }

  for (const p of apiPoints) {
    const row = byTs.get(p.tsUtc) ?? { tsUtc: p.tsUtc }
    row.temperature_api = p.temperatureC ?? null
    row.wind_api = p.windSpeedKt ?? null
    row.vis_api = p.visibilityM ?? null
    byTs.set(p.tsUtc, row)
  }

  return Array.from(byTs.values()).sort((a, b) => String(a.tsUtc).localeCompare(String(b.tsUtc)))
}
