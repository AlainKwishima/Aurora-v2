import { NavLink } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { BarChart3, Gauge, LineChart, FileText, Map } from 'lucide-react'

const items = [
  { to: '/dashboard', label: 'Dashboard', icon: Gauge },
  { to: '/forecast', label: 'Forecast', icon: LineChart },
  { to: '/map', label: 'Map', icon: Map },
  { to: '/analysis', label: 'Backtesting', icon: BarChart3 },
  { to: '/reports', label: 'Reports', icon: FileText },
] as const

export function SidebarNav() {
  return (
    <div className="h-full flex flex-col">
      <div className="px-4 pt-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] tracking-[0.18em] uppercase text-muted">WeatherAI</div>
            <div className="mt-1 text-[15px] font-semibold leading-tight">Aviation Console</div>
            <div className="mt-1 text-[12px] text-muted truncate">Rwanda airport forecasting</div>
          </div>
          <div className="text-[11px] text-muted font-mono whitespace-nowrap">CAT</div>
        </div>
      </div>

      <div className="px-3 py-2">
        <div className="px-2 pb-2 text-[11px] uppercase tracking-[0.18em] text-muted">Operations</div>
        <nav className="space-y-1">
          {items.map((it) => {
            const Icon = it.icon
            return (
              <NavLink
                key={it.to}
                to={it.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] leading-none',
                    'text-muted hover:text-text hover:bg-panel2/60',
                    isActive && 'text-text bg-panel2 shadow-panel',
                  )
                }
              >
                <Icon size={16} className="opacity-90" />
                <span>{it.label}</span>
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="mt-auto px-4 py-4 border-t border-border">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted">Sources</div>
        <div className="mt-2 space-y-1 text-[12px] text-muted">
          <div className="flex items-center justify-between gap-3">
            <span>METAR</span>
            <span className="font-mono">NOAA</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Forecast</span>
            <span className="font-mono">WWO</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Layers</span>
            <span className="font-mono">OWM</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Flights</span>
            <span className="font-mono">OpenSky</span>
          </div>
        </div>
      </div>
    </div>
  )
}
