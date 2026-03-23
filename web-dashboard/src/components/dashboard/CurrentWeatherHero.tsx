import { useMemo } from 'react'
import { Panel } from '../ui/Panel'
import { FlightRulesBadge } from '../ops/FlightRulesBadge'
import { cn } from '../../lib/cn'
import type { AirportBriefing } from '../../api/briefing'

/**
 * Hero panel inspired by the reference image’s hierarchy:
 * - Condition label + large temperature
 * - Flight category prominently surfaced
 * - Secondary METAR metrics in a compact strip
 *
 * Note: background treatment stays subtle (no flashy gradients/animations).
 */
export function CurrentWeatherHero({ briefing }: { briefing: AirportBriefing }) {
  const subtitle = useMemo(() => {
    const parts: string[] = []
    if (briefing.conditionDetail) parts.push(briefing.conditionDetail)
    if (briefing.humidityPct != null) parts.push(`Humidity ${Math.round(briefing.humidityPct)}%`)
    if (briefing.cloudsPct != null) parts.push(`Clouds ${Math.round(briefing.cloudsPct)}%`)
    return parts.join(' • ')
  }, [briefing.conditionDetail, briefing.humidityPct, briefing.cloudsPct])

  return (
    <Panel className="relative overflow-hidden">
      <div
        className={cn(
          'absolute inset-0',
          'bg-[radial-gradient(1200px_600px_at_28%_35%,rgba(124,156,255,0.22),transparent_55%),radial-gradient(900px_500px_at_82%_30%,rgba(230,170,80,0.12),transparent_55%)]',
        )}
        aria-hidden="true"
      />
      <div className="absolute inset-0 opacity-[0.06] bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2248%22%20height%3D%2248%22%20viewBox%3D%220%200%2048%2048%22%3E%3Cg%20fill%3D%22%23ffffff%22%20fill-opacity%3D%220.16%22%3E%3Ccircle%20cx%3D%2210%22%20cy%3D%2212%22%20r%3D%221%22/%3E%3Ccircle%20cx%3D%2227%22%20cy%3D%2222%22%20r%3D%221%22/%3E%3Ccircle%20cx%3D%2239%22%20cy%3D%2216%22%20r%3D%221%22/%3E%3Ccircle%20cx%3D%2218%22%20cy%3D%2236%22%20r%3D%221%22/%3E%3C/g%3E%3C/svg%3E')] pointer-events-none" />

      <div className="relative p-6">
        <div className="flex items-start justify-between gap-8">
          <div className="min-w-0">
            <div className="text-[12px] uppercase tracking-[0.14em] text-muted">
              {briefing.airport} • {briefing.city}
            </div>
            <div className="mt-2 text-[34px] leading-tight font-semibold">{briefing.conditionLabel}</div>
            {subtitle ? <div className="mt-1 text-[13px] text-muted">{subtitle}</div> : null}
          </div>

          <div className="text-right">
            <div className="flex items-center justify-end gap-2">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Flight category</div>
              <FlightRulesBadge rules={briefing.flightRules} />
            </div>
            <div className="mt-2 text-[56px] leading-none font-semibold tabular-nums">
              {briefing.temperatureC == null ? '—' : `${Math.round(briefing.temperatureC)}`}
              <span className="text-[22px] align-top text-muted">°C</span>
            </div>
            <div className="mt-2 text-[12px] text-muted">Observed {briefing.observedAtUtc}</div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-4 gap-3">
          <HeroMetric label="Wind">
            {briefing.windSpeedKt == null ? '—' : `${Math.round(briefing.windSpeedKt)} kt`}
            {briefing.windDirDeg == null ? '' : ` @ ${Math.round(briefing.windDirDeg)}°`}
          </HeroMetric>
          <HeroMetric label="Visibility">
            {briefing.visibilityM == null ? '—' : `${Math.round(briefing.visibilityM)} m`}
          </HeroMetric>
          <HeroMetric label="Ceiling">
            {briefing.ceilingFtAgl == null ? '—' : `${Math.round(briefing.ceilingFtAgl)} ft`}
          </HeroMetric>
          <HeroMetric label="QNH">
            {briefing.pressureHpa == null ? '—' : `${Math.round(briefing.pressureHpa)} hPa`}
          </HeroMetric>
        </div>
      </div>
    </Panel>
  )
}

function HeroMetric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-border bg-panel2/70 px-3 py-3">
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted">{label}</div>
      <div className="mt-1 text-[14px] font-semibold text-text/90 tabular-nums">{children}</div>
    </div>
  )
}

