import L from 'leaflet'

const airportSvg = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
    <circle cx="14" cy="14" r="12" fill="rgba(124,156,255,0.18)" stroke="rgba(124,156,255,0.65)" stroke-width="2"/>
    <path d="M14 6l2.2 6.2H22l-5 3.1 1.9 5.7L14 17.8 9.1 21l1.9-5.7-5-3.1h5.8L14 6z" fill="rgba(232,234,238,0.9)"/>
  </svg>`,
)

export const airportIcon = L.icon({
  iconUrl: `data:image/svg+xml,${airportSvg}`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -12],
})

export function aircraftDivIcon(headingDeg: number | null) {
  const rot = headingDeg == null ? 0 : headingDeg
  const html = `
    <div style="
      width: 28px; height: 28px;
      display: grid; place-items: center;
      transform: rotate(${rot}deg);
    ">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        xmlns="http://www.w3.org/2000/svg" style="opacity:0.95">
        <path d="M12 2l2.2 6.8h6.6l-5.3 3.9 2.1 7.1-5.6-4-5.6 4 2.1-7.1-5.3-3.9h6.6L12 2z"
          fill="rgba(232,234,238,0.9)"/>
        <path d="M12 2l1.2 6.4" stroke="rgba(124,156,255,0.8)" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    </div>
  `
  return L.divIcon({
    className: '',
    html,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -12],
  })
}

