from __future__ import annotations

import datetime as dt
import math
import os
import time
import urllib.request
from dataclasses import dataclass
from typing import Iterable, Iterator, Optional

import pandas as pd
from pandas.errors import ParserError


NCEI_GLOBAL_HOURLY_BASE = "https://www.ncei.noaa.gov/data/global-hourly/access"


@dataclass(frozen=True)
class HourlyObs:
    timestamp_utc: dt.datetime
    temperature_c: Optional[float]
    dewpoint_c: Optional[float]
    pressure_hpa: Optional[float]
    wind_speed_mps: Optional[float]
    wind_dir_deg: Optional[float]
    wind_gust_mps: Optional[float]
    visibility_m: Optional[float]
    ceiling_ft_agl: Optional[float]
    precip_mm: Optional[float]


def _as_str(value) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and math.isnan(value):
        return ""
    if isinstance(value, str):
        return value
    return str(value)


def _parse_signed_tenths(value: str) -> Optional[float]:
    value = _as_str(value).strip()
    if not value:
        return None
    # e.g. "+0190,1" => 19.0
    try:
        raw = value.split(",")[0]
        if raw in ("9999", "+9999", "-9999"):
            return None
        return int(raw) / 10.0
    except Exception:
        return None


def _parse_slp_hpa(value: str) -> Optional[float]:
    value = _as_str(value).strip()
    if not value:
        return None
    try:
        raw = value.split(",")[0]
        if raw == "99999":
            return None
        return int(raw) / 10.0
    except Exception:
        return None


def _parse_wnd(value: str) -> tuple[Optional[float], Optional[float]]:
    value = _as_str(value).strip()
    if not value:
        return None, None
    # WND: direction,dir_qual,type,speed,speed_qual (speed is m/s *10)
    parts = value.split(",")
    if len(parts) < 4:
        return None, None
    try:
        dir_raw = parts[0]
        spd_raw = parts[3]
        wind_dir = None if dir_raw == "999" else float(dir_raw)
        wind_speed = None if spd_raw in ("9999", "99999") else int(spd_raw) / 10.0
        return wind_speed, wind_dir
    except Exception:
        return None, None


def _parse_vis_m(value: str) -> Optional[float]:
    value = _as_str(value).strip()
    if not value:
        return None
    # VIS: distance in meters (first field), 999999 indicates missing
    try:
        raw = value.split(",")[0]
        if raw in ("999999", "99999"):
            return None
        return float(int(raw))
    except Exception:
        return None


def _parse_cig_ft(value: str) -> Optional[float]:
    value = _as_str(value).strip()
    if not value:
        return None
    # CIG: height in meters (first field), 99999 missing
    try:
        raw = value.split(",")[0]
        if raw == "99999":
            return None
        meters = float(int(raw))
        return meters * 3.28084
    except Exception:
        return None


def _parse_precip_mm_from_aa(value: str) -> Optional[float]:
    value = _as_str(value).strip()
    if not value:
        return None
    # AA1 example format: "01,0001,1,..." (period hours, depth mm*10, condition, qc)
    try:
        parts = value.split(",")
        if len(parts) < 2:
            return None
        depth_raw = parts[1]
        if depth_raw in ("9999", "99999"):
            return None
        return int(depth_raw) / 10.0
    except Exception:
        return None


def _parse_gust_mps(value: str) -> Optional[float]:
    value = _as_str(value).strip()
    if not value:
        return None
    # GA1: peak gust in m/s *10 (first field)
    try:
        raw = value.split(",")[0]
        if raw in ("9999", "99999"):
            return None
        return int(raw) / 10.0
    except Exception:
        return None


def _cache_path(cache_dir: str, year: int, station_id: str) -> str:
    os.makedirs(cache_dir, exist_ok=True)
    return os.path.join(cache_dir, f"global-hourly_{station_id}_{year}.csv")


