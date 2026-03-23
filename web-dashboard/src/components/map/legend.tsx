export function MapLegend() {
  return (
    <div className="rounded-md border border-border bg-panel/95 px-3 py-2 shadow-panel">
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Legend</div>
      <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgb(var(--accent))' }} />
          <span className="text-text/90">Airport station</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgb(var(--text))' }} />
          <span className="text-text/90">Flight</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(124,156,255,0.55)' }} />
          <span className="text-text/90">Clouds</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(230,170,80,0.55)' }} />
          <span className="text-text/90">Precip</span>
        </div>
      </div>
    </div>
  )
}

