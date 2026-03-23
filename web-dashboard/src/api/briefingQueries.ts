import { useQueries, useQuery } from '@tanstack/react-query'
import type { AirportIcao } from './types'
import { getAirportBriefing } from './briefing'

export function useAirportBriefing(airport: AirportIcao) {
  return useQuery({
    queryKey: ['briefing', airport],
    queryFn: () => getAirportBriefing(airport),
    refetchInterval: 60_000,
  })
}

export function useMultiAirportBriefings(airports: AirportIcao[]) {
  return useQueries({
    queries: airports.map((a) => ({
      queryKey: ['briefing', a],
      queryFn: () => getAirportBriefing(a),
      staleTime: 30_000,
      refetchInterval: 60_000,
    })),
  })
}

