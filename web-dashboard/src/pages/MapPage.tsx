import { WeatherFlightMap } from '../components/map/WeatherFlightMap'

export function MapPage() {
  // Full-bleed operational view (map is the product here).
  // AppShell provides padding; we intentionally negate it for this screen.
  return (
    <div className="-mx-6 -my-6 h-[calc(100vh-68px)]">
      <WeatherFlightMap />
    </div>
  )
}

