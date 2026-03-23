import type { FlightRules } from '../../api/types'
import { Badge } from '../ui/Badge'

function toneFor(r: FlightRules) {
  switch (r) {
    case 'VFR':
      return 'vfr'
    case 'MVFR':
      return 'mvfr'
    case 'IFR':
      return 'ifr'
    case 'LIFR':
      return 'lifr'
    default:
      return 'neutral'
  }
}

export function FlightRulesBadge({ rules }: { rules: FlightRules }) {
  return <Badge tone={toneFor(rules)}>{rules}</Badge>
}

