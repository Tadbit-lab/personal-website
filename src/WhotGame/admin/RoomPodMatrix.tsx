import { useEffect, useState } from 'react'
import type { AdminRoom } from './adminApi'

interface RoomPodMatrixProps {
  rooms: AdminRoom[]
  working: boolean
  onInspect: (room: AdminRoom) => void
  onAction: (room: AdminRoom, action: string, uid?: string) => void
  onCopy: (roomId: string) => void
}

function roomAge(createdAt: AdminRoom['createdAt'], now: number): string {
  const started = typeof createdAt === 'string'
    ? Date.parse(createdAt)
    : typeof createdAt === 'number' ? createdAt : NaN
  if (!Number.isFinite(started)) return 'DURATION N/A'
  const elapsedSeconds = Math.max(0, Math.floor((now - started) / 1000))
  const minutes = Math.floor(elapsedSeconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`
}

export default function RoomPodMatrix({ rooms, working, onInspect, onAction, onCopy }: RoomPodMatrixProps) {
  const [now, setNow] = useState(0)
  const [expandedRoomId, setExpandedRoomId] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  if (!rooms.length) return <p className="admin-empty-state">No active rooms.</p>

  return (
    <div className="admin-room-pod-grid admin-panel-scroll">
      {rooms.map((room) => {
        const players = Array.isArray(room.players) ? room.players : []
        const playing = room.state === 'playing'
        const isChaosExpanded = expandedRoomId === room.roomId

        return (
          <article className="admin-room-pod" id={`admin-room-${room.roomId}`} key={room.roomId}>
            <header className="admin-room-pod-head">
              <div>
                <code>{room.roomId}</code>
                <span className={`admin-room-pod-state${playing ? ' is-playing' : ''}`}>{room.state}</span>
              </div>
              <time>{roomAge(room.createdAt, now)}</time>
            </header>

            {/* VIRTUAL FELT TABLE */}
            <div className={`admin-room-felt${playing ? ' is-playing' : ''}`} aria-label={`${players.length} players around virtual table`}>
              <span className="admin-room-felt-label">{playing ? `TURN ${Number(room.turnIndex || 0) + 1}` : 'WAITING'}</span>
              {players.map((player, index) => {
                const angle = -90 + (360 / Math.max(players.length, 1)) * index
                const radians = (angle * Math.PI) / 180
                const left = 50 + Math.cos(radians) * 39
                const top = 50 + Math.sin(radians) * 39
                return (
                  <span
                    className={`admin-room-node${playing && room.turnIndex === index ? ' is-active' : ''}`}
                    key={player.uid}
                    title={`${player.name}${player.isHost ? ' · Host' : ''}`}
                    style={{ left: `${left}%`, top: `${top}%` }}
                  >
                    {player.name.slice(0, 1).toUpperCase()}
                  </span>
                )
              })}
            </div>

            {/* PLAYER LIST & ACTIONS */}
            <div className="admin-room-pod-players">
              {players.map((player, index) => (
                <div key={player.uid} className={playing && index === room.turnIndex ? 'is-current' : ''}>
                  <span>
                    {player.name}
                    {player.isBot ? ' · BOT' : ''}
                    {player.isHost ? ' · HOST' : ''}
                  </span>
                  <div>
                    <button type="button" onClick={() => onAction(room, 'promote_host', player.uid)} disabled={working || player.isHost || player.isBot}>
                      Host
                    </button>
                    <button type="button" onClick={() => onAction(room, 'smite', player.uid)} disabled={working || !playing}>
                      Smite
                    </button>
                    <button type="button" onClick={() => onAction(room, 'kick', player.uid)} disabled={working || player.isBot}>
                      Kick
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* EXPANDABLE CHAOS TOOLBAR */}
            {isChaosExpanded && (
              <div style={{ padding: '8px 12px', background: 'rgba(0,0,0,0.3)', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => onAction(room, 'nuke')} disabled={working || !playing} style={{ color: '#f43f5e', borderColor: 'rgba(244,63,94,0.3)' }}>
                  Nuke (Draw 5)
                </button>
                <button type="button" onClick={() => onAction(room, 'reverse_direction')} disabled={working || !playing} style={{ color: '#fbbf24', borderColor: 'rgba(251,191,36,0.3)' }}>
                  Reverse Dir
                </button>
                <button type="button" onClick={() => onAction(room, 'force_star')} disabled={working || !playing} style={{ color: '#c084fc', borderColor: 'rgba(192,132,252,0.3)' }}>
                  Force Star
                </button>
                <button type="button" onClick={() => onAction(room, 'pause_room')} disabled={working}>
                  Pause / Freeze
                </button>
              </div>
            )}

            {/* FOOTER ACTIONS */}
            <footer className="admin-room-pod-actions">
              <button type="button" onClick={() => onInspect(room)} disabled={working}>
                Infiltrate
              </button>
              <button type="button" onClick={() => setExpandedRoomId(isChaosExpanded ? null : room.roomId)}>
                {isChaosExpanded ? 'Hide Chaos' : 'Chaos...'}
              </button>
              <button type="button" onClick={() => onAction(room, 'skip_turn')} disabled={working || !playing}>
                Skip turn
              </button>
              <button type="button" onClick={() => onAction(room, 'force_end')} disabled={working || !playing}>
                Force end
              </button>
              <button type="button" onClick={() => onCopy(room.roomId)} disabled={working}>
                Copy ID
              </button>
            </footer>
          </article>
        )
      })}
    </div>
  )
}
