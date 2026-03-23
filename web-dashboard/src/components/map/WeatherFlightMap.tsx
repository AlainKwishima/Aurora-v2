import { useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, Marker, Pane, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import type { LatLngBounds } from 'leaflet'
import { Badge } from '../ui/Badge'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '../ui/Panel'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Toggle } from '../ui/Toggle'
import { cn } from '../../lib/cn'
import { aircraftDivIcon, airportIcon } from './icons'
import { MapLegend } from './legend'
import type { MapLayerToggle } from './types'
import { fetchFlights, fetchStations, owmTileUrl, type FlightState, type MetarStation } from './api'
import { useAppPreferences } from '../../state/preferences'
import { useCurrentConditions, useForecast } from '../../api/queries'
import type { ForecastSource } from '../../api/types'
import { API_BASE, USE_MOCK } from '../../api/config'

const RW_CENTER: [number, number] = [-1.95, 29.95]
const RW_ZOOM = 8

function boundsToParams(b: LatLngBounds) {
  const sw = b.getSouthWest()
  const ne = b.getNorthEast()
  return { lamin: sw.lat, lomin: sw.lng, lamax: ne.lat, lomax: ne.lng }
}

function useDebouncedBounds(ms: number) {
  const map = useMap()
  const [bounds, setBounds] = useState(() => map.getBounds())
  const t = useRef<number | null>(null)

  useMapEvents({
    moveend() {
      if (t.current) window.clearTimeout(t.current)
      t.current = window.setTimeout(() => setBounds(map.getBounds()), ms)
    },
    zoomend() {
      if (t.current) window.clearTimeout(t.current)
      t.current = window.setTimeout(() => setBounds(map.getBounds()), ms)
    },
  })

  return bounds
}

function StationsLayer({ airports, enabled }: { airports: Array<'HRYR' | 'HRZA' | 'HRYG' | 'HRYH' | 'NYAB'>; enabled: boolean }) {
  const [stations, setStations] = useState<MetarStation[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    let active = true
    setError(null)
    let timer: number | null = null
    const tick = () => {
      fetchStations(airports as any)
        .then((res) => {
          if (!active) return
          setStations(res.stations)
        })
        .catch((e) => {
          if (!active) return
          setError(String(e?.message ?? e))
        })
        .finally(() => {
          if (!active) return
          timer = window.setTimeout(tick, 5 * 60_000)
        })
    }
    tick()
    return () => {
      active = false
      if (timer) window.clearTimeout(timer)
    }
  }, [airports.join(','), enabled])

  if (!enabled) return null

  return (
    <>
      {stations.map((s) => (
        <Marker key={s.airport} position={[s.lat, s.lon]} icon={airportIcon}>
          <Popup>
            <div className="min-w-[280px]">
              <div className="flex items-center justify-between gap-3">
                <div className="text-[13px] font-semibold">
                  {s.airport} — {s.name}
                </div>
                <Badge
                  tone={
                    s.flightRules === 'VFR'
                      ? 'vfr'
                      : s.flightRules === 'MVFR'
                        ? 'mvfr'
                        : s.flightRules === 'IFR'
                          ? 'ifr'
                          : s.flightRules === 'LIFR'
                            ? 'lifr'
                            : 'neutral'
                  }
                >
                  {s.flightRules}
                </Badge>
              </div>
              <div className="mt-1 text-[11px] text-muted">Observed {s.observedAtUtc}</div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
                <div className="rounded-md border border-border bg-panel2 px-2 py-2">
                  <div className="text-muted text-[11px] uppercase tracking-[0.14em]">Wind</div>
                  <div className="mt-1 tabular-nums">
                    {s.windSpeedKt == null ? '—' : `${Math.round(s.windSpeedKt)} kt`}
                    {s.windDirDeg == null ? '' : ` @ ${Math.round(s.windDirDeg)}°`}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-panel2 px-2 py-2">
                  <div className="text-muted text-[11px] uppercase tracking-[0.14em]">Visibility</div>
                  <div className="mt-1 tabular-nums">{s.visibilityM == null ? '—' : `${Math.round(s.visibilityM)} m`}</div>
                </div>
                <div className="rounded-md border border-border bg-panel2 px-2 py-2">
                  <div className="text-muted text-[11px] uppercase tracking-[0.14em]">Ceiling</div>
                  <div className="mt-1 tabular-nums">{s.ceilingFtAgl == null ? '—' : `${Math.round(s.ceilingFtAgl)} ft`}</div>
                </div>
                <div className="rounded-md border border-border bg-panel2 px-2 py-2">
                  <div className="text-muted text-[11px] uppercase tracking-[0.14em]">Temp / QNH</div>
                  <div className="mt-1 tabular-nums">
                    {s.temperatureC == null ? '—' : `${s.temperatureC.toFixed(1)}°C`} •{' '}
                    {s.pressureHpa == null ? '—' : `${Math.round(s.pressureHpa)} hPa`}
                  </div>
                </div>
              </div>

              {s.rawMetar ? (
                <div className="mt-3 rounded-md border border-border bg-bg/30 px-2 py-2">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Raw</div>
                  <div className="mt-1 text-[12px] font-mono text-text/90 whitespace-pre-wrap break-words">{s.rawMetar}</div>
                </div>
              ) : null}

              {error ? <div className="mt-3 text-[12px] text-red/90">Stations error: {error}</div> : null}
            </div>
          </Popup>
        </Marker>
      ))}
    </>
  )
}

