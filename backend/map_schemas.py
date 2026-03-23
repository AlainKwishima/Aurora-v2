from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field

from backend.schemas import AirportIcao, FlightRules


class LatLonBounds(BaseModel):
    lamin: float = Field(..., ge=-90, le=90)
    lomin: float = Field(..., ge=-180, le=180)
    lamax: float = Field(..., ge=-90, le=90)
    lomax: float = Field(..., ge=-180, le=180)


class FlightState(BaseModel):
    icao24: str
    callsign: Optional[str] = None
    originCountry: Optional[str] = None
    timePosition: Optional[int] = None
    lastContact: Optional[int] = None
    longitude: Optional[float] = None
    latitude: Optional[float] = None
    baroAltitudeM: Optional[float] = None
    onGround: Optional[bool] = None
    velocityMps: Optional[float] = None
    trueTrackDeg: Optional[float] = None
    verticalRateMps: Optional[float] = None
    geoAltitudeM: Optional[float] = None
    squawk: Optional[str] = None
    spi: Optional[bool] = None
    positionSource: Optional[int] = None


class FlightsResponse(BaseModel):
    fetchedAtUtc: str
    bounds: LatLonBounds
    flights: List[FlightState]


class MetarStation(BaseModel):
    airport: AirportIcao
    name: str
    lat: float
    lon: float
    observedAtUtc: str
    temperatureC: Optional[float] = None
    pressureHpa: Optional[float] = None
    windDirDeg: Optional[float] = None
    windSpeedKt: Optional[float] = None
    windGustKt: Optional[float] = None
    visibilityM: Optional[float] = None
    ceilingFtAgl: Optional[float] = None
    flightRules: FlightRules = FlightRules.UNKNOWN
    rawMetar: Optional[str] = None


class MetarStationsResponse(BaseModel):
    fetchedAtUtc: str
    stations: List[MetarStation]

