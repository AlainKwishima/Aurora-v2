from __future__ import annotations

import datetime as dt
import os
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

import requests

from http_cache import DiskHttpCache
from http_cache import CachedResponse
from config import get_credentials_value


OWM_BASE = "https://api.openweathermap.org/data/2.5"
OWM_TILE_BASE = "https://tile.openweathermap.org/map"


def _utc_now_iso() -> str:
    return dt.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"


def get_owm_api_key() -> str:
    key = os.getenv("OPENWEATHER_API_KEY")
    if not key or not key.strip():
        key = get_credentials_value("openweather_api_key", "OPENWEATHER_API_KEY", "owm_api_key") or ""
    if not key or not key.strip():
        raise RuntimeError("Missing OPENWEATHER_API_KEY.")
    return key.strip()


@dataclass(frozen=True)
class OwmCurrent:
    fetchedAtUtc: str
    lat: float
    lon: float
    temperatureC: Optional[float]
    humidityPct: Optional[float]
    pressureHpa: Optional[float]
    windSpeedMps: Optional[float]
    windGustMps: Optional[float]
    windDirDeg: Optional[float]
    cloudsPct: Optional[float]
    visibilityM: Optional[float]
    weatherMain: Optional[str]
    weatherDesc: Optional[str]


@dataclass(frozen=True)
class OwmForecastPoint:
    tsUtc: str
    temperatureC: Optional[float]
    pressureHpa: Optional[float]
    windSpeedMps: Optional[float]
    windGustMps: Optional[float]
    windDirDeg: Optional[float]
    cloudsPct: Optional[float]
    precipitationMm3h: Optional[float]
    weatherMain: Optional[str]


def _get_json_cached(url: str, *, params: Dict[str, Any], ttl_s: int) -> Dict[str, Any]:
    cache = DiskHttpCache()
    # Use a stable key by building the full URL with sorted params.
    req = requests.Request("GET", url, params=params).prepare()
    full_url = req.url or url
    cached = cache.get(full_url, ttl_s=ttl_s)
    if cached is not None:
        return resp_json(cached.body)

    resp = requests.get(url, params=params, headers={"User-Agent": "WeatherAI/1.0"}, timeout=15)
    resp.raise_for_status()
    body = resp.content
    cache.set(
        CachedResponse(
            url=full_url,
            status=resp.status_code,
            headers=dict(resp.headers),
            body=body,
            fetched_at_epoch_s=dt.datetime.utcnow().timestamp(),
        )
    )
    return resp_json(body)


def resp_json(body: bytes) -> Dict[str, Any]:
    import json

    return json.loads(body.decode("utf-8", errors="replace"))


def fetch_current(lat: float, lon: float) -> OwmCurrent:
    key = get_owm_api_key()
    payload = _get_json_cached(
        f"{OWM_BASE}/weather",
        params={"lat": lat, "lon": lon, "appid": key, "units": "metric"},
        ttl_s=10 * 60,
    )

    weather = (payload.get("weather") or [{}])[0] if isinstance(payload.get("weather"), list) else {}
    main = payload.get("main") or {}
    wind = payload.get("wind") or {}
    clouds = payload.get("clouds") or {}

    return OwmCurrent(
        fetchedAtUtc=_utc_now_iso(),
        lat=float(payload.get("coord", {}).get("lat", lat)),
        lon=float(payload.get("coord", {}).get("lon", lon)),
        temperatureC=(main.get("temp")),
        humidityPct=(main.get("humidity")),
        pressureHpa=(main.get("pressure")),
        windSpeedMps=(wind.get("speed")),
        windGustMps=(wind.get("gust")),
        windDirDeg=(wind.get("deg")),
        cloudsPct=(clouds.get("all")),
        visibilityM=payload.get("visibility"),
        weatherMain=weather.get("main"),
        weatherDesc=weather.get("description"),
    )


def fetch_forecast(lat: float, lon: float) -> List[OwmForecastPoint]:
    key = get_owm_api_key()
    payload = _get_json_cached(
        f"{OWM_BASE}/forecast",
        params={"lat": lat, "lon": lon, "appid": key, "units": "metric"},
        ttl_s=15 * 60,
    )

    out: List[OwmForecastPoint] = []
    for item in payload.get("list", []) or []:
        main = item.get("main") or {}
        wind = item.get("wind") or {}
        clouds = item.get("clouds") or {}
        weather = (item.get("weather") or [{}])[0] if isinstance(item.get("weather"), list) else {}
        rain = item.get("rain") or {}
        snow = item.get("snow") or {}
        precip = None
        if isinstance(rain, dict) and "3h" in rain:
            precip = float(rain["3h"])
        elif isinstance(snow, dict) and "3h" in snow:
            precip = float(snow["3h"])

        ts = item.get("dt")
        if ts is not None:
            ts_iso = dt.datetime.utcfromtimestamp(int(ts)).replace(microsecond=0).isoformat() + "Z"
        else:
            ts_iso = item.get("dt_txt", "")
            if ts_iso and "Z" not in ts_iso:
                ts_iso = ts_iso.replace(" ", "T") + "Z"

        out.append(
            OwmForecastPoint(
                tsUtc=ts_iso,
                temperatureC=main.get("temp"),
                pressureHpa=main.get("pressure"),
                windSpeedMps=wind.get("speed"),
                windGustMps=wind.get("gust"),
                windDirDeg=wind.get("deg"),
                cloudsPct=clouds.get("all"),
                precipitationMm3h=precip,
                weatherMain=weather.get("main"),
            )
        )
    return out


def build_tile_url(layer: str, z: int, x: int, y: int) -> str:
    key = get_owm_api_key()
    return f"{OWM_TILE_BASE}/{layer}/{z}/{x}/{y}.png?appid={key}"


def fetch_tile_png(layer: str, z: int, x: int, y: int) -> Tuple[bytes, str]:
    """
    Fetches an OpenWeatherMap tile PNG and returns (bytes, content_type).
    Cached on disk for ~10 minutes.
    """
    url = build_tile_url(layer, z, x, y)
    cache = DiskHttpCache(cache_dir=os.path.join("data_cache", "owm_tiles"))
    cached = cache.get(url, ttl_s=10 * 60)
    if cached is not None:
        return cached.body, cached.headers.get("Content-Type", "image/png")

    resp = requests.get(url, headers={"User-Agent": "WeatherAI/1.0"}, timeout=15)
    resp.raise_for_status()
    body = resp.content
    cache.set(
        CachedResponse(
            url=url,
            status=resp.status_code,
            headers=dict(resp.headers),
            body=body,
            fetched_at_epoch_s=dt.datetime.utcnow().timestamp(),
        )
    )
    return body, resp.headers.get("Content-Type", "image/png")