function FlightsLayer({ enabled, pollMs = 10_000 }: { enabled: boolean; pollMs?: number }) {
  const bounds = useDebouncedBounds(750)
  const [flights, setFlights] = useState<FlightState[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    let active = true
    setError(null)
    let timer: number | null = null
    const tick = () => {
      fetchFlights(boundsToParams(bounds))
        .then((res) => {
          if (!active) return
          setFlights(res.flights)
        })
        .catch((e) => {
          if (!active) return
          setError(String(e?.message ?? e))
        })
        .finally(() => {
          if (!active) return
          timer = window.setTimeout(tick, pollMs)
        })
    }
    tick()
    return () => {
      active = false
      if (timer) window.clearTimeout(timer)
    }
  }, [bounds.toBBoxString(), enabled, pollMs])

  if (!enabled) return null

  return (
    <>
      {flights
        .filter((f) => typeof f.latitude === 'number' && typeof f.longitude === 'number')
        .map((f) => (
          <Marker
            key={f.icao24}
            position={[f.latitude as number, f.longitude as number]}
            icon={aircraftDivIcon(f.trueTrackDeg ?? 0)}
          >
            <Popup>
              <div className="min-w-[260px]">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-[13px] font-semibold">{(f.callsign ?? f.icao24).toString().trim()}</div>
                  <div className="text-[11px] font-mono text-muted">{f.icao24}</div>
                </div>
                <div className="mt-1 text-[11px] text-muted">{f.originCountry ?? '—'}</div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
                  <div className="rounded-md border border-border bg-panel2 px-2 py-2">
                    <div className="text-muted text-[11px] uppercase tracking-[0.14em]">Altitude</div>
                    <div className="mt-1 tabular-nums">{f.geoAltitudeM == null ? '—' : `${Math.round(f.geoAltitudeM)} m`}</div>
                  </div>
                  <div className="rounded-md border border-border bg-panel2 px-2 py-2">
                    <div className="text-muted text-[11px] uppercase tracking-[0.14em]">Speed</div>
                    <div className="mt-1 tabular-nums">{f.velocityMps == null ? '—' : `${Math.round(f.velocityMps)} m/s`}</div>
                  </div>
                </div>
                {error ? <div className="mt-3 text-[12px] text-red/90">Flights error: {error}</div> : null}
              </div>
            </Popup>
          </Marker>
        ))}
    </>
  )
}

