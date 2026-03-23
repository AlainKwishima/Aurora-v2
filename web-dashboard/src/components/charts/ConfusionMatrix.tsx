import { cn } from '../../lib/cn'
import type { ConfusionMatrix as ConfusionMatrixType } from '../../api/types'

function cellTone(value: number, max: number) {
  if (max <= 0) return 'bg-panel2'
  const a = Math.min(0.55, 0.08 + (value / max) * 0.45)
  return `bg-accent/${Math.round(a * 100)}`
}

export function ConfusionMatrix({ matrix }: { matrix: ConfusionMatrixType }) {
  const { labels, counts } = matrix
  const flat = counts.flat()
  const max = Math.max(...flat, 0)
  return (
    <div className="overflow-auto">
      <div className="min-w-[520px] grid grid-cols-[140px_repeat(4,minmax(0,1fr))] gap-2">
        <div />
        {labels.map((l) => (
          <div key={l} className="text-[12px] text-muted uppercase tracking-[0.14em] px-2">
            Pred {l}
          </div>
        ))}
        {labels.map((row, i) => (
          <div key={`row-${row}`} className="contents">
            <div className="text-[12px] text-muted uppercase tracking-[0.14em] px-2 py-2">
              True {row}
            </div>
            {labels.map((col, j) => {
              const v = counts[i]?.[j] ?? 0
              return (
                <div
                  key={`${row}-${col}`}
                  className={cn('rounded-md border border-border px-3 py-3', cellTone(v, max))}
                >
                  <div className="text-[14px] font-semibold">{v.toLocaleString()}</div>
                  <div className="text-[11px] text-muted">count</div>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
