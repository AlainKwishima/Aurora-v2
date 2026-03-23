export function LegendRow({
  items,
}: {
  items: Array<{ label: string; swatch: string; right?: string }>
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-muted">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: it.swatch }} />
          <span className="text-text/90">{it.label}</span>
          {it.right ? <span className="text-muted">{it.right}</span> : null}
        </div>
      ))}
    </div>
  )
}

