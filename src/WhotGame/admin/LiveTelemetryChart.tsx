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
  id: 'latency' | 'ccu' | 'rooms' | 'cards'
  label: string
  color: string
  unit: string
  values: MetricPoint[]
}

const TACTICAL_SERIES: Series[] = [
  { id: 'latency', label: 'Socket latency', color: '#f5f0e8', unit: ' ms', values: [] },
  { id: 'ccu', label: 'Concurrent players', color: '#2dd4bf', unit: '', values: [] },
  { id: 'rooms', label: 'Active game rooms', color: '#f59e0b', unit: '', values: [] },
  { id: 'cards', label: 'Cards played / min', color: '#d4a017', unit: '', values: [] },
]

function getLatencyColor(ms: number): string {
  if (ms > 500) return '#ef4444' // Muted Red
  if (ms > 200) return '#f59e0b' // Amber
  return '#f5f0e8'               // Ivory
}

function getLatencyClass(ms: number): string {
  if (ms > 500) return 'is-danger-glow'
  if (ms > 200) return 'is-warning-glow'
  return 'is-good-glow'
}

function LatencyKpiRing({ ms }: { ms: number }) {
  const size = 110
  const stroke = 8
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r

  // Map ms -> 0..1 fill ratio (capped at 1200ms)
  const fillRatio = Math.min(ms / 1200, 1)
  const offset = circumference * (1 - fillRatio)

  const color = getLatencyColor(ms)

  const label =
    ms > 1000 ? 'CRITICAL' :
      ms > 500 ? 'POOR' :
        ms > 200 ? 'ELEVATED' :
          ms > 100 ? 'GOOD' : 'EXCELLENT'

  return (
    <div className="admin-kpi-ring-container" aria-label={`Socket latency ${Math.round(ms)} milliseconds`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(148, 163, 184, 0.12)"
          strokeWidth={stroke}
        />
        {/* Fill Arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.4s ease, stroke 0.4s ease' }}
          className={ms > 500 ? 'admin-kpi-ring-pulse' : undefined}
        />
      </svg>
      <div className="admin-kpi-ring-center">
        <strong style={{ color }}>{Math.round(ms)}</strong>
        <span className="admin-kpi-ring-unit">ms</span>
        <small className="admin-kpi-ring-status" style={{ color }}>{label}</small>
      </div>
    </div>
  )
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 5) {
    return (
      <div className="admin-sparkline-placeholder">
        <span>collecting data...</span>
      </div>
    )
  }

  const width = 300
  const height = 58
  const max = Math.max(1, ...values)
  const min = Math.min(0, ...values)
  const spread = Math.max(1, max - min)

  const points = values.map((value, index) => {
    const x = values.length <= 1 ? width : (index / (values.length - 1)) * width
    const y = height - 6 - ((value - min) / spread) * (height - 12)
    return `${x},${y}`
  })

  const pointsString = points.join(' ')
  const areaPoints = `0,${height} ${pointsString} ${width},${height}`
  const gradientId = `sparkline-grad-${color.replace('#', '')}`

  return (
    <svg className="admin-sparkline" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Last 15 minutes telemetry">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" y1={height - 1} x2={width} y2={height - 1} stroke="rgba(148, 163, 184, 0.12)" />
      <polygon points={areaPoints} fill={`url(#${gradientId})`} />
      <polyline points={pointsString} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export default function LiveTelemetryChart() {
  const [series, setSeries] = useState<Series[]>(TACTICAL_SERIES)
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
          { ...TACTICAL_SERIES[0], values: retainedLatency },
          { ...TACTICAL_SERIES[1], values: history.map((item) => ({ timestamp: item.timestamp, value: Number(item.concurrentPlayers) || 0 })) },
          { ...TACTICAL_SERIES[2], values: history.map((item) => ({ timestamp: item.timestamp, value: Number(item.activeRooms) || 0 })) },
          { ...TACTICAL_SERIES[3], values: history.map((item) => ({ timestamp: item.timestamp, value: Number(item.cardsPlayedPerMinute) || 0 })) },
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

  const sampleCount = series[0]?.values.length ?? 0

  return (
    <div className="admin-telemetry-wrapper">
      <div className="admin-telemetry-top-bar">
        <span className="admin-telemetry-window-badge">15 MIN WINDOW · {sampleCount} SAMPLES</span>
        <span className="admin-telemetry-status" aria-live="polite">
          {error ? `Telemetry delayed: ${error}` : lastUpdated ? `Updated ${new Date(lastUpdated).toLocaleTimeString()}` : 'Connecting to telemetry…'}
        </span>
      </div>

      <section className="admin-telemetry-grid" aria-label="Live telemetry · last 15 minutes">
        {series.map((metric) => {
          const value = metric.values[metric.values.length - 1]?.value ?? 0
          const isLatency = metric.id === 'latency'
          const isRooms = metric.id === 'rooms'
          const valueColor = isLatency ? getLatencyColor(value) : metric.color
          const heroClass = isLatency ? `is-hero-metric ${getLatencyClass(value)}` : ''

          return (
            <article className={`admin-telemetry-card ${heroClass}`} key={metric.id}>
              <div className="admin-telemetry-heading">
                <span className="admin-metric-label">{metric.label}</span>
                {!isLatency && (
                  <strong className="admin-metric-value" style={{ color: valueColor }}>
                    {value === 0 ? (
                      <span className="admin-muted">—</span>
                    ) : (
                      <>{Math.round(value)}{metric.unit}</>
                    )}
                  </strong>
                )}
              </div>

              {isLatency ? (
                <LatencyKpiRing ms={value} />
              ) : (
                <>
                  {isRooms && value > 0 && (
                    <div className="admin-room-dots" aria-label={`${value} active rooms`}>
                      {Array.from({ length: Math.min(value, 10) }).map((_, i) => (
                        <span className="admin-room-dot" key={i} />
                      ))}
                      {value > 10 && <small className="admin-muted">+{value - 10}</small>}
                    </div>
                  )}
                  <Sparkline values={metric.values.map((point) => point.value)} color={valueColor} />
                </>
              )}
            </article>
          )
        })}
      </section>
    </div>
  )
}