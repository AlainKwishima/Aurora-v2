# Weather-Prediction-Using-Neural-Networks

A modern Python-based Machine Learning project for weather feature prediction and classification. The system uses Neural Networks to classify weather into Thunderstorm, Rainy, Foggy, and Sunny categories, and predicts future weather features (temperatures, humidity, pressure, etc.) based on historical data.

## Features
- **Neural Network Prediction**: Predicts future weather parameters using multi-layer perceptrons.
- **Weather Classification**: Categorizes daily weather into four distinct types.
- **Desktop Application**: Modern GUI built with `CustomTkinter` for easy interaction.
- **Data Visualization**: Comparison charts generated with `Matplotlib`.

## Prerequisites
- Python 3.10 or higher
- Pip (Python package installer)

## Installation

1. Clone or download the repository.
2. Install the required Python libraries:
   ```bash
   pip install -r requirements.txt
   ```

## Usage

### Running the Desktop App (Recommended)
Launch the professional GUI to train models and view predictions:
```bash
python desktop_app.py
```

## Web Dashboard (React)
This repo includes a production-style operator dashboard (dark, aviation-style) in `web-dashboard/`.

Run locally:
```bash
cd web-dashboard
npm install
npm run dev
```

By default the UI uses mock data. To connect it to a backend, set:
- `VITE_USE_MOCK=false`
- `VITE_API_BASE_URL=http://localhost:8000` (example)

## Backend API (FastAPI)
Run the backend server:
```bash
set WEATHERONLINE_API_KEY=YOUR_KEY_HERE
set OPENWEATHER_API_KEY=YOUR_KEY_HERE
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Routes used by the dashboard:
- `GET /health`
- `GET /conditions/current?icao=HRYR`
- `GET /alerts?icao=HRYR`
- `GET /forecast?icao=HRYR&source=model&h=72`
- `GET /backtest/summary?icao=HRYR`

Map routes:
- `GET /flights?lamin=...&lomin=...&lamax=...&lomax=...`
- `GET /stations/metar?icao=HRYR&icao=HRZA&icao=HRYG&icao=HRYH&icao=NYAB`
- `GET /owm/tiles/clouds_new/{z}/{x}/{y}.png`

### Live Weather (WorldWeatherOnline)
The GUI can fetch a live forecast via WorldWeatherOnline.

Set your API key as an environment variable:
```bash
set WEATHERONLINE_API_KEY=YOUR_KEY_HERE
```

Or copy `secrets.example.json` to `secrets.local.json` and put your key there (this file is gitignored).

### Running the Engine (CLI)
You can also interact with the core engine directly:
```bash
python weather_engine.py
```

## Dataset
The project includes historical weather data from 1997 to 2015 (`WeatherXXXX.txt` files) used for training the neural networks.

## Old Project Files
The original Octave and C++ files have been superseded by this Python migration for better performance, maintainability, and user experience.
