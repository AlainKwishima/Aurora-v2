from __future__ import annotations

import base64
import datetime as dt
import json
from pathlib import Path
from typing import Any, Dict, List, Optional

import requests

from backend.map_schemas import FlightState, LatLonBounds, FlightsResponse


OPENSKY_STATES_URL = "https://opensky-network.org/api/states/all"

_MEM_CACHE: dict[str, tuple[float, FlightsResponse]] = {}


def _utc_now_iso() -> str:
    return dt.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"


def _load_opensky_credentials() -> Optional[tuple[str, str]]:
    """
    Returns (username, password) for OpenSky Basic Auth, if available.

    Priority:
      1) Environment variables: OPENSKY_USERNAME / OPENSKY_PASSWORD
      2) credentials.json (repo root or backend/) with any of:
         - openskyUsername / openskyPassword
         - username / password
         - clientId / clientSecret (fallback mapping)
    """
    import os

    user = os.getenv("OPENSKY_USERNAME")
    pwd = os.getenv("OPENSKY_PASSWORD")
    if user and pwd:
        return user, pwd

    here = Path(__file__).resolve()
    repo_root = here.parents[1]
    candidates = [repo_root / "credentials.json", repo_root / "backend" / "credentials.json"]

    for p in candidates:
        try:
            if not p.exists():
                continue
            raw = p.read_text(encoding="utf-8")
            data = json.loads(raw) if raw.strip() else {}
            if not isinstance(data, dict):
                continue

            user = (
                data.get("openskyUsername")
                or data.get("username")
                or data.get("clientId")
            )
            pwd = (
                data.get("openskyPassword")
                or data.get("password")
                or data.get("clientSecret")
            )
            if isinstance(user, str) and isinstance(pwd, str) and user and pwd:
                return user, pwd
        except Exception:
            continue

    return None


def fetch_states(bounds: LatLonBounds, *, timeout_s: int = 12) -> FlightsResponse:
    """
    Fetches live aircraft state vectors from OpenSky within the given bounding box.

    Authentication (optional, increases rate limits):
      - OPENSKY_USERNAME / OPENSKY_PASSWORD, or
      - credentials.json (repo root) with openskyUsername/openskyPassword (or username/password).
    """
    cache_key = f"{bounds.lamin:.3f},{bounds.lomin:.3f},{bounds.lamax:.3f},{bounds.lomax:.3f}"
    now = dt.datetime.utcnow().timestamp()
    cached = _MEM_CACHE.get(cache_key)
    if cached and (now - cached[0]) < 10.0:
        return cached[1]

    params = {
        "lamin": bounds.lamin,
        "lomin": bounds.lomin,
        "lamax": bounds.lamax,
        "lomax": bounds.lomax,
    }

    headers: Dict[str, str] = {"User-Agent": "WeatherAI/1.0"}

    # Optional Basic Auth via headers to avoid requests-auth dependency.
    creds = _load_opensky_credentials()
    if creds:
        user, pwd = creds
        token = base64.b64encode(f"{user}:{pwd}".encode("utf-8")).decode("ascii")
        headers["Authorization"] = f"Basic {token}"

    resp = requests.get(OPENSKY_STATES_URL, params=params, headers=headers, timeout=timeout_s)
    resp.raise_for_status()
    payload = resp.json()

    states = payload.get("states") or []
    flights: List[FlightState] = []

    for s in states:
        # https://opensky-network.org/apidoc/rest.html#response
        # Index mapping:
        # 0 icao24, 1 callsign, 2 origin_country, 3 time_position, 4 last_contact, 5 lon, 6 lat,
        # 7 baro_altitude, 8 on_ground, 9 velocity, 10 true_track, 11 vertical_rate,
        # 13 geo_altitude, 14 squawk, 15 spi, 16 position_source
        try:
            flights.append(
                FlightState(
                    icao24=(s[0] or "").strip(),
                    callsign=(s[1] or "").strip() or None,
                    originCountry=s[2],
                    timePosition=s[3],
                    lastContact=s[4],
                    longitude=s[5],
                    latitude=s[6],
                    baroAltitudeM=s[7],
                    onGround=s[8],
                    velocityMps=s[9],
                    trueTrackDeg=s[10],
                    verticalRateMps=s[11],
                    geoAltitudeM=s[13] if len(s) > 13 else None,
                    squawk=s[14] if len(s) > 14 else None,
                    spi=s[15] if len(s) > 15 else None,
                    positionSource=s[16] if len(s) > 16 else None,
                )
            )
        except Exception:
            continue

    out = FlightsResponse(fetchedAtUtc=_utc_now_iso(), bounds=bounds, flights=flights)
    _MEM_CACHE[cache_key] = (now, out)
    # Keep cache bounded
    if len(_MEM_CACHE) > 32:
        # Drop oldest entries
        oldest = sorted(_MEM_CACHE.items(), key=lambda kv: kv[1][0])[:8]
        for k, _ in oldest:
            _MEM_CACHE.pop(k, None)
    return out
