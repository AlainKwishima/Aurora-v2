import * as React from 'react'
import { cn } from '../../lib/cn'

export function Metric({
  label,
  value,
  unit,
  sub,
  className,
}: {
  label: string
  value: React.ReactNode
  unit?: string
  sub?: string
  className?: string
}) {
  return (
    <div className={cn('rounded-md border border-border bg-panel2 px-3 py-3', className)}>
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted">{label}</div>
      <div className="mt-1 flex items-baseline gap-1 tabular-nums">
        <div className="text-[18px] font-semibold leading-none">{value}</div>
        {unit ? <div className="text-[12px] text-muted">{unit}</div> : null}
      </div>
      {sub ? <div className="mt-1 text-[12px] text-muted">{sub}</div> : null}
    </div>
  )
}

