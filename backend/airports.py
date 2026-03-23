from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from noaa_isd_stations import resolve_station_by_icao


@dataclass(frozen=True)
class Airport:
    icao: str
    name: str
    lat: float
    lon: float
    wwo_query_override: Optional[str] = None

    @property
    def wwo_query(self) -> str:
        # WorldWeatherOnline supports either "lat,lon" or a free-form string query.
        if self.wwo_query_override:
            return self.wwo_query_override
        return f"{self.lat},{self.lon}"


# Hardcoded fallbacks (used if NOAA station history doesn't include the ICAO)
# Coordinates are approximate and can be refined later.
_FALLBACK = {
    "HRYR": Airport("HRYR", "Kigali International", -1.9686, 30.1395),
    "HRZA": Airport("HRZA", "Kamembe International", -2.4622, 28.9076),
    "HRYG": Airport("HRYG", "Gisenyi", -1.6772, 29.2586),
    "HRYH": Airport("HRYH", "Huye", -2.5967, 29.7400),
    "NYAB": Airport("NYAB", "Nyabihu (Site)", -1.6800, 29.5500, wwo_query_override="Nyabihu, Rwanda"),
}


def get_airport(icao: str) -> Airport:
    code = (icao or "").strip().upper()
    if code in _FALLBACK:
        station = resolve_station_by_icao(code)
        if station and station.lat is not None and station.lon is not None:
            base = _FALLBACK[code]
            return Airport(code, base.name, float(station.lat), float(station.lon))
        return _FALLBACK[code]
    raise ValueError(f"Unsupported airport ICAO: {icao}")
