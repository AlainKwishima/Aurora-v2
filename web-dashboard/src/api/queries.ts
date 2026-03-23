import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { AirportIcao, Alert, BacktestSummary, CurrentConditions, ForecastSeries, ForecastSource } from './types'
import { api } from './client'

export function useCurrentConditions(airport: AirportIcao) {
  return useQuery<CurrentConditions>({
    queryKey: ['current', airport],
    queryFn: () => api.getCurrent(airport),
    refetchInterval: 60_000,
  })
}

export function useAlerts(airport: AirportIcao) {
  return useQuery<Alert[]>({
    queryKey: ['alerts', airport],
    queryFn: () => api.getAlerts(airport),
    refetchInterval: 60_000,
  })
}

export function useForecast(airport: AirportIcao, source: ForecastSource, horizonHours: number, enabled = true) {
  return useQuery<ForecastSeries>({
    queryKey: ['forecast', airport, source, horizonHours],
    queryFn: () => api.getForecast(airport, source, horizonHours),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useBacktestSummary(airport: AirportIcao) {
  return useQuery<BacktestSummary>({
    queryKey: ['backtest', airport],
    queryFn: () => api.getBacktestSummary(airport),
  })
}
