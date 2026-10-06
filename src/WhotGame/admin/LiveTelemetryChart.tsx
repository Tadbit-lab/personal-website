import { useEffect, useRef, useState } from 'react'
import { gameSocket } from '../multiplayer/GameSocket'
import { adminRequest } from './adminApi'

interface TelemetrySample {
  timestamp: number
  concurrentPlayers: number
  activeRooms: number
  cardsPlayedPerMinute: number
}

interface TelemetryResponse {
  current: TelemetrySample
  history: TelemetrySample[]
}

interface MetricPoint {
  timestamp: number
  value: number
}

interface Series {
  id: 'ccu' | 'rooms' | 'latency' | 'cards'
  label: string
  color: string
  unit: string
  values: MetricPoint[]
}

const EMPTY: Series[] = [
  { id: 'ccu', label: 'Concurrent players', color: '#63d6ad', unit: '', values: [] },
  { id: 'rooms', label: 'Active game rooms', color: '#51c6d8', unit: '', values: [] },
  { id: 'latency', label: 'Socket latency', color: '#e8c872', unit: ' ms', values: [] },
  { id: 'cards', label: 'Cards played / min', color: '#8ba7ff', unit: '', values: [] },
]

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const width = 300
  const height = 58
  const max = Math.max(1, ...values)
  const min = Math.min(0, ...values)
  const spread = Math.max(1, max - min)
  const points = values.map((value, index) => {
    const x = values.length <= 1 ? width : (index / (values.length - 1)) * width
    const y = height - 4 - ((value - min) / spread) * (height - 8)
    return `${x},${y}`
  }).join(' ')
  return (
    <svg className="admin-sparkline" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Last 15 minutes">
      <line x1="0" y1={height - 1} x2={width} y2={height - 1} stroke="rgba(148,163,184,.14)" />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export default function LiveTelemetryChart() {
  const [series, setSeries] = useState<Series[]>(EMPTY)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)
  const seriesRef = useRef(series)

  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const [telemetry, latency] = await Promise.all([
          adminRequest<TelemetryResponse>('/api/admin/telemetry'),
          gameSocket.measureAdminLatency(),
        ])
        if (!active) return
        const history = Array.isArray(telemetry.history) ? telemetry.history.slice(-180) : []
        const latencyPoints = [...(seriesRef.current.find((item) => item.id === 'latency')?.values || [])]
        latencyPoints.push({ timestamp: Date.now(), value: latency })
        const cutoff = Date.now() - 15 * 60_000
        const retainedLatency = latencyPoints.filter((point) => point.timestamp >= cutoff).slice(-180)
        const nextSeries: Series[] = [
          { ...EMPTY[0], values: history.map((item) => ({ timestamp: item.timestamp, value: Number(item.concurrentPlayers) || 0 })) },
          { ...EMPTY[1], values: history.map((item) => ({ timestamp: item.timestamp, value: Number(item.activeRooms) || 0 })) },
          { ...EMPTY[2], values: retainedLatency },
          { ...EMPTY[3], values: history.map((item) => ({ timestamp: item.timestamp, value: Number(item.cardsPlayedPerMinute) || 0 })) },
        ]
        seriesRef.current = nextSeries
        setSeries(nextSeries)
        setLastUpdated(Date.now())
        setError('')
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Telemetry could not be loaded.')
      }
    }
    void refresh()
    const timer = window.setInterval(() => {
      void refresh()
    }, 5000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  return (
    <section className="admin-telemetry-grid" aria-label="Live telemetry · last 15 minutes">
      {series.map((metric) => {
        const value = metric.values[metric.values.length - 1]?.value ?? 0
        return <article className="admin-telemetry-card" key={metric.id}>
          <div className="admin-telemetry-heading">
            <span>{metric.label}</span>
            <strong>{Math.round(value)}{metric.unit}</strong>
          </div>
          <Sparkline values={metric.values.map((point) => point.value)} color={metric.color} />
          <div className="admin-telemetry-meta">
            <span>15 MIN WINDOW</span>
            <span>{metric.values.length} samples</span>
          </div>
        </article>
      })}
      <p className="admin-telemetry-status" aria-live="polite">
        {error ? `Telemetry delayed: ${error}` : lastUpdated ? `Updated ${new Date(lastUpdated).toLocaleTimeString()} · polling every 5 seconds` : 'Connecting to telemetry…'}
      </p>
    </section>
  )
}
