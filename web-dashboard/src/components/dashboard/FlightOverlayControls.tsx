import { Link } from 'react-router-dom'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '../ui/Panel'
import { cn } from '../../lib/cn'

/**
 * Control panel that mirrors map toggles at a high level.
 * We keep it simple here and direct operators to the Map view for details.
 */
export function FlightOverlayControls() {
  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Overlays</PanelTitle>
      </PanelHeader>
      <PanelBody>
        <div className="text-[12px] text-muted">
          Flights and weather layers are available in the map view. Use these controls for quick access.
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <QuickAction title="Open map" detail="Flights + layers + station popups" to="/map" />
          <QuickAction title="Forecast workbench" detail="Model vs API comparison" to="/forecast" />
        </div>
      </PanelBody>
    </Panel>
  )
}

function QuickAction({ title, detail, to }: { title: string; detail: string; to: string }) {
  return (
    <Link
      to={to}
      className={cn(
        'rounded-md border border-border bg-panel2 px-3 py-3 hover:bg-panel2/80',
        'block',
      )}
    >
      <div className="text-[13px] font-semibold">{title}</div>
      <div className="mt-1 text-[12px] text-muted">{detail}</div>
    </Link>
  )
}
