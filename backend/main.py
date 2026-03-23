from __future__ import annotations

import datetime as dt

from fastapi import FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware

from backend.map_schemas import FlightsResponse, LatLonBounds, MetarStationsResponse
from backend.opensky_client import fetch_states
from backend.openweather_client import fetch_current, fetch_forecast, fetch_tile_png
from backend.schemas import AirportIcao, BacktestSummary, CurrentConditions, ForecastSeries, ForecastSource, Alert
from backend.services import get_alerts, get_backtest_summary, get_current_conditions, get_forecast_series


app = FastAPI(title="WeatherAI Backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/conditions/current", response_model=CurrentConditions)
def conditions_current(icao: AirportIcao = Query(..., description="ICAO code (HRYR/HRZA/HRYG/HRYH)")):
    try:
        return get_current_conditions(icao.value)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/alerts", response_model=list[Alert])
def alerts(icao: AirportIcao = Query(..., description="ICAO code (HRYR/HRZA/HRYG/HRYH)")):
    try:
        return get_alerts(icao.value)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/forecast", response_model=ForecastSeries)
def forecast(
    icao: AirportIcao = Query(...),
    source: ForecastSource = Query(ForecastSource.model),
    h: int = Query(..., ge=1, le=336, description="Horizon hours (1..336)"),
):
    try:
        return get_forecast_series(icao.value, source, h)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))

@app.get("/flights", response_model=FlightsResponse)
def flights(
    lamin: float = Query(-3.1, ge=-90, le=90),
    lomin: float = Query(28.7, ge=-180, le=180),
    lamax: float = Query(-1.0, ge=-90, le=90),
    lomax: float = Query(30.9, ge=-180, le=180),
):
    """
    Returns live flights within a bounding box (default covers Rwanda region).
    Frontend should call this every ~10 seconds while the flight layer is enabled.
    """
    try:
        bounds = LatLonBounds(lamin=lamin, lomin=lomin, lamax=lamax, lomax=lomax)
        return fetch_states(bounds)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/weather/current")
def weather_current(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
):
    """
    OpenWeatherMap current weather (free feed). Useful for map-side panels and quick context.
    """
    try:
        return fetch_current(lat, lon).__dict__
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/weather/forecast")
def weather_forecast(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
):
    """
    OpenWeatherMap 5-day / 3-hour forecast points.
    """
    try:
        return {
            "fetchedAtUtc": dt.datetime.utcnow().replace(microsecond=0).isoformat() + "Z",
            "lat": lat,
            "lon": lon,
            "points": [p.__dict__ for p in fetch_forecast(lat, lon)],
        }
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/stations/metar", response_model=MetarStationsResponse)
def stations_metar(
    icao: list[AirportIcao] = Query(default=[AirportIcao.HRYR, AirportIcao.HRZA, AirportIcao.HRYG, AirportIcao.HRYH]),
):
    """
    Returns parsed METAR station markers for selected airports.
    Nyabihu (NYAB) returns site conditions via WWO (no METAR).
    """
    try:
        from backend.airports import get_airport
        from backend.map_schemas import MetarStation
        from backend.services import get_current_conditions

        stations = []
        now = dt.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"
        for code in icao:
            ap = get_airport(code.value)
            c = get_current_conditions(code.value)
            stations.append(
                MetarStation(
                    airport=code,
                    name=ap.name,
                    lat=ap.lat,
                    lon=ap.lon,
                    observedAtUtc=c.observedAtUtc,
                    temperatureC=c.temperatureC,
                    pressureHpa=c.pressureHpa,
                    windDirDeg=c.windDirDeg,
                    windSpeedKt=c.windSpeedKt,
                    windGustKt=c.windGustKt,
                    visibilityM=c.visibilityM,
                    ceilingFtAgl=c.ceilingFtAgl,
                    flightRules=c.flightRules,
                    rawMetar=c.rawMetar,
                )
            )
        return MetarStationsResponse(fetchedAtUtc=now, stations=stations)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/owm/tiles/{layer}/{z}/{x}/{y}.png")
def owm_tile(layer: str, z: int, x: int, y: int):
    """
    Proxies OpenWeatherMap layer tiles through this backend to:
      - keep API keys off the frontend
      - apply caching (disk)
    """
    try:
        body, ctype = fetch_tile_png(layer, z, x, y)
        return Response(content=body, media_type=ctype, headers={"Cache-Control": "public, max-age=600"})
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/backtest/summary", response_model=BacktestSummary)
def backtest_summary(
    icao: AirportIcao = Query(...),
    force: bool = Query(False, description="Force recompute (ignores cache)"),
):
    try:
        return get_backtest_summary(icao.value, force_recompute=force)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))
