import { useMemo } from 'react'
import { useAppPreferences } from '../state/preferences'
import { useAlerts, useForecast } from '../api/queries'
import { useAirportBriefing, useMultiAirportBriefings } from '../api/briefingQueries'
import { CurrentWeatherHero } from '../components/dashboard/CurrentWeatherHero'
import { MultiAirportStrip } from '../components/dashboard/MultiAirportStrip'
import { TrendPanel } from '../components/dashboard/TrendPanel'
import { FlightOverlayControls } from '../components/dashboard/FlightOverlayControls'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '../components/ui/Panel'
import { Metric } from '../components/ui/Metric'
import type { SeriesKey } from '../components/charts/TimeseriesChart'
import { formatNumber } from '../lib/format'

export function DashboardPage() {
  const { airport, setAirport } = useAppPreferences()

  const briefing = useAirportBriefing(airport as any)
  const multi = useMultiAirportBriefings(['HRYR', 'HRZA', 'HRYG', 'HRYH', 'NYAB'] as any)
  const model72 = useForecast(airport as any, 'model', 72)
  const alerts = useAlerts(airport as any)

  const stripItems = useMemo(() => multi.map((q) => q.data).filter(Boolean) as any[], [multi])

  const rightRail = useMemo(() => {
    const points = model72.data?.points ?? []
    const temps = points.map((p) => p.temperatureC).filter((x): x is number => typeof x === 'number')
    const winds = points.map((p) => p.windSpeedKt).filter((x): x is number => typeof x === 'number')
    const prec = points.map((p) => p.precipMm).filter((x): x is number => typeof x === 'number')

    const hi = temps.length ? Math.max(...temps) : null
    const lo = temps.length ? Math.min(...temps) : null
    const windMax = winds.length ? Math.max(...winds) : null
    const precipSum = prec.length ? prec.reduce((a, c) => a + c, 0) : null

    return { hi, lo, windMax, precipSum }
  }, [model72.data])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 space-y-4">
          {briefing.isLoading ? (
            <Panel>
              <PanelBody>
                <div className="text-[12px] text-muted">Loading…</div>
              </PanelBody>
            </Panel>
          ) : briefing.data ? (
            <CurrentWeatherHero briefing={briefing.data} />
          ) : (
            <Panel>
              <PanelBody>
                <div className="text-[12px] text-muted">No data.</div>
              </PanelBody>
            </Panel>
          )}

          {stripItems.length ? (
            <MultiAirportStrip items={stripItems} active={airport} onSelect={setAirport as any} />
          ) : null}
        </div>

        <div className="col-span-4 space-y-4">
          <Panel>
            <PanelHeader>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <PanelTitle>Intensity & indices</PanelTitle>
                  <div className="text-[12px] text-muted mt-0.5">Operational context (OWM + model)</div>
                </div>
                <div className="text-[12px] text-muted whitespace-nowrap">
                  {briefing.data ? `Observed ${briefing.data.observedAtUtc}` : '—'}
                </div>
              </div>
            </PanelHeader>
            <PanelBody>
              <div className="grid grid-cols-2 gap-3">
                <Metric
                  label="Humidity"
                  value={briefing.data?.humidityPct == null ? '—' : `${Math.round(briefing.data.humidityPct)}%`}
                  sub="OpenWeather"
                />
                <Metric
                  label="Clouds"
                  value={briefing.data?.cloudsPct == null ? '—' : `${Math.round(briefing.data.cloudsPct)}%`}
                  sub="OpenWeather"
                />
                <Metric
                  label="High / Low (72h)"
                  value={
                    rightRail.hi == null || rightRail.lo == null
                      ? '—'
                      : `${Math.round(rightRail.hi)}° / ${Math.round(rightRail.lo)}°`
                  }
                  sub="Model"
                />
                <Metric
                  label="Wind max (72h)"
                  value={rightRail.windMax == null ? '—' : `${Math.round(rightRail.windMax)} kt`}
                  sub="Model"
                />
                <Metric
                  label="Precip (72h)"
                  value={rightRail.precipSum == null ? '—' : `${formatNumber(rightRail.precipSum)} mm`}
                  sub="Model/API mix"
                />
                <Metric label="UV index" value="—" sub="Not in OWM free v2.5" />
              </div>
            </PanelBody>
          </Panel>

          <Panel variant="subtle">
            <PanelHeader>
              <PanelTitle>Alerts</PanelTitle>
            </PanelHeader>
            <PanelBody>
              {alerts.isLoading ? (
                <div className="text-[12px] text-muted">Loading…</div>
              ) : alerts.data?.length ? (
                <div className="space-y-2">
                  {alerts.data.slice(0, 4).map((a) => (
                    <div key={a.id} className="rounded-md border border-border bg-panel2 px-3 py-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-[13px] font-medium">{a.title}</div>
                        <div className="text-[11px] font-mono text-muted">{a.level.toUpperCase()}</div>
                      </div>
                      {a.detail ? <div className="mt-0.5 text-[12px] text-muted">{a.detail}</div> : null}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[12px] text-muted">No active alerts.</div>
              )}
            </PanelBody>
          </Panel>

          <FlightOverlayControls />
        </div>
      </div>

      <TrendPanel
        title="Forecast trends (model)"
        subtitle={model72.data ? `Generated ${model72.data.generatedAtUtc}` : '—'}
        points={model72.data?.points ?? []}
        series={['temperatureC', 'windSpeedKt', 'visibilityM'] satisfies SeriesKey[]}
        legend={[
          { label: 'Temperature', swatch: 'rgb(var(--accent))', right: '°C' },
          { label: 'Wind', swatch: 'rgb(var(--blue))', right: 'kt' },
          { label: 'Visibility', swatch: 'rgb(var(--green))', right: 'm' },
        ]}
      />
    </div>
  )
}

