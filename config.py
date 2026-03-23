import json
import os
from typing import Optional


def _load_credentials_json() -> dict:
    """
    Load credentials from gitignored credentials files.

    Search order:
      1) repo-root credentials.json
      2) backend/credentials.json

    Returns {} when missing/invalid.
    """
    candidates = [
        os.path.join(os.path.dirname(__file__), "credentials.json"),
        os.path.join(os.path.dirname(__file__), "backend", "credentials.json"),
    ]
    for path in candidates:
        try:
            if not os.path.exists(path):
                continue
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, dict):
                return data
        except Exception:
            continue
    return {}


def get_credentials_value(*keys: str) -> Optional[str]:
    """
    Return the first non-empty string value found for any of the provided keys
    from credentials.json.
    """
    data = _load_credentials_json()
    for k in keys:
        v = data.get(k)
        if isinstance(v, str) and v.strip():
            return v.strip()
    return None


def get_weatheronline_api_key() -> Optional[str]:
    """
    Returns the WorldWeatherOnline API key.

    Priority:
      1) WEATHERONLINE_API_KEY environment variable
      2) credentials.json (gitignored) with "weatheronline_api_key" (or "WEATHERONLINE_API_KEY")
      3) secrets.local.json (gitignored) with {"weatheronline_api_key": "..."}
    """
    api_key = os.getenv("WEATHERONLINE_API_KEY")
    if api_key:
        return api_key.strip()

    cred = get_credentials_value(
        "weatheronline_api_key",
        "WEATHERONLINE_API_KEY",
        "worldweatheronline_api_key",
        "WWO_API_KEY",
    )
    if cred:
        return cred

    secrets_path = os.path.join(os.path.dirname(__file__), "secrets.local.json")
    if not os.path.exists(secrets_path):
        return None

    try:
        with open(secrets_path, "r", encoding="utf-8") as file:
            data = json.load(file)
    except (OSError, json.JSONDecodeError):
        return None

    value = data.get("weatheronline_api_key")
    if not isinstance(value, str) or not value.strip():
        return None
    return value.strip()
