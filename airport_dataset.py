from __future__ import annotations

import numpy as np
import pandas as pd

from aviation_rules import classify_flight_rules


def add_derived_columns(df: pd.DataFrame) -> pd.DataFrame:
    """
    Expects a DataFrame indexed by timestamp with (at least) columns:
      temp_c, dew_c, wind_dir_deg, visibility_m, ceiling_ft
    Adds:
      rh_pct, wind_dir_sin, wind_dir_cos, flight_rules
    """
    out = df.copy()

    # Relative humidity (%), Magnus formula (over water)
    if "temp_c" in out.columns and "dew_c" in out.columns:
        t = out["temp_c"].astype(float)
        d = out["dew_c"].astype(float)
        a = 17.625
        b = 243.04
        gamma_t = (a * t) / (b + t)
        gamma_d = (a * d) / (b + d)
        out["rh_pct"] = 100.0 * np.exp(gamma_d - gamma_t)
        out["rh_pct"] = out["rh_pct"].clip(0.0, 100.0)

    if "wind_dir_deg" in out.columns:
        rad = np.deg2rad(out["wind_dir_deg"].astype(float))
        out["wind_dir_sin"] = np.sin(rad)
        out["wind_dir_cos"] = np.cos(rad)

    if "visibility_m" in out.columns or "ceiling_ft" in out.columns:
        vis = out.get("visibility_m")
        ceil = out.get("ceiling_ft")
        cats = []
        for v, c in zip(vis if vis is not None else [None] * len(out), ceil if ceil is not None else [None] * len(out)):
            cat, _ = classify_flight_rules(v, c)
            cats.append(cat.value)
        out["flight_rules"] = cats

    return out


def build_lag_matrix(
    df: pd.DataFrame,
    *,
    lookback_hours: int,
    feature_cols: list[str],
) -> pd.DataFrame:
    """
    Builds lag features for t-1..t-lookback_hours.
    """
    feats = []
    for lag in range(1, lookback_hours + 1):
        shifted = df[feature_cols].shift(lag)
        shifted.columns = [f"{c}_lag{lag}" for c in feature_cols]
        feats.append(shifted)
    return pd.concat(feats, axis=1)


def build_multi_horizon_targets(
    df: pd.DataFrame,
    *,
    horizons_h: list[int],
    target_cols: list[str],
) -> dict[int, pd.DataFrame]:
    """
    Returns {horizon_hours: targets_df_at_t_plus_h}.
    """
    targets = {}
    for h in horizons_h:
        targets[h] = df[target_cols].shift(-h)
    return targets

