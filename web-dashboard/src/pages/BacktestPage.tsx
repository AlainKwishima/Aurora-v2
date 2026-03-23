import { useMemo, useState } from 'react'
import { useBacktestSummary } from '../api/queries'
import { useAppPreferences } from '../state/preferences'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '../components/ui/Panel'
import { SectionHeader } from '../components/ui/SectionHeader'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { Metric } from '../components/ui/Metric'
import { ConfusionMatrix } from '../components/charts/ConfusionMatrix'
import { formatNumber } from '../lib/format'

const horizons = [1, 3, 6, 12, 24, 48, 72] as const

export function BacktestPage() {
  const { airport } = useAppPreferences()
  const summary = useBacktestSummary(airport as any)
  const [horizon, setHorizon] = useState<(typeof horizons)[number]>(24)

  const regRows = useMemo(() => {
    const s = summary.data
    if (!s) return []
    return s.regression.filter((r) => r.horizonHours === horizon)
  }, [summary.data, horizon])

  const cls = useMemo(() => {
    const s = summary.data
    if (!s) return null
    return s.classification.find((c) => c.horizonHours === horizon) ?? null
  }, [summary.data, horizon])

  const headline = useMemo(() => {
    if (!summary.data || !cls) return null
    return {
      accuracyPct: cls.accuracy * 100,
      f1Pct: cls.f1 * 100,
      n: cls.n,
    }
  }, [cls, summary.data])

  return (
    <div className="space-y-6">
      <Panel>
        <PanelHeader>
          <SectionHeader
            title="Backtesting & skill"
            subtitle="Rolling walk-forward backtest computed on backend. Use horizon selector to filter metrics."
            right={
              <SegmentedControl
                ariaLabel="Backtest horizon"
                value={horizon}
                onChange={(v) => setHorizon(Number(v) as any)}
                options={horizons.map((h) => ({ value: h, label: `${h}h` }))}
              />
            }
          />
        </PanelHeader>
        <PanelBody>
          {summary.isLoading ? (
            <div className="text-[12px] text-muted">Loading…</div>
          ) : summary.isError ? (
            <div className="rounded-md border border-border bg-panel2 px-4 py-3">
              <div className="text-[13px] font-semibold">Backtest unavailable</div>
              <div className="mt-1 text-[12px] text-muted">
                {airport === 'NYAB'
                  ? 'Nyabihu is a non-airport site (no METAR/ISD station). Backtesting requires hourly truth.'
                  : 'The backend did not return a backtest summary.'}
              </div>
            </div>
          ) : summary.data ? (
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-7">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-[12px] text-muted">
                    {summary.data.trainYears} train • {summary.data.valYears} val • {summary.data.testYears} test
                  </div>
                  <div className="text-[12px] text-muted">Generated {summary.data.generatedAtUtc}</div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  <Metric label="Accuracy" value={headline ? `${headline.accuracyPct.toFixed(1)}%` : '—'} sub="Flight rules" />
                  <Metric label="Macro F1" value={headline ? `${headline.f1Pct.toFixed(1)}%` : '—'} sub="Worst-of rule" />
                  <Metric label="Samples" value={headline ? headline.n.toLocaleString() : '—'} sub="Horizon filtered" />
                </div>

                <div className="mt-5 overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-left text-[13px]">
                    <thead className="bg-panel2 text-muted text-[11px] uppercase tracking-[0.14em]">
                      <tr>
                        <th className="px-3 py-2 font-medium">Target</th>
                        <th className="px-3 py-2 font-medium">MAE</th>
                        <th className="px-3 py-2 font-medium">RMSE</th>
                        <th className="px-3 py-2 font-medium">MAPE</th>
                        <th className="px-3 py-2 font-medium">N</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {regRows.map((r) => (
                        <tr key={r.target} className="bg-panel">
                          <td className="px-3 py-2 font-mono text-[12px]">{r.target}</td>
                          <td className="px-3 py-2">{formatNumber(r.mae)}</td>
                          <td className="px-3 py-2">{formatNumber(r.rmse)}</td>
                          <td className="px-3 py-2">{formatNumber(r.mapePct)}%</td>
                          <td className="px-3 py-2 text-muted">{r.n.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="col-span-5">
                <Panel variant="subtle">
                  <PanelHeader className="flex items-center justify-between">
                    <PanelTitle>Flight category confusion matrix</PanelTitle>
                    <div className="text-[12px] text-muted">{horizon}h</div>
                  </PanelHeader>
                  <PanelBody>
                    <ConfusionMatrix matrix={summary.data.confusion} />
                    <div className="mt-3 text-[12px] text-muted">
                      Rows = actual, columns = predicted. Categories computed from visibility + ceiling using ICAO thresholds.
                    </div>
                  </PanelBody>
                </Panel>
              </div>
            </div>
          ) : (
            <div className="text-[12px] text-muted">No data.</div>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}

