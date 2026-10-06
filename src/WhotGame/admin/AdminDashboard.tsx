import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { AdminMark } from '../PlayerIdentityBadge'
import { gameSocket, type AdminDataResponse } from '../multiplayer/GameSocket'
import './admin.css'

function ensureArray<T = any>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (value && typeof value === 'object') return Object.values(value as Record<string, T>)
  return []
}

interface ActiveRoom {
  id?: string
  roomId: string
  playerCount: number
  players?: string[]
  status?: string
  createdAt?: string | number
}

function formatUptime(seconds?: number): string {
  if (seconds === undefined || seconds === null) return 'N/A'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}h ${m}m ${s}s`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { isAdmin, loading: authLoading } = useAuth()
  const [data, setData] = useState<AdminDataResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const loadAdminTelemetry = useCallback(async () => {
    try {
      const res = await gameSocket.requestAdminData()
      setData(res)
      setError(null)
    } catch (socketErr) {
      console.warn('Socket admin fetch failed, attempting REST fallback:', socketErr)
      const serverUrl = (import.meta.env.VITE_GAME_SERVER_URL || 'http://localhost:3001').replace(/\/$/, '')
      try {
        const response = await fetch(`${serverUrl}/api/admin/data`, {
          headers: { 'Content-Type': 'application/json' },
        })
        if (!response.ok) {
          throw new Error(`Server returned ${response.status}`)
        }
        const restData = await response.json()
        setData(restData)
        setError(null)
      } catch (restErr: unknown) {
        const message = restErr instanceof Error ? restErr.message : 'Failed to fetch admin telemetry'
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  const handleRefresh = () => {
    setLoading(true)
    loadAdminTelemetry()
  }

  useEffect(() => {
    if (!isAdmin) return

    let cancelled = false
    const run = async () => {
      try {
        const res = await gameSocket.requestAdminData()
        if (!cancelled) {
          setData(res)
          setError(null)
        }
      } catch {
        const serverUrl = (import.meta.env.VITE_GAME_SERVER_URL || 'http://localhost:3001').replace(/\/$/, '')
        try {
          const response = await fetch(`${serverUrl}/api/admin/data`, {
            headers: { 'Content-Type': 'application/json' },
          })
          if (response.ok) {
            const restData = await response.json()
            if (!cancelled) {
              setData(restData)
              setError(null)
            }
          } else if (!cancelled) {
            setError(`Server returned ${response.status}`)
          }
        } catch (restErr: unknown) {
          if (!cancelled) {
            setError(restErr instanceof Error ? restErr.message : 'Failed to fetch admin telemetry')
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    run()

    return () => {
      cancelled = true
    }
  }, [isAdmin])

  if (authLoading) {
    return (
      <div className="admin-page" style={{ display: 'grid', placeItems: 'center' }}>
        <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 13, color: '#94a3b8' }}>
          VERIFYING ACCESS...
        </span>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="admin-page" style={{ display: 'grid', placeItems: 'center' }}>
        <main className="admin-container" style={{ maxWidth: 540, width: '100%' }}>
          <div className="admin-header-row" style={{ display: 'grid', gap: 16 }}>
            <div className="admin-title-wrap">
              <span className="admin-eyebrow">ACCESS DENIED</span>
              <h1 className="admin-title">Admin dashboard unavailable</h1>
            </div>
            <p style={{ color: '#cbd5e1', margin: 0 }}>
              Your account does not have admin access for this server.
            </p>
            <button type="button" className="admin-refresh-btn" onClick={() => navigate('/whot/menu')}>
              Back to Menu
            </button>
          </div>
        </main>
      </div>
    )
  }

  const rawRooms = ensureArray<ActiveRoom>(data?.activeRooms ?? data?.rooms ?? data)
  const activeRooms: ActiveRoom[] = rawRooms.map((room) => ({
    roomId: String(room?.roomId || room?.id || 'unknown'),
    playerCount: Number(room?.playerCount ?? room?.players?.length ?? 0),
    players: Array.isArray(room?.players) ? room.players as string[] : [],
    status: typeof room?.status === 'string' ? room.status : 'Active',
    createdAt: room?.createdAt,
  }))
  const queueSize = Number(data?.queueSize ?? data?.queueCount ?? 0)
  const uptime = Number(data?.uptime ?? data?.uptimeSeconds ?? 0)
  const totalConnections = Number(data?.totalConnections ?? activeRooms.reduce((acc, room) => acc + (Number.isFinite(room.playerCount) ? room.playerCount : 0), 0))

  return (
    <div className="admin-page">
      {/* Navigation */}
      <nav className="admin-nav">
        <Link to="/whot/menu" className="menu-back-link" title="Return to Menu">
          <span>Whot Menu</span>
        </Link>
        <span className="admin-access-badge"><AdminMark />ADMIN ACCESS</span>
      </nav>

      <main className="admin-container">
        {/* Header */}
        <div className="admin-header-row">
          <div className="admin-title-wrap">
            <span className="admin-eyebrow">MONITORING CONSOLE</span>
            <h1 className="admin-title">Admin Dashboard</h1>
          </div>

          <div className="admin-actions">
            <button
              type="button"
              className="admin-refresh-btn"
              onClick={handleRefresh}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {error && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#fca5a5',
              padding: '12px 16px',
              borderRadius: '8px',
              fontSize: '13px',
              marginBottom: '1.5rem',
            }}
          >
            {error} (Check if the live game server is running)
          </div>
        )}

        {/* Stats Grid */}
        <section className="admin-stats-grid" aria-label="System Metrics">
          <div className="admin-stat-card">
            <div className="admin-stat-label">Active Rooms</div>
            <div className="admin-stat-value">{activeRooms.length}</div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-label">Queue Size</div>
            <div className="admin-stat-value">{queueSize}</div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-label">Total Connected Players</div>
            <div className="admin-stat-value">{totalConnections}</div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-label">Server Uptime</div>
            <div className="admin-stat-value">{formatUptime(uptime)}</div>
          </div>
        </section>

        {/* Active Rooms Table */}
        <section className="admin-rooms-section" aria-label="Active Rooms">
          <div className="admin-section-heading">
            <h2 className="admin-section-title">Active Match Rooms</h2>
            <span style={{ fontSize: '12px', fontFamily: "'DM Mono', monospace", color: '#94a3b8' }}>
              {activeRooms.length} Total
            </span>
          </div>

          {activeRooms.length === 0 ? (
            <div className="admin-empty-state">
              <span>No active rooms</span>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Room ID</th>
                    <th>Players</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRooms.map((room) => (
                    <tr key={room.roomId}>
                      <td className="admin-room-code">{room.roomId}</td>
                      <td>{room.playerCount} Players</td>
                      <td>
                        <span className="admin-status-pill">
                          {room.status || 'Active'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
