from __future__ import annotations

import datetime as dt
import json
import math
import os
import time
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import f1_score, mean_absolute_error, mean_squared_error

from aviation_rules import FlightRules as PyFlightRules
from aviation_rules import classify_flight_rules
from http_cache import DiskHttpCache
from metar_parser import parse_metar
from noaa_isd_loader import iter_hourly_obs_from_isd
from noaa_isd_stations import resolve_station_by_icao
from noaa_metar_fetcher import fetch_latest_metar
from worldweatheronline_client import WorldWeatherOnlineClient

from backend.airports import get_airport
from backend.schemas import (
    Alert,
    AlertLevel,
    BacktestSummary,
    ClassificationMetric,
    ConfusionMatrix,
    CurrentConditions,
    ForecastSeries,
    ForecastSource,
    FlightRules,
    RegressionMetric,
    TimeseriesPoint,
)
from config import get_weatheronline_api_key


def _utc_now_iso() -> str:
    return dt.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"


def get_current_conditions(icao: str) -> CurrentConditions:
    airport = get_airport(icao)
    cache = DiskHttpCache()

    def map_rules(r: PyFlightRules) -> FlightRules:
        return FlightRules(r.value)

    # Nyabihu is a non-airport site: use WWO current conditions (no METAR).
    if airport.icao == "NYAB":
        api_key = get_weatheronline_api_key()
        if not api_key:
            raise RuntimeError("Missing WorldWeatherOnline API key (WEATHERONLINE_API_KEY).")
        client = WorldWeatherOnlineClient(api_key, cache=cache)
        payload = client.get_current(airport.wwo_query)
        cur = client.parse_current_condition(payload)

        temp_c = _safe_float(cur.get("temp_C"))
        dew_c = _safe_float(cur.get("DewPointC"))
        pressure = _safe_float(cur.get("pressure"))
        wind_dir = _safe_float(cur.get("winddirDegree"))
        wind_kt = _kt_from_kmph(_safe_float(cur.get("windspeedKmph")))
        gust_kt = _kt_from_kmph(_safe_float(cur.get("WindGustKmph")))
        vis_m = _m_from_km(_safe_float(cur.get("visibility")))
        precip = _safe_float(cur.get("precipMM"))

        cat, _ = classify_flight_rules(vis_m, None)
        return CurrentConditions(
            airport=airport.icao,  # type: ignore[arg-type]
            observedAtUtc=_utc_now_iso(),
            temperatureC=temp_c,
            dewpointC=dew_c,
            pressureHpa=pressure,
            windDirDeg=wind_dir,
            windSpeedKt=wind_kt,
            windGustKt=gust_kt,
            visibilityM=vis_m,
            ceilingFtAgl=None,
            flightRules=map_rules(cat),
            rawMetar=None,
        )

    # Airports: use latest NOAA METAR.
    metar_text = fetch_latest_metar(airport.icao, cache=cache, ttl_s=600)
    parsed = parse_metar(metar_text.raw_metar)
    cat, _ = classify_flight_rules(parsed.visibility_m, parsed.ceiling_ft_agl)

    return CurrentConditions(
        airport=airport.icao,  # type: ignore[arg-type]
        observedAtUtc=(metar_text.reported_at_utc.isoformat() + "Z") if metar_text.reported_at_utc else _utc_now_iso(),
        temperatureC=parsed.temperature_c,
        dewpointC=parsed.dewpoint_c,
        pressureHpa=parsed.qnh_hpa,
        windDirDeg=parsed.wind_dir_deg,
        windSpeedKt=parsed.wind_speed_kt,
        windGustKt=parsed.wind_gust_kt,
        visibilityM=parsed.visibility_m,
        ceilingFtAgl=parsed.ceiling_ft_agl,
        flightRules=map_rules(cat),
        rawMetar=metar_text.raw_metar,
    )


