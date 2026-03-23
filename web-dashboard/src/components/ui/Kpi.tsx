import { cn } from '../../lib/cn'

export function Kpi({
  label,
  value,
  unit,
  subtle,
  className,
}: {
  label: string
  value: string
  unit?: string
  subtle?: string
  className?: string
}) {
  return (
    <div className={cn('rounded-md border border-border bg-panel2 px-3 py-3', className)}>
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <div className="text-[20px] font-semibold leading-none">{value}</div>
        {unit ? <div className="text-[12px] text-muted">{unit}</div> : null}
      </div>
      {subtle ? <div className="mt-1 text-[12px] text-muted">{subtle}</div> : null}
    </div>
  )
}

