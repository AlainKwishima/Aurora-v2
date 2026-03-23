import type { Alert } from '../../api/types'
import { cn } from '../../lib/cn'

function levelTone(level: Alert['level']) {
  if (level === 'warning') return 'border-red/40 bg-red/10'
  if (level === 'advisory') return 'border-amber/40 bg-amber/10'
  return 'border-border bg-panel2'
}

export function AlertList({ alerts }: { alerts: Alert[] }) {
  return (
    <div className="space-y-2">
      {alerts.map((a) => (
        <div
          key={a.id}
          className={cn('rounded-md border px-3 py-2', levelTone(a.level))}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="text-[13px] font-semibold">{a.title}</div>
            <div className="text-[11px] text-muted uppercase tracking-[0.14em]">
              {a.level}
            </div>
          </div>
          {a.detail ? <div className="text-[12px] text-muted mt-1">{a.detail}</div> : null}
        </div>
      ))}
    </div>
  )
}

