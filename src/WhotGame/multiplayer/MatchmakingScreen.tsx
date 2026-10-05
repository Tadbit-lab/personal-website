import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import {
  gameSocket,
  type RoomPlayer,
  type RoomUpdatePayload,
  type MatchFoundPayload,
} from './GameSocket'
import OnlineWhotGame from './OnlineWhotGame'
import './multiplayer.css'

export default function MatchmakingScreen() {
  const { currentUser, logout, isAdmin } = useAuth()
  const [status, setStatus] = useState<'idle' | 'searching' | 'matched' | 'lobby' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [roomId, setRoomId] = useState<string>('')
  const [players, setPlayers] = useState<RoomPlayer[]>([])
  const [matchData, setMatchData] = useState<MatchFoundPayload | null>(null)
  const [dotCount, setDotCount] = useState(1)
  const [copied, setCopied] = useState(false)

  const playerName = useMemo(() => {
    return currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Player'
  }, [currentUser])

  // Animate dots for searching state
  useEffect(() => {
    if (status !== 'searching') return
    const interval = setInterval(() => setDotCount((d) => (d % 3) + 1), 600)
    return () => clearInterval(interval)
  }, [status])

  // Connect socket and listen to room events
  useEffect(() => {
    gameSocket.connect()

    const offWaiting = gameSocket.onWaiting(() => {
      setStatus('searching')
    })

    const offRoomUpdate = gameSocket.onRoomUpdate((payload: RoomUpdatePayload) => {
      setRoomId(payload.roomId)
      setPlayers(payload.players)
      setStatus('lobby')
    })

    const offMatchFound = gameSocket.onMatchFound((payload: MatchFoundPayload) => {
      setMatchData(payload)
      setRoomId(payload.roomId)
      setPlayers(payload.players || [])
      setStatus('matched')
    })

    const offGameStarted = gameSocket.onGameStarted((payload: { roomId: string; startingPlayerUid?: string }) => {
      setMatchData((prev) => ({
        roomId: payload.roomId,
        players: players.length > 0 ? players : [
          { uid: currentUser?.uid ?? 'p1', name: playerName, isHost: true }
        ],
        startsFirst: payload.startingPlayerUid ? payload.startingPlayerUid === currentUser?.uid : true,
        ...prev,
      }))
      setStatus('matched')
    })

    const offActionError = gameSocket.onActionError((err: unknown) => {
      const msg = typeof err === 'string' ? err : (err as { message?: string })?.message || 'A match error occurred.'
      setErrorMessage(msg)
      setStatus('error')
    })

    const offServerShutdown = gameSocket.onServerShutdown(() => {
      setErrorMessage('Game server is currently restarting or unavailable.')
      setStatus('error')
    })

    return () => {
      offWaiting()
      offRoomUpdate()
      offMatchFound()
      offGameStarted()
      offActionError()
      offServerShutdown()
      if (status !== 'matched') {
        gameSocket.disconnect()
      }
    }
  }, [currentUser, playerName, players, status])

  // Check if current user is the host in the room
  const isHost = useMemo(() => {
    if (!currentUser || players.length === 0) return false
    const self = players.find((p) => p.uid === currentUser.uid)
    return self?.isHost ?? false
  }, [currentUser, players])

  // Action: Find Match
  const handleFindMatch = async () => {
    if (!currentUser) return
    setErrorMessage('')
    setStatus('searching')

    const selfPlayer: RoomPlayer = {
      uid: currentUser.uid,
      name: playerName,
      isHost: true,
    }
    setPlayers([selfPlayer])

    try {
      await gameSocket.joinQueue({
        uid: currentUser.uid,
        displayName: playerName,
        email: currentUser.email ?? '',
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to join matchmaking queue'
      setErrorMessage(msg)
      setStatus('error')
    }
  }

  // Action: Create Room as Host
  const handleCreateRoom = () => {
    if (!currentUser) return
    setErrorMessage('')
    const generatedRoomId = 'WHOT-' + Math.random().toString(36).substring(2, 7).toUpperCase()
    setRoomId(generatedRoomId)

    const hostPlayer: RoomPlayer = {
      uid: currentUser.uid,
      name: playerName,
      isHost: true,
    }

    setPlayers([hostPlayer])
    setStatus('lobby')

    gameSocket.createRoom(
      {
        uid: currentUser.uid,
        displayName: playerName,
        email: currentUser.email ?? '',
      },
      generatedRoomId
    )
  }

  // Action: Host Starts Game (requires at least 2 players)
  const handleStartGame = () => {
    if (!isHost || players.length < 2) return

    gameSocket.startGame({ roomId })

    const payload: MatchFoundPayload = {
      roomId,
      players,
      startsFirst: true,
      startingPlayerUid: currentUser?.uid,
    }
    setMatchData(payload)
    setStatus('matched')
  }

  // Action: Cancel Search / Leave
  const handleCancel = () => {
    if (status === 'searching') {
      gameSocket.leaveQueue()
    } else if (roomId) {
      gameSocket.leaveRoom(roomId)
    }
    gameSocket.disconnect()
    setStatus('idle')
    setRoomId('')
    setPlayers([])
    setMatchData(null)
    setErrorMessage('')
  }

  const handleLogout = async () => {
    gameSocket.disconnect()
    await logout()
  }

  const handleCopyCode = () => {
    if (!roomId) return
    navigator.clipboard?.writeText(roomId)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Avatar gradient generator
  const getAvatarGradient = (idx: number, isSelf: boolean) => {
    if (isSelf) return 'linear-gradient(135deg, #10b981, #059669)'
    const gradients = [
      'linear-gradient(135deg, #8b5cf6, #6d28d9)',
      'linear-gradient(135deg, #0ea5e9, #0284c7)',
      'linear-gradient(135deg, #f59e0b, #d97706)',
      'linear-gradient(135deg, #ec4899, #db2777)',
      'linear-gradient(135deg, #14b8a6, #0f766e)',
    ]
    return gradients[idx % gradients.length]
  }

  // Render game screen if match found / matched
  if (status === 'matched' && matchData) {
    return (
      <OnlineWhotGame
        matchData={matchData}
        localPlayerName={playerName}
      />
    )
  }

  return (
    <div className="mm-page">
      {/* Background Ambience */}
      <div className="mm-orb mm-orb-1" aria-hidden="true" />
      <div className="mm-orb mm-orb-2" aria-hidden="true" />
      <div className="mm-grid-overlay" aria-hidden="true" />

      {/* Header */}
      <header className="mm-header">
        <div className="mm-header-left">
          <Link to="/whot/menu" className="mm-menu-link">
            <span>Menu</span>
          </Link>
          <span className="mm-logo-badge">WHOT MULTIPLAYER</span>
          {isAdmin && <span className="mm-admin-badge">ADMIN</span>}
        </div>

        <button type="button" className="mm-logout" onClick={handleLogout}>
          Sign out
        </button>
      </header>

      <div className="mm-card">
        {/* Current user profile badge */}
        <div className="mm-player-badge">
          <div className="mm-player-info-wrap">
            <div className="mm-avatar" aria-hidden="true">
              {playerName.charAt(0).toUpperCase()}
            </div>
            <div className="mm-player-info">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="mm-player-name">{playerName}</span>
                {isAdmin && <span className="mm-admin-badge">ADMIN</span>}
              </div>
              <span className="mm-player-status">
                <span className="mm-online-dot" />
                {status === 'idle' && 'Online - Ready to play'}
                {status === 'searching' && 'In matchmaking queue...'}
                {status === 'lobby' && `In room (${players.length}/6)`}
                {status === 'error' && 'Connection issue'}
              </span>
            </div>
          </div>
        </div>

        {/* ── STATE 1: IDLE ── */}
        {status === 'idle' && (
          <div className="mm-state-idle">
            <div className="mm-cards-preview" aria-hidden="true">
              <div className="mm-card-fan mm-card-fan-1">20</div>
              <div className="mm-card-fan mm-card-fan-2">14</div>
              <div className="mm-card-fan mm-card-fan-3">2</div>
              <div className="mm-card-fan mm-card-fan-4">1</div>
            </div>

            <h2 className="mm-title">Whot Online Lobby</h2>
            <p className="mm-desc">
              Search for live opponents in the queue or create a custom multiplayer room.
            </p>

            <div className="mm-actions-stack">
              <button
                id="mm-find-match-btn"
                type="button"
                className="mm-btn-primary"
                onClick={handleFindMatch}
              >
                <span>Find Match</span>
              </button>

              <button
                id="mm-create-room-btn"
                type="button"
                className="mm-btn-secondary"
                onClick={handleCreateRoom}
              >
                <span>Create Custom Room</span>
              </button>
            </div>
          </div>
        )}

        {/* ── STATE 2: SEARCHING ── */}
        {status === 'searching' && (
          <div className="mm-state-searching">
            <div className="mm-pulse-ring" aria-hidden="true">
              <div className="mm-pulse-inner">...</div>
            </div>
            <h2 className="mm-title">Searching for Opponents{'.'.repeat(dotCount)}</h2>
            <p className="mm-desc">Matching with live players. Room will open automatically once found.</p>
            <button
              type="button"
              className="mm-btn-cancel"
              onClick={handleCancel}
            >
              Cancel
            </button>
          </div>
        )}

        {/* ── STATE: ERROR ── */}
        {status === 'error' && (
          <div className="mm-state-searching">
            <h2 className="mm-title" style={{ color: '#fca5a5' }}>Matchmaking Error</h2>
            <p className="mm-desc" style={{ color: '#f87171' }}>
              {errorMessage || 'Unable to connect to matchmaking server.'}
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 15, justifyContent: 'center' }}>
              <button
                type="button"
                className="mm-btn-primary"
                onClick={handleFindMatch}
              >
                <span>Find Match</span>
              </button>
              <button
                type="button"
                className="mm-btn-cancel"
                onClick={handleCancel}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* ── STATE 3: 2 TO 6 PLAYERS LOBBY ── */}
        {status === 'lobby' && (
          <div className="mm-lobby-container">
            {/* Room Info Tag */}
            <div className="mm-room-banner">
              <div className="mm-room-tag-group">
                <span className="mm-room-label">Room:</span>
                <span className="mm-room-code">{roomId}</span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: copied ? '#10b981' : '#94a3b8',
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}
                  title="Copy room code"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <span className="mm-room-count-badge">
                {players.length} / 6 Players
              </span>
            </div>

            {/* Players List Heading */}
            <div className="mm-player-list-title">
              <span>Players in Room</span>
              <span>Min 2 - Max 6</span>
            </div>

            {/* Players List UI */}
            <div className="mm-player-list">
              {players.map((p, idx) => {
                const isSelf = p.uid === currentUser?.uid
                return (
                  <div
                    key={p.uid || idx}
                    className={`mm-player-item ${isSelf ? 'is-self' : ''}`}
                  >
                    <div className="mm-player-item-left">
                      <div
                        className="mm-slot-avatar"
                        style={{ background: getAvatarGradient(idx, isSelf) }}
                        aria-hidden="true"
                      >
                        {p.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="mm-player-item-name">
                        <span>{p.name}</span>
                        {isSelf && <span className="mm-badge-self">YOU</span>}
                      </div>
                    </div>

                    <div className="mm-player-item-right">
                      {p.isHost ? (
                        <span className="mm-badge-host">HOST</span>
                      ) : (
                        <span className="mm-badge-ready">READY</span>
                      )}
                    </div>
                  </div>
                )
              })}

              {/* Empty Slots up to 6 */}
              {Array.from({ length: Math.max(0, 6 - players.length) }).map((_, slotIdx) => (
                <div key={`empty-${slotIdx}`} className="mm-slot-empty">
                  <div className="mm-slot-empty-circle">
                    +{players.length + slotIdx + 1}
                  </div>
                  <span>Waiting for player to join...</span>
                </div>
              ))}
            </div>

            {/* Host Controls vs Non-Host Waiting View */}
            {isHost ? (
              <div className="mm-host-controls">
                <button
                  id="mm-start-game-btn"
                  type="button"
                  className="mm-btn-primary"
                  disabled={players.length < 2}
                  onClick={handleStartGame}
                >
                  {players.length >= 2 ? (
                    <span>Start Game ({players.length} Players)</span>
                  ) : (
                    <span>Start Game (Need 2+ Players)</span>
                  )}
                </button>

                {players.length < 2 && (
                  <p className="mm-host-note">
                    Share Room Code <code style={{ color: '#10b981' }}>{roomId}</code> with friends to join. Minimum 2 players required to begin.
                  </p>
                )}
              </div>
            ) : (
              <div className="mm-guest-waiting-box">
                <span className="mm-pulsing-dot" aria-hidden="true" />
                <span>Waiting for host to start the game...</span>
              </div>
            )}

            <button
              type="button"
              className="mm-btn-cancel"
              onClick={handleCancel}
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