def get_alerts(icao: str) -> List[Alert]:
    c = get_current_conditions(icao)
    alerts: List[Alert] = []
    ts = _utc_now_iso()

    if c.visibilityM is not None and c.visibilityM < 5000:
        alerts.append(
            Alert(
                id="vis-low",
                level=AlertLevel.warning,
                title="Reduced visibility",
                detail="Potential IFR procedures; monitor runway operations.",
                createdAtUtc=ts,
            )
        )
    if c.ceilingFtAgl is not None and c.ceilingFtAgl < 1000:
        alerts.append(
            Alert(
                id="ceil-low",
                level=AlertLevel.warning,
                title="Low ceiling",
                detail="Expect instrument approach constraints.",
                createdAtUtc=ts,
            )
        )
    if c.windGustKt is not None and c.windGustKt >= 20:
        alerts.append(
            Alert(
                id="gusts",
                level=AlertLevel.advisory,
                title="Gusty winds",
                detail="Review crosswind limits and ramp operations.",
                createdAtUtc=ts,
            )
        )

    if not alerts:
        alerts.append(
            Alert(
                id="ok",
                level=AlertLevel.info,
                title="No operational alerts",
                detail="Conditions within normal bounds.",
                createdAtUtc=ts,
            )
        )
    return alerts


def _kt_from_kmph(kmph: float | None) -> float | None:
    if kmph is None or (isinstance(kmph, float) and math.isnan(kmph)):
        return None
    return float(kmph) / 1.852


def _m_from_km(km: float | None) -> float | None:
    if km is None or (isinstance(km, float) and math.isnan(km)):
        return None
    return float(km) * 1000.0


def _safe_float(x) -> float | None:
    try:
        if x is None:
            return None
        v = float(x)
        if math.isnan(v):
            return None
        return v
    except Exception:
        return None


def _map_rules(vis_m: float | None, ceil_ft: float | None) -> FlightRules:
    cat, _ = classify_flight_rules(vis_m, ceil_ft)
    return FlightRules(cat.value)


def get_forecast_series(icao: str, source: ForecastSource, horizon_hours: int) -> ForecastSeries:
    airport = get_airport(icao)
    api_key = get_weatheronline_api_key()
    if not api_key:
        raise RuntimeError("Missing WorldWeatherOnline API key (WEATHERONLINE_API_KEY).")

    cache = DiskHttpCache()
    client = WorldWeatherOnlineClient(api_key, cache=cache)

    days = max(1, min(14, int(math.ceil(horizon_hours / 24))))
    tp = 1 if horizon_hours <= 24 else 3 if horizon_hours <= 72 else 6

    payload = client.get_forecast(airport.wwo_query, days=days, tp=tp)
    points_api = parse_wwo_hourly_points(payload, limit_hours=horizon_hours)

    generated = _utc_now_iso()

    if source == ForecastSource.api:
        return ForecastSeries(
            airport=airport.icao,  # type: ignore[arg-type]
            source=source,
            horizonHours=horizon_hours,
            generatedAtUtc=generated,
            points=points_api,
        )

    # "model" v1: light bias-correction using latest METAR vs first API point.
    try:
        cur = get_current_conditions(airport.icao)
    except Exception:
        cur = None

    if not points_api:
        points_model: List[TimeseriesPoint] = []
    else:
        first = points_api[0]
        d_temp = (cur.temperatureC - first.temperatureC) if (cur and cur.temperatureC is not None and first.temperatureC is not None) else 0.0
        d_wind = (cur.windSpeedKt - first.windSpeedKt) if (cur and cur.windSpeedKt is not None and first.windSpeedKt is not None) else 0.0
        d_pres = (cur.pressureHpa - first.pressureHpa) if (cur and cur.pressureHpa is not None and first.pressureHpa is not None) else 0.0

        # Fade correction over time (0 at horizon end)
        points_model = []
        total = max(1, len(points_api) - 1)
        for i, p in enumerate(points_api):
            w = 1.0 - (i / total)
            temp = p.temperatureC + d_temp * w if p.temperatureC is not None else None
            wind = p.windSpeedKt + d_wind * w if p.windSpeedKt is not None else None
            pres = p.pressureHpa + d_pres * w if p.pressureHpa is not None else None
            vis = p.visibilityM
            ceil = p.ceilingFtAgl
            points_model.append(
                TimeseriesPoint(
                    tsUtc=p.tsUtc,
                    temperatureC=temp,
                    windSpeedKt=wind,
                    windGustKt=p.windGustKt,
                    visibilityM=vis,
                    pressureHpa=pres,
                    precipMm=p.precipMm,
                    ceilingFtAgl=ceil,
                    flightRules=_map_rules(vis, ceil),
                )
            )

    return ForecastSeries(
        airport=airport.icao,  # type: ignore[arg-type]
        source=source,
        horizonHours=horizon_hours,
        generatedAtUtc=generated,
        points=points_model,
    )


