import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { useCurrentConditions } from '../../api/queries'
import { useAppPreferences } from '../../state/preferences'
import { AirportSelect } from '../../components/controls/AirportSelect'
import { Pill } from '../../components/ui/Pill'
import { Button } from '../../components/ui/Button'
import { USE_MOCK } from '../../api/config'

const titles: Record<string, string> = {
  '/dashboard': 'Operational Overview',
  '/forecast': 'Forecast Workbench',
  '/map': 'Map Overlay',
  '/analysis': 'Backtesting & Skill',
  '/reports': 'Reports & Export',
}

export function TopBar() {
  const location = useLocation()
  const { airport, theme, setTheme } = useAppPreferences()
  const current = useCurrentConditions(airport as any)

  const title = useMemo(() => titles[location.pathname] ?? 'WeatherAI', [location.pathname])

  const online = typeof navigator !== 'undefined' ? navigator.onLine : true
  const observed = current.data?.observedAtUtc ?? null

  return (
    <div className="h-[68px] border-b border-border bg-bg/70 backdrop-blur supports-[backdrop-filter]:bg-bg/50">
      <div className="h-full px-6 flex items-center justify-between gap-6">
        <div className="min-w-0">
          <div className="flex items-baseline gap-3 min-w-0">
            <div className="text-[16px] font-semibold truncate">{title}</div>
            <div className="hidden lg:flex items-center gap-2 text-[12px] text-muted whitespace-nowrap">
              <span>Rwanda</span>
              <span className="opacity-60">•</span>
              <span>CAT (UTC+2)</span>
              <span className="opacity-60">•</span>
              <span>UTC data</span>
            </div>
          </div>
          <div className="mt-0.5 flex items-center gap-3 text-[12px] text-muted">
            <StatusDot tone={online ? 'ok' : 'warn'} />
            <span>{online ? 'Online' : 'Offline'}</span>
            <span className="opacity-60">•</span>
            <span>{USE_MOCK ? 'Backend: Mock' : 'Backend: Live'}</span>
            <span className="opacity-60">•</span>
            <span>Observed: {observed ?? '—'}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Pill label="Airport" value={airport} />
          <AirportSelect />
          <Button
            variant="ghost"
            size="md"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle theme"
            title="Toggle theme"
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function StatusDot({ tone }: { tone: 'ok' | 'warn' }) {
  return <span className={'inline-block h-2 w-2 rounded-full ' + (tone === 'ok' ? 'bg-green/80' : 'bg-amber/90')} />
}