def ensure_global_hourly_year_cached(
    station_id: str, year: int, *, cache_dir: str = "data_cache"
) -> str:
    station_id = station_id.strip()
    url = f"{NCEI_GLOBAL_HOURLY_BASE}/{year}/{station_id}.csv"
    path = _cache_path(cache_dir, year, station_id)
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path

    req = urllib.request.Request(url, headers={"User-Agent": "WeatherAI/1.0"})
    tmp_path = path + ".partial"
    if os.path.exists(tmp_path):
        try:
            os.remove(tmp_path)
        except OSError:
            pass

    last_error = None
    for attempt in range(1, 4):
        try:
            with urllib.request.urlopen(req, timeout=120) as response, open(tmp_path, "wb") as file:
                while True:
                    chunk = response.read(1024 * 256)
                    if not chunk:
                        break
                    file.write(chunk)
            os.replace(tmp_path, path)
            return path
        except Exception as error:
            last_error = error
            try:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)
            except OSError:
                pass
            time.sleep(1.0 * attempt)

    raise RuntimeError(f"Failed to download {url}: {last_error}")
    return path


def iter_hourly_obs_from_isd(
    station_id: str,
    *,
    start_utc: dt.datetime,
    end_utc: dt.datetime,
    cache_dir: str = "data_cache",
) -> Iterator[HourlyObs]:
    """
    Loads NOAA NCEI global-hourly CSV data (ISD) and yields observations in UTC.
    Note: Some stations include sub-hourly (e.g., 30-min) reports; the pipeline can later resample.
    """
    if start_utc.tzinfo is not None or end_utc.tzinfo is not None:
        raise ValueError("Use naive UTC datetimes (tzinfo=None).")
    if end_utc <= start_utc:
        return

    years = range(start_utc.year, end_utc.year + 1)
    frames = []
    desired_cols = {
        "DATE",
        "WND",
        "CIG",
        "VIS",
        "TMP",
        "DEW",
        "SLP",
        "AA1",
        "AA2",
        "AA3",
        "AA4",
        "GA1",
    }
    for year in years:
        path = ensure_global_hourly_year_cached(station_id, year, cache_dir=cache_dir)
        try:
            frames.append(pd.read_csv(path, usecols=lambda c: c in desired_cols, low_memory=False))
        except ParserError:
            try:
                os.remove(path)
            except OSError:
                pass
            path = ensure_global_hourly_year_cached(station_id, year, cache_dir=cache_dir)
            frames.append(pd.read_csv(path, usecols=lambda c: c in desired_cols, low_memory=False))

    if not frames:
        return

    df = pd.concat(frames, ignore_index=True)
    df["DATE"] = pd.to_datetime(df["DATE"], utc=False, errors="coerce")
    df = df.dropna(subset=["DATE"])
    df = df[(df["DATE"] >= start_utc) & (df["DATE"] < end_utc)].copy()
    df = df.sort_values("DATE")

    for _, row in df.iterrows():
        ts = row["DATE"].to_pydatetime()
        tmp = _parse_signed_tenths(row.get("TMP", ""))
        dew = _parse_signed_tenths(row.get("DEW", ""))
        slp = _parse_slp_hpa(row.get("SLP", ""))
        wnd_speed, wnd_dir = _parse_wnd(row.get("WND", ""))
        vis_m = _parse_vis_m(row.get("VIS", ""))
        ceil_ft = _parse_cig_ft(row.get("CIG", ""))
        gust = _parse_gust_mps(row.get("GA1", ""))

        precip = None
        for key in ("AA1", "AA2", "AA3", "AA4"):
            value = row.get(key, "")
            if _as_str(value).strip():
                precip = _parse_precip_mm_from_aa(value)
                if precip is not None:
                    break

        yield HourlyObs(
            timestamp_utc=ts,
            temperature_c=tmp,
            dewpoint_c=dew,
            pressure_hpa=slp,
            wind_speed_mps=wnd_speed,
            wind_dir_deg=wnd_dir,
            wind_gust_mps=gust,
            visibility_m=vis_m,
            ceiling_ft_agl=ceil_ft,
            precip_mm=precip,
        )
