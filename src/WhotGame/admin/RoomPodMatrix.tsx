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
        return <article className="admin-room-pod" id={`admin-room-${room.roomId}`} key={room.roomId}>
          <header className="admin-room-pod-head">
            <div><code>{room.roomId}</code><span className={`admin-room-pod-state${playing ? ' is-playing' : ''}`}>{room.state}</span></div>
            <time>{roomAge(room.createdAt, now)}</time>
          </header>
          <div className={`admin-room-felt${playing ? ' is-playing' : ''}`} aria-label={`${players.length} players around virtual table`}>
            <span className="admin-room-felt-label">{playing ? `TURN ${Number(room.turnIndex || 0) + 1}` : 'WAITING'}</span>
            {players.map((player, index) => {
              const angle = -90 + (360 / Math.max(players.length, 1)) * index
              const radians = angle * Math.PI / 180
              const left = 50 + Math.cos(radians) * 39
              const top = 50 + Math.sin(radians) * 39
              return <span
                className={`admin-room-node${playing && room.turnIndex === index ? ' is-active' : ''}`}
                key={player.uid}
                title={`${player.name}${player.isHost ? ' · Host' : ''}`}
                style={{ left: `${left}%`, top: `${top}%` }}
              >{player.name.slice(0, 1).toUpperCase()}</span>
            })}
          </div>
          <div className="admin-room-pod-players">
            {players.map((player, index) => <div key={player.uid} className={playing && index === room.turnIndex ? 'is-current' : ''}>
              <span>{player.name}{player.isBot ? ' · BOT' : ''}{player.isHost ? ' · HOST' : ''}</span>
              <div>
                <button type="button" onClick={() => onAction(room, 'promote_host', player.uid)} disabled={working || player.isHost || player.isBot}>Host</button>
                <button type="button" onClick={() => onAction(room, 'kick', player.uid)} disabled={working || player.isBot}>Kick</button>
              </div>
            </div>)}
          </div>
          <footer className="admin-room-pod-actions">
            <button type="button" onClick={() => onInspect(room)} disabled={working}>Infiltrate</button>
            <button type="button" onClick={() => onAction(room, 'skip_turn')} disabled={working || !playing}>Skip turn</button>
            <button type="button" onClick={() => onAction(room, 'force_end')} disabled={working || !playing}>Force end</button>
            <button type="button" onClick={() => onCopy(room.roomId)} disabled={working}>Copy ID</button>
          </footer>
        </article>
      })}
    </div>
  )
}
