import { cn } from '../../lib/cn'

export function Toggle({
  checked,
  onCheckedChange,
  label,
  description,
  className,
}: {
  checked: boolean
  onCheckedChange: (next: boolean) => void
  label: string
  description?: string
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'w-full flex items-center justify-between gap-3 rounded-md border border-border bg-panel2 px-3 py-2',
        'hover:bg-panel2/80 text-left',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="text-[13px]">{label}</div>
        {description ? <div className="mt-0.5 text-[12px] text-muted">{description}</div> : null}
      </div>
      <div className={cn('h-5 w-9 rounded-full border border-border p-[2px]', checked ? 'bg-accent/25' : 'bg-bg/40')}>
        <div className={cn('h-4 w-4 rounded-full bg-text transition-transform', checked ? 'translate-x-4' : 'translate-x-0')} />
      </div>
    </button>
  )
}
