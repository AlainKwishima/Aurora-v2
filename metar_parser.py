from __future__ import annotations

import math
import re
from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class MetarParsed:
    wind_dir_deg: Optional[float]
    wind_speed_kt: Optional[float]
    wind_gust_kt: Optional[float]
    visibility_m: Optional[float]
    temperature_c: Optional[float]
    dewpoint_c: Optional[float]
    qnh_hpa: Optional[float]
    ceiling_ft_agl: Optional[float]


_WIND_RE = re.compile(r"\b(\d{3}|VRB)(\d{2,3})(G(\d{2,3}))?KT\b")
_VIS_M_RE = re.compile(r"\b(\d{4})\b")  # common outside US; e.g. 8000, 9999
_VIS_SM_RE = re.compile(r"\b(P?\d+(?:\s\d/\d)?|\d/\d)SM\b")
_TEMP_DEW_RE = re.compile(r"\b(M?\d{2})/(M?\d{2})\b")
_QNH_RE = re.compile(r"\bQ(\d{4})\b")
_CLOUD_RE = re.compile(r"\b(FEW|SCT|BKN|OVC)(\d{3})\b")
_VV_RE = re.compile(r"\bVV(\d{3})\b")


def _to_c(temp_token: str) -> float:
    if temp_token.startswith("M"):
        return -float(temp_token[1:])
    return float(temp_token)


def _sm_to_miles(value: str) -> float:
    value = value.strip()
    if value.startswith("P"):
        value = value[1:]
    if " " in value:
        whole, frac = value.split(" ", 1)
        num, den = frac.split("/", 1)
        return float(whole) + float(num) / float(den)
    if "/" in value:
        num, den = value.split("/", 1)
        return float(num) / float(den)
    return float(value)


def parse_metar(raw: str) -> MetarParsed:
    raw = (raw or "").strip()
    if not raw:
        raise ValueError("Empty METAR.")

    wind_dir = wind_speed = wind_gust = None
    m = _WIND_RE.search(raw)
    if m:
        dir_tok = m.group(1)
        wind_dir = None if dir_tok == "VRB" else float(dir_tok)
        wind_speed = float(m.group(2))
        wind_gust = float(m.group(4)) if m.group(4) else None

    visibility_m = None
    if "CAVOK" in raw:
        visibility_m = 10000.0
    else:
        m_sm = _VIS_SM_RE.search(raw)
        if m_sm:
            miles = _sm_to_miles(m_sm.group(1))
            visibility_m = miles * 1609.344
        else:
            # Heuristic: the first standalone 4-digit group after wind is usually visibility in meters.
            # Exclude common runway visual range (Rxx/....) patterns by requiring word boundaries only.
            m_vis = _VIS_M_RE.search(raw)
            if m_vis:
                vis = int(m_vis.group(1))
                visibility_m = 10000.0 if vis == 9999 else float(vis)

    temperature_c = dewpoint_c = None
    m = _TEMP_DEW_RE.search(raw)
    if m:
        temperature_c = _to_c(m.group(1))
        dewpoint_c = _to_c(m.group(2))

    qnh_hpa = None
    m = _QNH_RE.search(raw)
    if m:
        qnh_hpa = float(int(m.group(1)))

    # Ceiling: lowest BKN/OVC layer, else VV if present, else None (or high if CAVOK).
    ceiling_ft = None
    vv = _VV_RE.search(raw)
    if vv:
        ceiling_ft = float(int(vv.group(1)) * 100)
    else:
        layers = []
        for cov, h in _CLOUD_RE.findall(raw):
            if cov in ("BKN", "OVC"):
                layers.append(int(h) * 100)
        if layers:
            ceiling_ft = float(min(layers))
        elif "CAVOK" in raw:
            ceiling_ft = 5000.0

    return MetarParsed(
        wind_dir_deg=wind_dir,
        wind_speed_kt=wind_speed,
        wind_gust_kt=wind_gust,
        visibility_m=visibility_m,
        temperature_c=temperature_c,
        dewpoint_c=dewpoint_c,
        qnh_hpa=qnh_hpa,
        ceiling_ft_agl=ceiling_ft,
    )

