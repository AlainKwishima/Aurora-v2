from __future__ import annotations

import datetime as dt
from dataclasses import dataclass

from http_cache import DiskHttpCache, fetch_url_cached


@dataclass(frozen=True)
class NoaaMetarText:
    fetched_at_utc: dt.datetime
    reported_at_utc: dt.datetime | None
    raw_metar: str


def fetch_latest_metar(icao: str, *, cache: DiskHttpCache | None = None, ttl_s: int = 600) -> NoaaMetarText:
    icao = (icao or "").strip().upper()
    if not icao:
        raise ValueError("Missing ICAO code.")

    url = f"https://tgftp.nws.noaa.gov/data/observations/metar/stations/{icao}.TXT"
    resp = fetch_url_cached(url, cache=cache, ttl_s=ttl_s, timeout_s=30)
    text = resp.body.decode("utf-8", errors="replace").strip()
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    if len(lines) < 2:
        raise RuntimeError(f"Unexpected METAR text for {icao}.")

    reported_at = None
    try:
        # "YYYY/MM/DD HH:MM"
        reported_at = dt.datetime.strptime(lines[0], "%Y/%m/%d %H:%M")
    except Exception:
        reported_at = None

    return NoaaMetarText(
        fetched_at_utc=dt.datetime.utcnow(),
        reported_at_utc=reported_at,
        raw_metar=lines[1],
    )

