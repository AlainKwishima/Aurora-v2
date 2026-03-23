import { useMemo } from 'react'
import { useAppPreferences } from '../state/preferences'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '../components/ui/Panel'
import { SectionHeader } from '../components/ui/SectionHeader'
import { Button } from '../components/ui/Button'

export function ReportsPage() {
  const { airport } = useAppPreferences()

  const items = useMemo(
    () => [
      {
        title: 'Operational summary',
        detail: 'Current conditions, flight category, alerts, and a 24–72h outlook.',
      },
      {
        title: 'Forecast skill',
        detail: 'Backtest metrics by horizon plus flight-category confusion matrix (macro F1).',
      },
      {
        title: 'Map snapshot',
        detail: 'Selected overlay layers, stations, and flight positions (time-stamped).',
      },
    ],
    [],
  )

  const mock = (import.meta.env.VITE_USE_MOCK as string | undefined) !== 'false'
  const baseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? null

  return (
    <div className="space-y-6">
      <Panel>
        <PanelHeader>
          <SectionHeader
            title="Reports & export"
            subtitle={`${airport} • Desktop-first exports for operators`}
            right={
              <div className="flex items-center gap-2">
                <Button onClick={() => alert('Export PNG: integrate backend endpoint')} variant="secondary">
                  Export PNG
                </Button>
                <Button onClick={() => alert('Export CSV: integrate backend endpoint')} variant="secondary">
                  Export CSV
                </Button>
                <Button onClick={() => alert('Export PDF: integrate backend endpoint')} variant="primary">
                  Export PDF
                </Button>
              </div>
            }
          />
        </PanelHeader>
        <PanelBody>
          <div className="grid grid-cols-3 gap-4">
            {items.map((it) => (
              <div key={it.title} className="rounded-md border border-border bg-panel2 px-4 py-4">
                <div className="text-[13px] font-semibold">{it.title}</div>
                <div className="mt-1 text-[12px] text-muted">{it.detail}</div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-12 gap-6">
            <div className="col-span-7">
              <Panel variant="subtle">
                <PanelHeader>
                  <PanelTitle>Included sections</PanelTitle>
                </PanelHeader>
                <PanelBody>
                  <Checklist
                    items={[
                      'Airport header + timestamps (UTC)',
                      'Current METAR truth + flight rules',
                      'Operator alerts',
                      'Forecast charts (model + API)',
                      'Backtest metrics + confusion matrix',
                    ]}
                  />
                </PanelBody>
              </Panel>
            </div>
            <div className="col-span-5">
              <Panel variant="subtle">
                <PanelHeader>
                  <PanelTitle>Integration status</PanelTitle>
                </PanelHeader>
                <PanelBody>
                  <div className="text-[12px] text-muted">
                    UI mode: <span className="font-mono text-text/90">{mock ? 'MOCK' : 'LIVE'}</span>
                  </div>
                  <div className="mt-2 text-[12px] text-muted">
                    API base:{' '}
                    <span className="font-mono text-text/90">{baseUrl ?? '—'}</span>
                  </div>
                  <div className="mt-4 rounded-md border border-border bg-bg/40 px-3 py-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Next step</div>
                    <div className="mt-1 text-[12px] text-muted">
                      Wire export buttons to backend endpoints (e.g. `/reports/pdf`, `/reports/csv`) and return signed download URLs.
                    </div>
                  </div>
                </PanelBody>
              </Panel>
            </div>
          </div>
        </PanelBody>
      </Panel>
    </div>
  )
}

function Checklist({ items }: { items: string[] }) {
  return (
    <div className="space-y-2">
      {items.map((t) => (
        <div key={t} className="flex items-start gap-2 text-[13px]">
          <span className="mt-[3px] h-4 w-4 rounded-sm border border-border bg-panel2" aria-hidden="true" />
          <span className="text-text/90">{t}</span>
        </div>
      ))}
    </div>
  )
}

