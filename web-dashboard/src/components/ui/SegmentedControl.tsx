import { cn } from '../../lib/cn'

export type SegmentOption<T extends string | number> = {
  value: T
  label: string
}

export function SegmentedControl<T extends string | number>({
  value,
  options,
  onChange,
  className,
  ariaLabel,
}: {
  value: T
  options: Array<SegmentOption<T>>
  onChange: (next: T) => void
  className?: string
  ariaLabel?: string
}) {
  return (
    <div
      className={cn(
        'inline-flex rounded-md border border-border bg-panel2 p-1',
        className,
      )}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              'h-8 px-3 rounded-[8px] text-[13px] font-medium',
              'text-muted hover:text-text',
              active && 'bg-accent/15 text-text border border-accent/25',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
