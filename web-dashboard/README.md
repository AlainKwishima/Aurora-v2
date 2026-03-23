# WeatherAI Operator Dashboard

Production-style aviation console UI (desktop-first) with dark + light themes.

## Run locally (integrated)

### 1) Start the backend (FastAPI)

From `C:\Users\Alain\Documents\new-projs\WeatherAI\backend`:

```bash
uvicorn main:app --reload --port 8000
```

### 2) Start the frontend (Vite)

From `C:\Users\Alain\Documents\new-projs\WeatherAI\web-dashboard`:

```bash
npm install
npm run dev
```

The frontend calls `/api/*` and Vite proxies it to `http://localhost:8000/*` (see `vite.config.ts`).

## Mock vs backend

Mock data is opt-in for UI-only work.

Set in `.env.local`:

- Backend (recommended): `VITE_USE_MOCK=false`
- Mock: `VITE_USE_MOCK=true`

To point at a remote backend instead of the local proxy, set:

- `VITE_API_BASE_URL=https://your-backend.example.com`

## Expected backend endpoints (v1)

- `GET /health`
- `GET /conditions/current?icao=HRYR`
- `GET /alerts?icao=HRYR`
- `GET /forecast?icao=HRYR&source=model&h=72`
- `GET /backtest/summary?icao=HRYR`
- `GET /flights?lamin=...&lomin=...&lamax=...&lomax=...`
- `GET /stations/metar?icao=HRYR&icao=HRZA`
- `GET /weather/current?lat=...&lon=...`
- `GET /owm/tiles/{layer}/{z}/{x}/{y}.png`

All timestamps are expected as ISO-8601 UTC strings.