def parse_wwo_hourly_points(payload: dict, *, limit_hours: int) -> List[TimeseriesPoint]:
    """
    Converts WorldWeatherOnline hourly blocks into TimeseriesPoint[].
    Note: WWO times are local to the queried location; we expose them as UTC strings for now.
    Backend can be upgraded later to proper TZ conversion using returned tz info.
    """
    data = payload.get("data", {}) if isinstance(payload, dict) else {}
    days = data.get("weather", []) if isinstance(data, dict) else []
    points: List[TimeseriesPoint] = []

    for day in days:
        date = day.get("date")
        hourly = day.get("hourly", [])
        if not date or not isinstance(hourly, list):
            continue

        for h in hourly:
            t_raw = h.get("time")
            # "0", "300", "600" => HHMM
            try:
                minutes = int(t_raw)
            except Exception:
                minutes = 0
            hh = minutes // 100
            mm = minutes % 100
            ts = f"{date}T{hh:02d}:{mm:02d}:00Z"

            temp_c = _safe_float(h.get("tempC"))
            wind_kt = _kt_from_kmph(_safe_float(h.get("windspeedKmph")))
            gust_kt = _kt_from_kmph(_safe_float(h.get("WindGustKmph")))
            vis_m = _m_from_km(_safe_float(h.get("visibility")))
            pres = _safe_float(h.get("pressure"))
            precip = _safe_float(h.get("precipMM"))

            points.append(
                TimeseriesPoint(
                    tsUtc=ts,
                    temperatureC=temp_c,
                    windSpeedKt=wind_kt,
                    windGustKt=gust_kt,
                    visibilityM=vis_m,
                    pressureHpa=pres,
                    precipMm=precip,
                    ceilingFtAgl=None,
                    flightRules=_map_rules(vis_m, None),
                )
            )

    # Trim to horizon
    if limit_hours <= 0:
        return points
    points = points[: max(2, limit_hours + 1)]
    return points


_DEFAULT_SPLIT = {"train": (1997, 2012), "val": (2013, 2014), "test": (2015, 2015)}
_DEFAULT_HORIZONS = [1, 3, 6, 12, 24, 48, 72]


def _cache_dir() -> str:
    path = os.path.join("data_cache", "backtest_summaries")
    os.makedirs(path, exist_ok=True)
    return path


def _cache_key(
    icao: str,
    *,
    lookback_hours: int,
    horizons: List[int],
    split: Dict[str, Tuple[int, int]],
    version: str = "v2",
) -> str:
    hz = ",".join(str(h) for h in horizons)
    t0, t1 = split["train"]
    v0, v1 = split["val"]
    s0, s1 = split["test"]
    return f"{version}_{icao}_train{t0}-{t1}_val{v0}-{v1}_test{s0}-{s1}_lb{lookback_hours}_hz{hz}.json"


