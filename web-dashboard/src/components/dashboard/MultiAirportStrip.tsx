import { Badge } from '../ui/Badge'
import { cn } from '../../lib/cn'
import type { AirportBriefing } from '../../api/briefing'

/**
 * Multi-airport strip:
 * dense, consistent tiles for rapid scanning across Rwanda stations.
 */
export function MultiAirportStrip({
  items,
  active,
  onSelect,
}: {
  items: AirportBriefing[]
  active: string
  onSelect: (icao: any) => void
}) {
  return (
    <div className="grid grid-cols-5 gap-3">
      {items.map((b) => (
        <button
          key={b.airport}
          onClick={() => onSelect(b.airport)}
          className={cn(
            'text-left rounded-lg border border-border bg-panel shadow-panel px-4 py-3 hover:bg-panel2/40',
            b.airport === active && 'border-accent/40 bg-accent/10',
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">{b.airport}</div>
              <div className="mt-1 text-[13px] font-semibold truncate">{b.city}</div>
            </div>
            <Badge
              tone={
                b.flightRules === 'VFR'
                  ? 'vfr'
                  : b.flightRules === 'MVFR'
                    ? 'mvfr'
                    : b.flightRules === 'IFR'
                      ? 'ifr'
                      : b.flightRules === 'LIFR'
                        ? 'lifr'
                        : 'neutral'
              }
            >
              {b.flightRules}
            </Badge>
          </div>
          <div className="mt-3 flex items-end justify-between">
            <div className="text-[22px] font-semibold leading-none tabular-nums">
              {b.temperatureC == null ? '—' : Math.round(b.temperatureC)}
              <span className="text-[12px] text-muted align-top">°C</span>
            </div>
            <div className="text-[12px] text-muted tabular-nums">
              {b.windSpeedKt == null ? '—' : `${Math.round(b.windSpeedKt)} kt`}
            </div>
          </div>
        </button>
      ))}
    </div>
  )
}

