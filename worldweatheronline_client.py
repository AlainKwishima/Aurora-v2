import json
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Any, Dict, List

from http_cache import DiskHttpCache, fetch_url_cached


class WorldWeatherOnlineError(RuntimeError):
    pass


@dataclass(frozen=True)
class ForecastDay:
    date: str
    maxtemp_c: float
    mintemp_c: float
    avgtemp_c: float
    humidity: float


class WorldWeatherOnlineClient:
    """
    Minimal WorldWeatherOnline client using the 'weather.ashx' endpoint.
    Docs: https://www.worldweatheronline.com/developer/api/docs/local-city-town-weather-api.aspx
    """

    def __init__(self, api_key: str, *, timeout_s: int = 20, cache: DiskHttpCache | None = None):
        if not api_key or not api_key.strip():
            raise ValueError("Missing WorldWeatherOnline API key.")
        self.api_key = api_key.strip()
        self.timeout_s = timeout_s
        self.cache = cache

    def get_forecast(self, query: str, *, days: int = 7, tp: int = 24) -> Dict[str, Any]:
        if not query or not query.strip():
            raise ValueError("Missing location query.")
        if days < 1 or days > 14:
            raise ValueError("days must be between 1 and 14.")
        if tp not in (1, 2, 3, 6, 12, 24):
            raise ValueError("tp must be one of 1,2,3,6,12,24 hours.")

        params = {
            "key": self.api_key,
            "q": query.strip(),
            "format": "json",
            "num_of_days": int(days),
            "tp": int(tp),
        }
        url = "https://api.worldweatheronline.com/premium/v1/weather.ashx?" + urllib.parse.urlencode(params)

        try:
            cached_resp = fetch_url_cached(
                url,
                cache=self.cache,
                ttl_s=15 * 60,
                timeout_s=self.timeout_s,
            )
            payload = json.loads(cached_resp.body.decode("utf-8", errors="replace"))
        except urllib.error.HTTPError as error:
            raise WorldWeatherOnlineError(f"WorldWeatherOnline HTTP error: {error.code}") from error
        except Exception as error:
            raise WorldWeatherOnlineError(f"WorldWeatherOnline request failed: {error}") from error

        data = payload.get("data") if isinstance(payload, dict) else None
        if not isinstance(data, dict):
            raise WorldWeatherOnlineError("Unexpected response from WorldWeatherOnline.")

        if "error" in data and isinstance(data["error"], list) and data["error"]:
            message = data["error"][0].get("msg") if isinstance(data["error"][0], dict) else None
            raise WorldWeatherOnlineError(message or "WorldWeatherOnline returned an error.")

        return payload

    def get_current(self, query: str) -> Dict[str, Any]:
        # Use weather.ashx which includes current_condition in the response.
        return self.get_forecast(query, days=1, tp=24)

    @staticmethod
    def parse_forecast_days(payload: Dict[str, Any]) -> List[ForecastDay]:
        data = payload.get("data", {})
        days = data.get("weather", [])
        parsed: List[ForecastDay] = []
        for day in days:
            if not isinstance(day, dict):
                continue
            date = str(day.get("date", ""))
            parsed.append(
                ForecastDay(
                    date=date,
                    maxtemp_c=float(day.get("maxtempC", "nan")),
                    mintemp_c=float(day.get("mintempC", "nan")),
                    avgtemp_c=float(day.get("avgtempC", "nan")),
                    humidity=float(day.get("avgHumidity", "nan")),
                )
            )
        return parsed

    @staticmethod
    def parse_current_condition(payload: Dict[str, Any]) -> Dict[str, Any]:
        data = payload.get("data", {}) if isinstance(payload, dict) else {}
        cur = None
        if isinstance(data, dict):
            arr = data.get("current_condition")
            if isinstance(arr, list) and arr:
                cur = arr[0]
        if not isinstance(cur, dict):
            raise WorldWeatherOnlineError("Missing current_condition in response.")
        return cur
