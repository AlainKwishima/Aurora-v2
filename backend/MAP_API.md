# WeatherAI Map API (v1)

This backend exposes free, high‑quality feeds for the operator map:

- OSM basemap (client side)
- OpenSky live flights (server side)
- OpenWeatherMap layers + weather (server side)
- NOAA METAR (airports) and WWO (Nyabihu site)

## Environment variables

- `WEATHERONLINE_API_KEY` (already used in the project)
- `OPENWEATHER_API_KEY` (required for OWM weather + tiles)
- `OPENSKY_USERNAME` / `OPENSKY_PASSWORD` (optional, improves OpenSky limits)
- `BACKTEST_CACHE_TTL_S` (optional)

## Endpoints

### `GET /flights`
Bounding box query (defaults to Rwanda region):

Query params:
- `lamin`, `lomin`, `lamax`, `lomax`

Response (example):
```json
{
  "fetchedAtUtc": "2026-03-17T10:00:00Z",
  "bounds": { "lamin": -3.1, "lomin": 28.7, "lamax": -1.0, "lomax": 30.9 },
  "flights": [
    {
      "icao24": "3c4b31",
      "callsign": "DLH123",
      "originCountry": "Germany",
      "longitude": 30.12,
      "latitude": -1.95,
      "geoAltitudeM": 10972,
      "velocityMps": 232,
      "trueTrackDeg": 174
    }
  ]
}
```

### `GET /stations/metar`
Returns station markers for airports (NOAA METAR) and optionally `NYAB` (WWO site).

Example:
```json
{
  "fetchedAtUtc": "2026-03-17T10:00:00Z",
  "stations": [
    {
      "airport": "HRYR",
      "name": "Kigali International",
      "lat": -1.9686,
      "lon": 30.1395,
      "observedAtUtc": "2026-03-17T05:30:00Z",
      "visibilityM": 8000,
      "ceilingFtAgl": 2300,
      "flightRules": "MVFR",
      "rawMetar": "HRYR 170530Z 18003KT 8000 FEW023 19/17 Q1019 NOSIG"
    }
  ]
}
```

### `GET /owm/tiles/{layer}/{z}/{x}/{y}.png`
Proxies OpenWeatherMap layer tiles through the backend (disk cached ~10 min).

Layers commonly used:
- `clouds_new`
- `precipitation_new`
- `temp_new`
- `wind_new`

### `GET /weather/current?lat=…&lon=…`
OpenWeatherMap current weather JSON (metric units; cached ~10 min).

### `GET /weather/forecast?lat=…&lon=…`
OpenWeatherMap 5‑day/3‑hour forecast points (cached ~15 min).

