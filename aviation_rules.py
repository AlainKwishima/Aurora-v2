from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum
from typing import Optional, Tuple
import math


class FlightRules(StrEnum):
    VFR = "VFR"
    MVFR = "MVFR"
    IFR = "IFR"
    LIFR = "LIFR"
    UNKNOWN = "UNKNOWN"


@dataclass(frozen=True)
class FlightRulesThresholds:
    """
    Standard ICAO-style thresholds (commonly used operationally).

    Visibility in meters, ceiling in feet AGL.
    - LIFR: vis < 1600 m OR ceiling < 500 ft
    - IFR:  vis < 5000 m OR ceiling < 1000 ft
    - MVFR: vis < 8000 m OR ceiling < 3000 ft
    - VFR:  otherwise
    """

    lifr_vis_m: int = 1600
    ifr_vis_m: int = 5000
    mvfr_vis_m: int = 8000

    lifr_ceiling_ft: int = 500
    ifr_ceiling_ft: int = 1000
    mvfr_ceiling_ft: int = 3000


def classify_flight_rules(
    visibility_m: Optional[float],
    ceiling_ft_agl: Optional[float],
    *,
    thresholds: FlightRulesThresholds = FlightRulesThresholds(),
) -> Tuple[FlightRules, str]:
    """
    Applies the 'worst-of' rule when visibility and ceiling disagree.
    Returns: (category, rationale)
    """
    if isinstance(visibility_m, float) and math.isnan(visibility_m):
        visibility_m = None
    if isinstance(ceiling_ft_agl, float) and math.isnan(ceiling_ft_agl):
        ceiling_ft_agl = None

    if visibility_m is None and ceiling_ft_agl is None:
        return FlightRules.UNKNOWN, "Missing visibility and ceiling."

    vis = visibility_m
    ceil = ceiling_ft_agl

    def class_from_vis(v: Optional[float]) -> Optional[FlightRules]:
        if v is None:
            return None
        if v < thresholds.lifr_vis_m:
            return FlightRules.LIFR
        if v < thresholds.ifr_vis_m:
            return FlightRules.IFR
        if v < thresholds.mvfr_vis_m:
            return FlightRules.MVFR
        return FlightRules.VFR

    def class_from_ceil(c: Optional[float]) -> Optional[FlightRules]:
        if c is None:
            return None
        if c < thresholds.lifr_ceiling_ft:
            return FlightRules.LIFR
        if c < thresholds.ifr_ceiling_ft:
            return FlightRules.IFR
        if c < thresholds.mvfr_ceiling_ft:
            return FlightRules.MVFR
        return FlightRules.VFR

    vis_class = class_from_vis(vis)
    ceil_class = class_from_ceil(ceil)

    if vis_class is None:
        return ceil_class or FlightRules.UNKNOWN, "Classified from ceiling only."
    if ceil_class is None:
        return vis_class, "Classified from visibility only."

    order = [FlightRules.LIFR, FlightRules.IFR, FlightRules.MVFR, FlightRules.VFR]
    worst = vis_class if order.index(vis_class) < order.index(ceil_class) else ceil_class
    return worst, "Worst-of visibility and ceiling."
