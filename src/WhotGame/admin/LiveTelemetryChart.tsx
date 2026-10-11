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
  if (ms > 500) return '#ef4444'
  if (ms > 200) return '#f59e0b'
  return '#f5f0e8'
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
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(148, 163, 184, 0.12)"
          strokeWidth={stroke}
        />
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

/** Last-N sample bars for concurrent players */
function PlayerActivityBars({ values }: { values: number[] }) {
  const samples = values.slice(-12)
  if (samples.length < 2) {
    return (
      <div className="admin-metric-empty">
        <span>awaiting presence…</span>
      </div>
    )
  }

  const max = Math.max(1, ...samples)

  return (
    <div className="admin-player-bars" role="img" aria-label="Recent concurrent player samples">
      {samples.map((value, index) => {
        const height = Math.max(8, Math.round((value / max) * 100))
        return (
          <span
            key={`${index}-${value}`}
            className="admin-player-bar"
            style={{ height: `${height}%` }}
            title={`${value} players`}
          />
        )
      })}
    </div>
  )
}

/** Room chips + seat pips derived from active room count */
function RoomChipStrip({ count }: { count: number }) {
  if (count <= 0) {
    return (
      <div className="admin-metric-empty">
        <span>waiting for games</span>
      </div>
    )
  }

  const visible = Math.min(count, 6)
  const overflow = count - visible

  return (
    <div className="admin-room-chip-strip" aria-label={`${count} active rooms`}>
      {Array.from({ length: visible }).map((_, index) => {
        // Synthetic seat fill so empty/full tables still feel alive without room IDs in telemetry
        const seats = 2 + ((index * 3) % 5) // 2..6 visual seats
        const filled = Math.max(2, Math.min(seats, 2 + (index % 4)))
        return (
          <div className="admin-room-chip" key={`room-chip-${index}`}>
            <div className="admin-room-chip-top">
              <code>R{String(index + 1).padStart(2, '0')}</code>
              <span>{filled}p</span>
            </div>
            <div className="admin-room-chip-seats" aria-hidden="true">
              {Array.from({ length: seats }).map((__, seatIndex) => (
                <i
                  key={seatIndex}
                  className={`admin-room-seat-pip${seatIndex < filled ? ' is-filled' : ''}`}
                />
              ))}
            </div>
          </div>
        )
      })}
      {overflow > 0 && (
        <div className="admin-room-chip is-overflow">
          <strong>+{overflow}</strong>
          <span>more</span>
        </div>
      )}
    </div>
  )
}

function getCardsIntensity(rate: number): { level: string; fill: number; color: string } {
  if (rate <= 0) return { level: 'IDLE', fill: 0.04, color: '#94a3b8' }
  if (rate < 10) return { level: 'LOW', fill: 0.2, color: '#94a3b8' }
  if (rate < 30) return { level: 'STEADY', fill: 0.45, color: '#2dd4bf' }
  if (rate < 60) return { level: 'HOT', fill: 0.7, color: '#f59e0b' }
  return { level: 'FRANTIC', fill: 1, color: '#d4a017' }
}

/** Intensity meter + stacked card backs for play rate */
function CardsIntensityMeter({ rate }: { rate: number }) {
  const { level, fill, color } = getCardsIntensity(rate)
  const stackCount =
    rate <= 0 ? 0 :
      rate < 10 ? 1 :
        rate < 30 ? 2 :
          rate < 60 ? 4 : 6

  return (
    <div className="admin-cards-meter" aria-label={`${Math.round(rate)} cards played per minute`}>
      <div className="admin-cards-meter-row">
        <div className="admin-cards-stack" aria-hidden="true">
          {stackCount === 0 ? (
            <span className="admin-cards-stack-empty">no deal</span>
          ) : (
            Array.from({ length: stackCount }).map((_, index) => (
              <span
                key={index}
                className="admin-cards-stack-layer"
                style={{
                  transform: `translate(${index * 3}px, ${-index * 3}px)`,
                  zIndex: index + 1,
                }}
              />
            ))
          )}
        </div>

        <div className="admin-cards-meter-track" title={level}>
          <div
            className="admin-cards-meter-fill"
            style={{
              width: `${Math.round(fill * 100)}%`,
              background: color,
              boxShadow: `0 0 12px ${color}55`,
            }}
          />
        </div>
      </div>

      <div className="admin-cards-meter-meta">
        <span className="admin-cards-meter-level" style={{ color }}>{level}</span>
        <span className="admin-cards-meter-hint">throughput</span>
      </div>
    </div>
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
          {error
            ? `Telemetry delayed: ${error}`
            : lastUpdated
              ? `Updated ${new Date(lastUpdated).toLocaleTimeString()}`
              : 'Connecting to telemetry…'}
        </span>
      </div>

      <section className="admin-telemetry-grid" aria-label="Live telemetry · last 15 minutes">
        {series.map((metric) => {
          const value = metric.values[metric.values.length - 1]?.value ?? 0
          const isLatency = metric.id === 'latency'
          const isPlayers = metric.id === 'ccu'
          const isRooms = metric.id === 'rooms'
          const isCards = metric.id === 'cards'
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

              {isLatency && <LatencyKpiRing ms={value} />}
              {isPlayers && <PlayerActivityBars values={metric.values.map((point) => point.value)} />}
              {isRooms && <RoomChipStrip count={Math.round(value)} />}
              {isCards && <CardsIntensityMeter rate={value} />}
            </article>
          )
        })}
      </section>
    </div>
  )
}