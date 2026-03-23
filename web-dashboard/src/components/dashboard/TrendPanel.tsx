import { Panel, PanelBody, PanelHeader, PanelTitle } from '../ui/Panel'
import { LegendRow } from '../charts/LegendRow'
import { TimeseriesChart } from '../charts/TimeseriesChart'
import type { SeriesKey } from '../charts/TimeseriesChart'
import type { TimeseriesPoint } from '../../api/types'

/**
 * Trend panel: dense line chart for scanning forecast direction.
 * Keeps operator-grade styling (muted grid, clear axes, no animation).
 */
export function TrendPanel({
  title,
  subtitle,
  points,
  series,
  legend,
}: {
  title: string
  subtitle?: string
  points: TimeseriesPoint[]
  series: SeriesKey[]
  legend: Array<{ label: string; swatch: string; right?: string }>
}) {
  return (
    <Panel>
      <PanelHeader className="flex items-center justify-between">
        <div>
          <PanelTitle>{title}</PanelTitle>
          {subtitle ? <div className="text-[12px] text-muted mt-0.5">{subtitle}</div> : null}
        </div>
      </PanelHeader>
      <PanelBody>
        <LegendRow items={legend} />
        <div className="mt-3">
          <TimeseriesChart data={points} series={series} height={300} />
        </div>
      </PanelBody>
    </Panel>
  )
}
