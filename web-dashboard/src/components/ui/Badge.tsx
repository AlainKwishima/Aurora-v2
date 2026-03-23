import { cn } from '../../lib/cn'

export type BadgeTone = 'neutral' | 'vfr' | 'mvfr' | 'ifr' | 'lifr'

const toneClass: Record<BadgeTone, string> = {
  neutral: 'border-border bg-panel2 text-text',
  vfr: 'border-green/40 bg-green/15 text-text',
  mvfr: 'border-blue/40 bg-blue/15 text-text',
  ifr: 'border-amber/45 bg-amber/15 text-text',
  lifr: 'border-red/45 bg-red/15 text-text',
}

export function Badge({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-1 text-[12px] font-semibold tracking-wide',
        toneClass[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

