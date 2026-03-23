from __future__ import annotations

from enum import StrEnum
from typing import List, Optional

from pydantic import BaseModel, Field


class AirportIcao(StrEnum):
    HRYR = "HRYR"
    HRZA = "HRZA"
    HRYG = "HRYG"
    HRYH = "HRYH"
    NYAB = "NYAB"


class FlightRules(StrEnum):
    VFR = "VFR"
    MVFR = "MVFR"
    IFR = "IFR"
    LIFR = "LIFR"
    UNKNOWN = "UNKNOWN"


class ForecastSource(StrEnum):
    model = "model"
    api = "api"


class CurrentConditions(BaseModel):
    airport: AirportIcao
    observedAtUtc: str
    temperatureC: Optional[float] = None
    dewpointC: Optional[float] = None
    pressureHpa: Optional[float] = None
    windDirDeg: Optional[float] = None
    windSpeedKt: Optional[float] = None
    windGustKt: Optional[float] = None
    visibilityM: Optional[float] = None
    ceilingFtAgl: Optional[float] = None
    flightRules: FlightRules = FlightRules.UNKNOWN
    rawMetar: Optional[str] = None


class AlertLevel(StrEnum):
    info = "info"
    advisory = "advisory"
    warning = "warning"


class Alert(BaseModel):
    id: str
    level: AlertLevel
    title: str
    detail: Optional[str] = None
    createdAtUtc: str


class TimeseriesPoint(BaseModel):
    tsUtc: str
    temperatureC: Optional[float] = None
    windSpeedKt: Optional[float] = None
    windGustKt: Optional[float] = None
    visibilityM: Optional[float] = None
    pressureHpa: Optional[float] = None
    precipMm: Optional[float] = None
    ceilingFtAgl: Optional[float] = None
    flightRules: Optional[FlightRules] = None


class ForecastSeries(BaseModel):
    airport: AirportIcao
    source: ForecastSource
    horizonHours: int = Field(ge=1, le=336)
    generatedAtUtc: str
    points: List[TimeseriesPoint]


class RegressionMetric(BaseModel):
    horizonHours: int
    target: str
    mae: float
    rmse: float
    mapePct: float
    n: int


class ClassificationMetric(BaseModel):
    horizonHours: int
    accuracy: float
    f1: float
    n: int


class ConfusionMatrix(BaseModel):
    labels: List[FlightRules]
    counts: List[List[int]]


class BacktestSummary(BaseModel):
    airport: AirportIcao
    trainYears: str
    valYears: str
    testYears: str
    generatedAtUtc: str
    regression: List[RegressionMetric]
    classification: List[ClassificationMetric]
    confusion: ConfusionMatrix