def _load_cached_summary(cache_path: str, *, ttl_s: int) -> BacktestSummary | None:
    if not os.path.exists(cache_path):
        return None
    if ttl_s >= 0:
        age = time.time() - os.path.getmtime(cache_path)
        if age > ttl_s:
            return None
    try:
        with open(cache_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return BacktestSummary.model_validate(data)
    except Exception:
        return None


def _save_cached_summary(cache_path: str, summary: BacktestSummary) -> None:
    tmp = cache_path + ".partial"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(summary.model_dump(mode="json"), f, ensure_ascii=False)
    os.replace(tmp, cache_path)


def _rh_from_temp_dewpoint(temp_c: pd.Series, dew_c: pd.Series) -> pd.Series:
    a = 17.625
    b = 243.04
    gamma_t = (a * temp_c) / (b + temp_c)
    gamma_d = (a * dew_c) / (b + dew_c)
    return (100.0 * np.exp(gamma_d - gamma_t)).clip(0.0, 100.0)


def _to_hourly_frame(icao: str, *, start_year: int, end_year: int) -> pd.DataFrame:
    station = resolve_station_by_icao(icao)
    if station is None:
        raise FileNotFoundError(f"No NOAA ISD station found for ICAO {icao}.")

    frames_cache_dir = os.path.join("data_cache", "frames")
    os.makedirs(frames_cache_dir, exist_ok=True)
    frame_cache_path = os.path.join(frames_cache_dir, f"hourly_{icao}_{start_year}-{end_year}.pkl")
    if os.path.exists(frame_cache_path) and os.path.getsize(frame_cache_path) > 0:
        try:
            cached = pd.read_pickle(frame_cache_path)
            if isinstance(cached, pd.DataFrame) and not cached.empty:
                return cached
        except Exception:
            pass

    start = dt.datetime(start_year, 1, 1)
    end = dt.datetime(end_year + 1, 1, 1)
    obs = iter_hourly_obs_from_isd(station.isd_id, start_utc=start, end_utc=end)

    rows = []
    for o in obs:
        rows.append(
            {
                "ts": o.timestamp_utc,
                "temp_c": o.temperature_c,
                "dew_c": o.dewpoint_c,
                "pressure_hpa": o.pressure_hpa,
                "wind_speed_mps": o.wind_speed_mps,
                "wind_dir_deg": o.wind_dir_deg,
                "wind_gust_mps": o.wind_gust_mps,
                "visibility_m": o.visibility_m,
                "ceiling_ft": o.ceiling_ft_agl,
                "precip_mm": o.precip_mm,
            }
        )

    df = pd.DataFrame(rows)
    if df.empty:
        return df

    df = df.sort_values("ts").set_index("ts")
    df = df[~df.index.duplicated(keep="last")]
    df = df.resample("1h").last()

    df["rh_pct"] = _rh_from_temp_dewpoint(df["temp_c"].astype(float), df["dew_c"].astype(float))
    rad = np.deg2rad(df["wind_dir_deg"].astype(float))
    df["wind_dir_sin"] = np.sin(rad)
    df["wind_dir_cos"] = np.cos(rad)

    df["hour"] = df.index.hour
    df["dow"] = df.index.dayofweek
    df["doy"] = df.index.dayofyear

    try:
        df.to_pickle(frame_cache_path)
    except Exception:
        pass

    return df


def _build_features(df: pd.DataFrame, *, lookback_hours: int) -> pd.DataFrame:
    """
    Production-oriented compact feature set for a 48h lookback without exploding dimensionality.
    Uses recent lags + rolling stats over multiple windows.
    """
    base = [
        "temp_c",
        "dew_c",
        "rh_pct",
        "pressure_hpa",
        "wind_speed_mps",
        "wind_gust_mps",
        "wind_dir_sin",
        "wind_dir_cos",
        "visibility_m",
        "ceiling_ft",
        "precip_mm",
    ]
    X = pd.DataFrame(index=df.index)

    # Last observed values (t-1)
    for c in base:
        X[f"{c}_lag1"] = df[c].shift(1)

    # A few additional lags (t-3, t-6, t-12, t-24, t-48)
    for lag in (3, 6, 12, 24, min(lookback_hours, 48)):
        for c in base:
            X[f"{c}_lag{lag}"] = df[c].shift(lag)

    # Rolling mean/std over 3h/6h/12h/24h/48h on lagged series (no leakage)
    for win in (3, 6, 12, 24, min(lookback_hours, 48)):
        lagged = df[base].shift(1)
        roll = lagged.rolling(window=win, min_periods=max(1, win // 3))
        mean = roll.mean()
        std = roll.std()
        mean.columns = [f"{c}_mean{win}" for c in base]
        std.columns = [f"{c}_std{win}" for c in base]
        X = pd.concat([X, mean, std], axis=1)

    # Simple trends
    X["temp_trend_6h"] = df["temp_c"].shift(1) - df["temp_c"].shift(7)
    X["pressure_trend_6h"] = df["pressure_hpa"].shift(1) - df["pressure_hpa"].shift(7)
    X["vis_trend_6h"] = df["visibility_m"].shift(1) - df["visibility_m"].shift(7)

    # Calendar
    X["hour"] = df["hour"]
    X["dow"] = df["dow"]
    X["doy"] = df["doy"]

    # Drop columns that are entirely missing to avoid noisy imputer warnings.
    X = X.dropna(axis=1, how="all")
    return X


def _compute_backtest_summary(
    icao: str,
    *,
    lookback_hours: int,
    horizons: List[int],
    split: Dict[str, Tuple[int, int]],
) -> BacktestSummary:
    train_start, train_end = split["train"]
    val_start, val_end = split["val"]
    test_start, test_end = split["test"]

    df = _to_hourly_frame(icao, start_year=train_start, end_year=test_end)
    if df.empty:
        raise RuntimeError("No NOAA hourly observations loaded.")

    X_all = _build_features(df, lookback_hours=lookback_hours)
    years = X_all.index.year

    train_mask = (years >= train_start) & (years <= train_end)
    val_mask = (years >= val_start) & (years <= val_end)
    test_mask = (years >= test_start) & (years <= test_end)

    # Keep this list tight so /backtest/summary stays responsive.
    # Visibility + ceiling are required for flight rules confusion/F1.
    ridge_targets = {
        "temp_c": "temp_c",
        "dew_c": "dew_c",
        "pressure_hpa": "pressure_hpa",
        "wind_speed_mps": "wind_speed_mps",
        "wind_gust_mps": "wind_gust_mps",
    }
    tree_targets = {
        "visibility_m": "visibility_m",
        "ceiling_ft": "ceiling_ft",
    }

    regression: List[RegressionMetric] = []
    classification: List[ClassificationMetric] = []

    labels = [FlightRules.VFR, FlightRules.MVFR, FlightRules.IFR, FlightRules.LIFR]
    label_to_idx = {l.value: i for i, l in enumerate(labels)}
    confusion_counts = [[0 for _ in labels] for _ in labels]

    for horizon_h in horizons:
        preds: Dict[str, Tuple[pd.Index, np.ndarray]] = {}

        # Ridge targets (fast); requires imputation for NaNs in X.
        for name, col in ridge_targets.items():
            y = df[col].shift(-horizon_h)
            mask = y.notna()
            X = X_all[mask]
            yv = y[mask]
            if X.empty:
                continue

            tr = train_mask[mask]
            te = test_mask[mask]
            X_train, y_train = X[tr], yv[tr]
            X_test, y_test = X[te], yv[te]
            if len(X_train) < 1000 or len(X_test) < 400:
                continue

            imputer = SimpleImputer(strategy="mean")
            X_train_i = imputer.fit_transform(X_train)
            X_test_i = imputer.transform(X_test)

            model = Ridge(alpha=2.0, random_state=42)
            model.fit(X_train_i, y_train)
            y_pred = model.predict(X_test_i)

            mae = float(mean_absolute_error(y_test, y_pred))
            rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))
            denom = np.where(np.asarray(y_test) == 0, 1e-6, np.asarray(y_test))
            mape = float(np.mean(np.abs((np.asarray(y_test) - np.asarray(y_pred)) / denom)) * 100.0)
            regression.append(
                RegressionMetric(
                    horizonHours=horizon_h,
                    target=name,
                    mae=mae,
                    rmse=rmse,
                    mapePct=mape,
                    n=int(len(y_test)),
                )
            )

            preds[name] = (X_test.index, np.asarray(y_pred))

        # Tree targets (slower, but handles missing X well). Needed for flight rules.
        for name, col in tree_targets.items():
            y = df[col].shift(-horizon_h)
            mask = y.notna()
            X = X_all[mask]
            yv = y[mask]
            if X.empty:
                continue

            tr = train_mask[mask]
            te = test_mask[mask]
            X_train, y_train = X[tr], yv[tr]
            X_test, y_test = X[te], yv[te]
            if len(X_train) < 1000 or len(X_test) < 400:
                continue

            model = HistGradientBoostingRegressor(
                loss="squared_error",
                max_depth=6,
                learning_rate=0.08,
                max_iter=90,
                random_state=42,
            )
            model.fit(X_train, y_train)
            y_pred = model.predict(X_test)

            mae = float(mean_absolute_error(y_test, y_pred))
            rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))
            denom = np.where(np.asarray(y_test) == 0, 1e-6, np.asarray(y_test))
            mape = float(np.mean(np.abs((np.asarray(y_test) - np.asarray(y_pred)) / denom)) * 100.0)
            regression.append(
                RegressionMetric(
                    horizonHours=horizon_h,
                    target=name,
                    mae=mae,
                    rmse=rmse,
                    mapePct=mape,
                    n=int(len(y_test)),
                )
            )

            preds[name] = (X_test.index, np.asarray(y_pred))

        # Flight rules derived using the exact same timestamps for vis + ceiling.
        if "visibility_m" in preds and "ceiling_ft" in preds:
            vis_idx, vis_pred = preds["visibility_m"]
            ceil_idx, ceil_pred = preds["ceiling_ft"]
            common = vis_idx.intersection(ceil_idx)
            if common.empty:
                continue

            # True values from df shifted
            t_vis = df["visibility_m"].shift(-horizon_h).reindex(common)
            t_ceil = df["ceiling_ft"].shift(-horizon_h).reindex(common)
            p_vis = pd.Series(vis_pred, index=vis_idx).reindex(common)
            p_ceil = pd.Series(ceil_pred, index=ceil_idx).reindex(common)

            y_true_cls: List[str] = []
            y_pred_cls: List[str] = []

            for tv, tc, pv, pc in zip(t_vis.values, t_ceil.values, p_vis.values, p_ceil.values):
                if pd.isna(tv) or pd.isna(tc) or pd.isna(pv) or pd.isna(pc):
                    continue
                true_cat, _ = classify_flight_rules(float(tv), float(tc))
                pred_cat, _ = classify_flight_rules(float(pv), float(pc))
                if true_cat == PyFlightRules.UNKNOWN or pred_cat == PyFlightRules.UNKNOWN:
                    continue
                y_true_cls.append(true_cat.value)
                y_pred_cls.append(pred_cat.value)

            if y_true_cls:
                acc = float(np.mean(np.array(y_true_cls) == np.array(y_pred_cls)))
                f1 = float(f1_score(y_true_cls, y_pred_cls, labels=[l.value for l in labels], average="macro"))
                classification.append(ClassificationMetric(horizonHours=horizon_h, accuracy=acc, f1=f1, n=len(y_true_cls)))

                if horizon_h == 24:
                    for t, p in zip(y_true_cls, y_pred_cls):
                        confusion_counts[label_to_idx[t]][label_to_idx[p]] += 1

    return BacktestSummary(
        airport=icao,  # type: ignore[arg-type]
        trainYears=f"{train_start}-{train_end}",
        valYears=f"{val_start}-{val_end}",
        testYears=f"{test_start}" if test_start == test_end else f"{test_start}-{test_end}",
        generatedAtUtc=_utc_now_iso(),
        regression=regression,
        classification=classification,
        confusion=ConfusionMatrix(labels=labels, counts=confusion_counts),
    )


def get_backtest_summary(
    icao: str,
    *,
    lookback_hours: int = 48,
    horizons: List[int] | None = None,
    split: Dict[str, Tuple[int, int]] | None = None,
    force_recompute: bool = False,
) -> BacktestSummary:
    airport = get_airport(icao)
    if airport.icao == "NYAB":
        raise FileNotFoundError("Backtesting is not available for NYAB (Nyabihu site) because there is no METAR/ISD station.")
    horizons = horizons or list(_DEFAULT_HORIZONS)
    split = split or dict(_DEFAULT_SPLIT)

    ttl_s = int(os.getenv("BACKTEST_CACHE_TTL_S", "21600"))  # 6 hours
    cache_name = _cache_key(airport.icao, lookback_hours=lookback_hours, horizons=horizons, split=split)
    cache_path = os.path.join(_cache_dir(), cache_name)

    if not force_recompute:
        cached = _load_cached_summary(cache_path, ttl_s=ttl_s)
        if cached is not None:
            return cached

    summary = _compute_backtest_summary(airport.icao, lookback_hours=lookback_hours, horizons=horizons, split=split)
    _save_cached_summary(cache_path, summary)
    return summary
