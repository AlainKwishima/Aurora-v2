from __future__ import annotations

import argparse
import datetime as dt
from dataclasses import asdict
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error

from aviation_rules import classify_flight_rules
from aviation_rules import FlightRules
from noaa_isd_loader import iter_hourly_obs_from_isd
from noaa_isd_stations import resolve_station_by_icao


HORIZONS_HOURS = [1, 3, 6, 12, 24]


def rh_from_temp_dewpoint(temp_c: float, dew_c: float) -> float:
    # Magnus formula (over water); outputs RH in %
    a = 17.625
    b = 243.04
    gamma_t = (a * temp_c) / (b + temp_c)
    gamma_d = (a * dew_c) / (b + dew_c)
    rh = 100.0 * np.exp(gamma_d - gamma_t)
    return float(np.clip(rh, 0.0, 100.0))


def to_hourly_frame(obs) -> pd.DataFrame:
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

    # Resample to hourly; prefer last known within the hour.
    df = df.resample("1h").last()

    # Derived features
    df["rh_pct"] = np.where(
        df["temp_c"].notna() & df["dew_c"].notna(),
        [rh_from_temp_dewpoint(t, d) if t is not None and d is not None else np.nan for t, d in zip(df["temp_c"], df["dew_c"])],
        np.nan,
    )

    # Wind direction as cyclic features
    rad = np.deg2rad(df["wind_dir_deg"].astype(float))
    df["wind_dir_sin"] = np.sin(rad)
    df["wind_dir_cos"] = np.cos(rad)

    df["hour"] = df.index.hour
    df["dow"] = df.index.dayofweek
    df["doy"] = df.index.dayofyear

    return df


def make_supervised(df: pd.DataFrame, lookback_hours: int, horizon_h: int, target_cols: List[str]) -> Tuple[pd.DataFrame, pd.DataFrame]:
    # Build lag features for last N hours
    feats = pd.DataFrame(index=df.index)
    base_cols = [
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
        "hour",
        "dow",
        "doy",
    ]

    for lag in range(1, lookback_hours + 1):
        shifted = df[base_cols].shift(lag)
        shifted.columns = [f"{c}_lag{lag}" for c in shifted.columns]
        feats = pd.concat([feats, shifted], axis=1)

    y = df[target_cols].shift(-horizon_h)

    return feats, y


def evaluate_backtest(df: pd.DataFrame, *, lookback_hours: int, split_years: Dict[str, Tuple[int, int]]):
    target_cols = ["temp_c", "dew_c", "pressure_hpa", "wind_speed_mps", "wind_gust_mps", "visibility_m", "precip_mm", "ceiling_ft"]

    results = []
    for horizon in HORIZONS_HOURS:
        X_all, Y_all = make_supervised(df, lookback_hours, horizon, target_cols)
        if X_all.empty:
            continue

        years = X_all.index.year
        train_start, train_end = split_years["train"]
        val_start, val_end = split_years["val"]
        test_start, test_end = split_years["test"]

        train_mask_all = (years >= train_start) & (years <= train_end)
        val_mask_all = (years >= val_start) & (years <= val_end)
        test_mask_all = (years >= test_start) & (years <= test_end)

        preds_test = {}
        y_test = {}

        for col in target_cols:
            y_col = Y_all[col]
            mask_col = y_col.notna()
            X = X_all[mask_col]
            y = y_col[mask_col]

            years_col = X.index.year
            train_mask = train_mask_all[mask_col]
            test_mask = test_mask_all[mask_col]

            X_train, y_train = X[train_mask], y[train_mask]
            X_test, y_true = X[test_mask], y[test_mask]

            if len(X_train) < 500 or len(X_test) < 200:
                continue

            model = HistGradientBoostingRegressor(
                loss="squared_error",
                max_depth=6,
                learning_rate=0.08,
                max_iter=350,
                random_state=42,
            )
            model.fit(X_train, y_train)
            preds_test[col] = model.predict(X_test)
            y_test[col] = y_true.values

        # Regression metrics
        for col, y_pred in preds_test.items():
            if col == "flight_rules":
                continue
            y_true = y_test[col]
            mae = mean_absolute_error(y_true, y_pred)
            rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
            denom = np.where(np.asarray(y_true) == 0, 1e-6, np.asarray(y_true))
            mape = float(np.mean(np.abs((np.asarray(y_true) - np.asarray(y_pred)) / denom)) * 100.0)
            results.append({"horizon_h": horizon, "target": col, "mae": mae, "rmse": rmse, "mape_pct": mape})

        # Flight rules metrics (derived) on test
        if "visibility_m" in preds_test and "ceiling_ft" in preds_test and "visibility_m" in y_test and "ceiling_ft" in y_test:
            n = min(len(preds_test["visibility_m"]), len(preds_test["ceiling_ft"]), len(y_test["visibility_m"]), len(y_test["ceiling_ft"]))
            derived = []
            derived_true = []
            for i in range(n):
                cat_p, _ = classify_flight_rules(float(preds_test["visibility_m"][i]), float(preds_test["ceiling_ft"][i]))
                cat_t, _ = classify_flight_rules(float(y_test["visibility_m"][i]), float(y_test["ceiling_ft"][i]))
                if cat_p == FlightRules.UNKNOWN or cat_t == FlightRules.UNKNOWN:
                    continue
                derived.append(cat_p.value)
                derived_true.append(cat_t.value)
            if derived_true:
                acc = float(np.mean(np.array(derived) == np.array(derived_true)))
                results.append({"horizon_h": horizon, "target": "flight_rules", "accuracy": acc, "n": len(derived_true)})

    return pd.DataFrame(results)


def main():
    parser = argparse.ArgumentParser(description="Backtest a simple multi-horizon baseline from NOAA ISD hourly data.")
    parser.add_argument("--airport", required=True, help="ICAO airport code, e.g., HRYR")
    parser.add_argument("--lookback", type=int, default=48, help="Lookback window in hours.")
    parser.add_argument("--train", default="1997-2012", help="Train years inclusive, e.g., 1997-2012")
    parser.add_argument("--val", default="2013-2014", help="Val years inclusive, e.g., 2013-2014")
    parser.add_argument("--test", default="2015-2015", help="Test years inclusive, e.g., 2015-2015")
    args = parser.parse_args()

    station = resolve_station_by_icao(args.airport)
    if station is None:
        raise SystemExit(f"No NOAA ISD station found for ICAO {args.airport}.")

    def parse_year_range(s: str) -> Tuple[int, int]:
        a, b = s.split("-", 1)
        return int(a), int(b)

    split_years = {"train": parse_year_range(args.train), "val": parse_year_range(args.val), "test": parse_year_range(args.test)}

    start_year = split_years["train"][0]
    end_year = split_years["test"][1]
    start = dt.datetime(start_year, 1, 1)
    end = dt.datetime(end_year + 1, 1, 1)

    obs = iter_hourly_obs_from_isd(station.isd_id, start_utc=start, end_utc=end)
    df = to_hourly_frame(obs)
    if df.empty:
        raise SystemExit("No observations loaded.")

    metrics = evaluate_backtest(df, lookback_hours=args.lookback, split_years=split_years)
    out_path = f"backtest_{args.airport}.csv"
    metrics.to_csv(out_path, index=False)
    print(f"Wrote metrics: {out_path}")


if __name__ == "__main__":
    main()