export function WeatherFlightMap() {
  const { airport } = useAppPreferences()

  const [layers, setLayers] = useState<MapLayerToggle>({
    flights: true,
    stations: true,
    clouds: true,
    precipitation: false,
    temperature: false,
    wind: false,
  })
  const [basemap, setBasemap] = useState<'satellite' | 'osm'>('satellite')

  const [forecastSource, setForecastSource] = useState<ForecastSource>('model')
  const [horizonHours, setHorizonHours] = useState<24 | 72 | 168>(72)
  const forecast = useForecast(airport as any, forecastSource, horizonHours)
  const current = useCurrentConditions(airport as any)

  const [timeIndex, setTimeIndex] = useState(0)

  useEffect(() => {
    setTimeIndex(0)
  }, [airport, forecastSource, horizonHours])

  const selectedPoint = useMemo(() => {
    const pts = forecast.data?.points ?? []
    return pts[Math.min(Math.max(0, timeIndex), Math.max(0, pts.length - 1))] ?? null
  }, [forecast.data?.points, timeIndex])

  return (
    <div className="relative h-full w-full">
      <MapContainer center={RW_CENTER} zoom={RW_ZOOM} className="h-full w-full" preferCanvas>
        {basemap === 'osm' ? (
          <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        ) : (
          <TileLayer
            attribution="Tiles &copy; Esri"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          />
        )}

        <Pane name="owm" style={{ zIndex: 350 }}>
          {layers.clouds ? <TileLayer url={owmTileUrl('clouds')} opacity={0.55} /> : null}
          {layers.precipitation ? <TileLayer url={owmTileUrl('precipitation')} opacity={0.55} /> : null}
          {layers.temperature ? <TileLayer url={owmTileUrl('temp')} opacity={0.45} /> : null}
          {layers.wind ? <TileLayer url={owmTileUrl('wind')} opacity={0.55} /> : null}
        </Pane>

        <StationsLayer enabled={layers.stations} airports={['HRYR', 'HRZA', 'HRYG', 'HRYH', 'NYAB']} />
        <FlightsLayer enabled={layers.flights} />
      </MapContainer>

      {/* Left dock: layers + legend */}
      <div className="absolute left-4 top-4 z-[1000] w-[330px]">
        <Panel>
          <PanelHeader>
            <PanelTitle>Overlays</PanelTitle>
          </PanelHeader>
          <PanelBody className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Basemap</div>
              <SegmentedControl
                ariaLabel="Basemap"
                value={basemap}
                onChange={(v) => setBasemap(v as any)}
                options={[
                  { value: 'satellite', label: 'Satellite' },
                  { value: 'osm', label: 'OSM' },
                ]}
              />
            </div>

            {!API_BASE || USE_MOCK ? (
              <div className="rounded-md border border-border bg-bg/40 px-3 py-3">
                <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Backend required</div>
                <div className="mt-1 text-[12px] text-muted">
                  Map overlays require the FastAPI service. Set{' '}
                  <span className="font-mono text-text/90">VITE_USE_MOCK=false</span> and{' '}
                  <span className="font-mono text-text/90">VITE_API_BASE_URL</span>.
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Traffic</div>
              <Toggle
                label="Live flights"
                description="OpenSky positions (~10s)"
                checked={layers.flights}
                onCheckedChange={(v) => setLayers((s) => ({ ...s, flights: v }))}
              />
              <Toggle
                label="Stations"
                description="METAR truth markers"
                checked={layers.stations}
                onCheckedChange={(v) => setLayers((s) => ({ ...s, stations: v }))}
              />
            </div>

            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Weather layers</div>
              <Toggle label="Clouds" checked={layers.clouds} onCheckedChange={(v) => setLayers((s) => ({ ...s, clouds: v }))} />
              <Toggle
                label="Precipitation"
                checked={layers.precipitation}
                onCheckedChange={(v) => setLayers((s) => ({ ...s, precipitation: v }))}
              />
              <Toggle
                label="Temperature"
                checked={layers.temperature}
                onCheckedChange={(v) => setLayers((s) => ({ ...s, temperature: v }))}
              />
              <Toggle label="Wind" checked={layers.wind} onCheckedChange={(v) => setLayers((s) => ({ ...s, wind: v }))} />
            </div>

            <div className="rounded-md border border-border bg-bg/40 px-3 py-3">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Legend</div>
              <div className="mt-2">
                <MapLegend />
              </div>
            </div>
          </PanelBody>
        </Panel>
      </div>

      {/* Right dock: selected airport + forecast time slider */}
      <div className="absolute right-4 top-4 z-[1000] w-[360px]">
        <Panel>
          <PanelHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <PanelTitle>Airport briefing</PanelTitle>
                <div className="mt-0.5 text-[12px] text-muted">
                  {airport} •{' '}
                  {current.data ? `Observed ${current.data.observedAtUtc}` : current.isLoading ? 'Loading…' : '—'}
                </div>
              </div>
              <Badge
                tone={
                  current.data?.flightRules === 'VFR'
                    ? 'vfr'
                    : current.data?.flightRules === 'MVFR'
                      ? 'mvfr'
                      : current.data?.flightRules === 'IFR'
                        ? 'ifr'
                        : current.data?.flightRules === 'LIFR'
                          ? 'lifr'
                          : 'neutral'
                }
              >
                {current.data?.flightRules ?? '—'}
              </Badge>
            </div>
          </PanelHeader>
          <PanelBody className="space-y-4">
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <InfoTile label="Temp" value={current.data?.temperatureC == null ? '—' : `${current.data.temperatureC.toFixed(1)}°C`} />
              <InfoTile
                label="Wind"
                value={
                  current.data?.windSpeedKt == null
                    ? '—'
                    : `${Math.round(current.data.windSpeedKt)} kt${current.data?.windDirDeg == null ? '' : ` @ ${Math.round(current.data.windDirDeg)}°`}`
                }
              />
              <InfoTile label="Visibility" value={current.data?.visibilityM == null ? '—' : `${Math.round(current.data.visibilityM)} m`} />
              <InfoTile label="Ceiling" value={current.data?.ceilingFtAgl == null ? '—' : `${Math.round(current.data.ceilingFtAgl)} ft`} />
            </div>

            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Forecast</div>
              <div className="flex items-center justify-between gap-3">
                <SegmentedControl
                  ariaLabel="Forecast source"
                  value={forecastSource}
                  onChange={(v) => setForecastSource(v as ForecastSource)}
                  options={[
                    { value: 'model', label: 'Model' },
                    { value: 'api', label: 'API' },
                  ]}
                />
                <SegmentedControl
                  ariaLabel="Forecast horizon"
                  value={horizonHours}
                  onChange={(v) => setHorizonHours(Number(v) as any)}
                  options={[
                    { value: 24, label: '24h' },
                    { value: 72, label: '72h' },
                    { value: 168, label: '7d' },
                  ]}
                />
              </div>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted">Time selector</div>
              <input
                className={cn('mt-2 w-full', 'accent-[rgb(var(--accent))]')}
                type="range"
                min={0}
                max={Math.max(0, (forecast.data?.points?.length ?? 1) - 1)}
                value={timeIndex}
                onChange={(e) => setTimeIndex(Number(e.target.value))}
              />
              <div className="mt-1 text-[12px] text-muted">{forecast.isLoading ? 'Loading…' : selectedPoint?.tsUtc ?? '—'}</div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <InfoTile label="Temp" value={selectedPoint?.temperatureC == null ? '—' : `${selectedPoint.temperatureC.toFixed(1)}°C`} />
              <InfoTile label="Wind" value={selectedPoint?.windSpeedKt == null ? '—' : `${Math.round(selectedPoint.windSpeedKt)} kt`} />
              <InfoTile label="Visibility" value={selectedPoint?.visibilityM == null ? '—' : `${Math.round(selectedPoint.visibilityM)} m`} />
              <InfoTile label="QNH" value={selectedPoint?.pressureHpa == null ? '—' : `${Math.round(selectedPoint.pressureHpa)} hPa`} />
            </div>

            {forecast.isError ? (
              <div className="text-[12px] text-red/90">
                Forecast error: {String((forecast.error as any)?.message ?? forecast.error)}
              </div>
            ) : null}
          </PanelBody>
        </Panel>
      </div>
    </div>
  )
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-panel2 px-2 py-2">
      <div className="text-muted text-[11px] uppercase tracking-[0.14em]">{label}</div>
      <div className="mt-1 tabular-nums">{value}</div>
    </div>
  )
}
