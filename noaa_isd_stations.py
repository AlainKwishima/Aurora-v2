from __future__ import annotations

import csv
import datetime as dt
import io
import os
import urllib.request
from dataclasses import dataclass
from typing import Optional, Iterable, Tuple


ISD_HISTORY_URL = "https://www.ncei.noaa.gov/pub/data/noaa/isd-history.csv"


@dataclass(frozen=True)
class IsdStation:
    icao: str
    usaf: str
    wban: str
    name: str
    lat: Optional[float]
    lon: Optional[float]
    elev_m: Optional[float]
    begin: Optional[dt.date]
    end: Optional[dt.date]

    @property
    def isd_id(self) -> str:
        return f"{self.usaf}{self.wban}"


def _parse_date(value: str) -> Optional[dt.date]:
    value = (value or "").strip()
    if not value:
        return None
    try:
        return dt.datetime.strptime(value, "%Y%m%d").date()
    except ValueError:
        return None


def _parse_float(value: str) -> Optional[float]:
    value = (value or "").strip()
    if not value:
        return None
    try:
        return float(value)
    except ValueError:
        return None


def ensure_isd_history_cached(cache_dir: str = "data_cache") -> str:
    os.makedirs(cache_dir, exist_ok=True)
    path = os.path.join(cache_dir, "isd-history.csv")
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path

    req = urllib.request.Request(ISD_HISTORY_URL, headers={"User-Agent": "WeatherAI/1.0"})
    with urllib.request.urlopen(req, timeout=120) as response:
        content = response.read()
    with open(path, "wb") as file:
        file.write(content)
    return path


def resolve_station_by_icao(icao: str, *, cache_dir: str = "data_cache") -> Optional[IsdStation]:
    icao = (icao or "").strip().upper()
    if not icao:
        return None

    history_path = ensure_isd_history_cached(cache_dir)
    with open(history_path, "r", encoding="utf-8", errors="replace") as file:
        reader = csv.DictReader(file)
        matches = [row for row in reader if (row.get("ICAO", "") or "").strip().upper() == icao]

    if not matches:
        return None

    def end_date(row) -> dt.date:
        parsed = _parse_date(row.get("END", ""))
        return parsed or dt.date.min

    best = max(matches, key=end_date)
    return IsdStation(
        icao=icao,
        usaf=(best.get("USAF", "") or "").strip().zfill(6),
        wban=(best.get("WBAN", "") or "").strip().zfill(5),
        name=(best.get("STATION NAME", "") or "").strip(),
        lat=_parse_float(best.get("LAT", "")),
        lon=_parse_float(best.get("LON", "")),
        elev_m=_parse_float(best.get("ELEV(M)", "")),
        begin=_parse_date(best.get("BEGIN", "")),
        end=_parse_date(best.get("END", "")),
    )


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    import math

    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlon / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def resolve_station_near(
    *,
    lat: float,
    lon: float,
    max_km: float = 75.0,
    cache_dir: str = "data_cache",
) -> Optional[IsdStation]:
    """
    Fallback station resolution when ICAO mapping is missing in isd-history.csv.
    Picks the nearest station by (lat,lon) within max_km.
    """
    history_path = ensure_isd_history_cached(cache_dir)

    best_row = None
    best_dist = None

    with open(history_path, "r", encoding="utf-8", errors="replace") as file:
        reader = csv.DictReader(file)
        for row in reader:
            rlat = _parse_float(row.get("LAT", ""))
            rlon = _parse_float(row.get("LON", ""))
            if rlat is None or rlon is None:
                continue
            dist = _haversine_km(lat, lon, rlat, rlon)
            if dist > max_km:
                continue
            if best_dist is None or dist < best_dist:
                best_dist = dist
                best_row = row

    if best_row is None:
        return None

    return IsdStation(
        icao=(best_row.get("ICAO", "") or "").strip().upper() or "NEAR",
        usaf=(best_row.get("USAF", "") or "").strip().zfill(6),
        wban=(best_row.get("WBAN", "") or "").strip().zfill(5),
        name=(best_row.get("STATION NAME", "") or "").strip(),
        lat=_parse_float(best_row.get("LAT", "")),
        lon=_parse_float(best_row.get("LON", "")),
        elev_m=_parse_float(best_row.get("ELEV(M)", "")),
        begin=_parse_date(best_row.get("BEGIN", "")),
        end=_parse_date(best_row.get("END", "")),
    )
