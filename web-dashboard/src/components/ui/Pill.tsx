import { cn } from '../../lib/cn'

export function Pill({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-md border border-border bg-panel2 px-2.5 h-9',
        className,
      )}
    >
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted">{label}</div>
      <div className="text-[13px] font-semibold">{value}</div>
    </div>
  )
}

