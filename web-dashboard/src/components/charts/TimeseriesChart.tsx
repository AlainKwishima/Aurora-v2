import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { TimeseriesPoint } from '../../api/types'
import { formatNumber, formatUtcTimestamp } from '../../lib/format'

type SeriesKey =
  | 'temperatureC'
  | 'windSpeedKt'
  | 'windGustKt'
  | 'visibilityM'
  | 'pressureHpa'
  | 'precipMm'
  | 'ceilingFtAgl'

export type { SeriesKey }

const keys: Record<SeriesKey, { label: string; color: string; unit?: string }> = {
  temperatureC: { label: 'Temperature', color: 'rgb(var(--accent))', unit: '°C' },
  windSpeedKt: { label: 'Wind', color: 'rgb(var(--blue))', unit: 'kt' },
  windGustKt: { label: 'Gust', color: 'rgb(var(--amber))', unit: 'kt' },
  visibilityM: { label: 'Visibility', color: 'rgb(var(--green))', unit: 'm' },
  pressureHpa: { label: 'Pressure', color: 'rgb(var(--muted))', unit: 'hPa' },
  precipMm: { label: 'Precip', color: 'rgb(var(--amber))', unit: 'mm' },
  ceilingFtAgl: { label: 'Ceiling', color: 'rgb(var(--red))', unit: 'ft' },
}

export type ChartLine = { key: string; label: string; color: string; unit?: string }

export function TimeseriesChart({
  data,
  series,
  lines,
  height = 260,
}: {
  data: Array<Record<string, any>> | TimeseriesPoint[]
  series?: SeriesKey[]
  lines?: ChartLine[]
  height?: number
}) {
  const resolvedLines: ChartLine[] = lines ?? (series ?? []).map((k) => ({ key: k, ...keys[k] }))
  const unitByLabel = new Map(resolvedLines.map((l) => [l.label, l.unit]))

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 14, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgb(var(--border))" strokeDasharray="2 6" />
          <XAxis
            dataKey="tsUtc"
            tickFormatter={(v) => formatUtcTimestamp(v).slice(11, 16)}
            tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }}
            axisLine={{ stroke: 'rgb(var(--border))' }}
            tickLine={{ stroke: 'rgb(var(--border))' }}
            minTickGap={22}
          />
          <YAxis
            tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }}
            axisLine={{ stroke: 'rgb(var(--border))' }}
            tickLine={{ stroke: 'rgb(var(--border))' }}
            width={44}
          />
          <Tooltip
            contentStyle={{
              background: 'rgb(var(--panel))',
              border: '1px solid rgb(var(--border))',
              borderRadius: 10,
              boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
            }}
            labelStyle={{ color: 'rgb(var(--muted))', fontSize: 12 }}
            itemStyle={{ color: 'rgb(var(--text))', fontSize: 12 }}
            formatter={(value: any, name: any) => {
              const label = String(name ?? '')
              if (typeof value !== 'number') return [String(value), name]
              const unit = unitByLabel.get(label) ? ` ${unitByLabel.get(label)}` : ''
              return [`${formatNumber(value)}${unit}`, label]
            }}
            labelFormatter={(label) => formatUtcTimestamp(label)}
          />
          {resolvedLines.map((l) => (
            <Line
              key={l.key}
              type="monotone"
              dataKey={l.key}
              name={l.label}
              stroke={l.color}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

