
function getProfileRating(prof: any): number {
  if (!prof) return 1200;
  const wins = prof.wins ?? 0;
  const matches = prof.matchesPlayed ?? wins;
  const losses = Math.max(0, matches - wins);
  const winRateRatio = matches > 0 ? wins / matches : 0.5;
  const computedElo = (wins > 0 || losses > 0)
    ? Math.max(800, Math.min(1600, Math.round(1200 + (wins * 15) - (losses * 10) + ((winRateRatio - 0.5) * 200))))
    : 1200;
  return (typeof prof.rating === 'number' && prof.rating !== 1200) ? prof.rating : computedElo;
}

import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import {
  gameSocket,
  type RoomPlayer,
  type RoomUpdatePayload,
  type MatchFoundPayload,
  type RoomSettings,
} from './GameSocket'
import OnlineWhotGame from './OnlineWhotGame'
import VoiceChatUI from './VoiceChatUI'
import PlayerIdentityBadge from '../PlayerIdentityBadge'
import { isPickableBadgeId } from '../badges/badgeCatalog'
import { AnnouncementTicker } from '../../components/AnnouncementBanner'
import './multiplayer.css'

export default function MatchmakingScreen() {
  const { currentUser, profile, logout, isAdmin } = useAuth()
  const [searchParams] = useSearchParams()

  const [status, setStatus] = useState<'idle' | 'searching' | 'matched' | 'lobby' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [roomId, setRoomId] = useState<string>('')
  const [players, setPlayers] = useState<RoomPlayer[]>([])
  const [roomHostUid, setRoomHostUid] = useState<string>('')
  const [roomSettings, setRoomSettings] = useState<RoomSettings>({ minPlayers: 2, maxPlayers: 6, startingHandSize: 6, decks: 1 })
  const [matchData, setMatchData] = useState<MatchFoundPayload | null>(null)
  const [dotCount, setDotCount] = useState(1)
  const [hostNotice, setHostNotice] = useState('')
  const [maintenanceMode, setMaintenanceMode] = useState(false)

  // Room code inputs & copy state
  const [codeInputValue, setCodeInputValue] = useState<string>(
    searchParams.get('room')?.toUpperCase() || ''
  )
  const [copiedCode, setCopiedCode] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  const playerName = useMemo(() => {
    return currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Player'
  }, [currentUser])
  const playerStatus = status === 'idle'
    ? 'Online · Ready to play'
    : status === 'searching'
      ? 'In matchmaking queue...'
      : status === 'lobby'
        ? `In room (${players.length}/6)`
        : 'Connection issue'

  // Animate dots for searching state
  useEffect(() => {
    if (status !== 'searching') return
    const interval = setInterval(() => setDotCount((d) => (d % 3) + 1), 600)
    return () => clearInterval(interval)
  }, [status])

  // Connect socket and listen to room events
  useEffect(() => {
    gameSocket.connect()
    const onFeatureFlags = (event: Event) => {
      const flags = (event as CustomEvent<{ maintenanceMode?: boolean }>).detail
      if (typeof flags?.maintenanceMode === 'boolean') setMaintenanceMode(flags.maintenanceMode)
    }
    window.addEventListener('whot:feature-flags', onFeatureFlags)

    const offWaiting = gameSocket.onWaiting(() => {
      setStatus('searching')
    })

    const offRoomUpdate = gameSocket.onRoomUpdate((payload: RoomUpdatePayload) => {
      if (payload.state === 'playing' || payload.state === 'ended') return
      setRoomId(payload.roomId)
      setPlayers(payload.players)
      setRoomHostUid(payload.hostUid || payload.players.find((player) => player.isHost)?.uid || '')
      if (payload.settings) setRoomSettings(payload.settings)
      setStatus('lobby')
    })

    const offHostChanged = gameSocket.onHostChanged((payload) => {
      const nextHostUid = payload.newHostUid || payload.hostUid || ''
      setRoomHostUid(nextHostUid)
      if (nextHostUid === currentUser?.uid) {
        setHostNotice('Host left. You are now the host.')
      } else if (payload.newHostName) {
        setHostNotice(`${payload.newHostName} is now the host.`)
      } else {
        setHostNotice('Host updated.')
      }
    })

    const offMatchFound = gameSocket.onMatchFound((payload: MatchFoundPayload) => {
      setMatchData({
        ...payload,
        startsFirst: payload.startingPlayerUid
          ? payload.startingPlayerUid === currentUser?.uid
          : payload.players?.find((player) => player.isHost)?.uid === currentUser?.uid,
      })
      setRoomId(payload.roomId)
      setPlayers(payload.players || [])
      setStatus('matched')
    })

    const offGameStarted = gameSocket.onGameStarted((payload: MatchFoundPayload) => {
      setMatchData({
        ...payload,
        startsFirst: payload.startingPlayerUid
          ? payload.startingPlayerUid === currentUser?.uid
          : payload.players?.find((player) => player.isHost)?.uid === currentUser?.uid,
      })
      setPlayers(payload.players || [])
      if (payload.settings) setRoomSettings(payload.settings)
      setStatus('matched')
    })

    const offInitialHand = gameSocket.onInitialHand(({ roomId: handRoomId, hand }) => {
      setMatchData((prev) => prev?.roomId === handRoomId ? { ...prev, hand } : prev)
    })

    const offGameState = gameSocket.onGameState((gameState) => {
      setMatchData((prev) => prev?.roomId === gameState.roomId ? { ...prev, gameState } : prev)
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
      offHostChanged()
      offMatchFound()
      offGameStarted()
      offInitialHand()
      offGameState()
      offActionError()
      offServerShutdown()
      window.removeEventListener('whot:feature-flags', onFeatureFlags)
    }
  }, [currentUser, playerName])

  useEffect(() => () => gameSocket.disconnect(), [])

  // Check if current user is the host in the room
  const isHost = useMemo(() => {
    if (!currentUser) return false
    if (roomHostUid) return roomHostUid === currentUser.uid
    const self = players.find((p) => p.uid === currentUser.uid)
    return self?.isHost ?? false
  }, [currentUser, players, roomHostUid])

  // Action: Find Match (Queue)
  const handleFindMatch = async () => {
    if (!currentUser) return
    if (maintenanceMode && !isAdmin) {
      setErrorMessage('Online play is temporarily unavailable for maintenance.')
      return
    }
    setErrorMessage('')
    setStatus('searching')

    const selfPlayer: RoomPlayer = {
      uid: currentUser.uid,
      name: playerName,
      isHost: true,
    }
    setPlayers([selfPlayer])
    setRoomHostUid(currentUser.uid)
    setHostNotice('')

    try {
      await gameSocket.joinQueue({
        uid: currentUser.uid,
        displayName: playerName,
        email: currentUser.email ?? '',
        photoURL: currentUser.photoURL,
        avatarId: profile?.avatarId,
        avatarStyle: profile?.avatarStyle,
        avatarFrameId: profile?.avatarFrameId,
        titleId: profile?.titleId,
        badgeId: profile?.badgeId,
        cardBackId: profile?.cardBackId,
        tableThemeId: profile?.tableThemeId,
        showcaseBadgeIds: profile?.showcaseBadgeIds,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to join matchmaking queue'
      setErrorMessage(msg)
      setStatus('error')
    }
  }

  // Action: Create Private Room as Host
  const handleCreateRoom = async () => {
    if (!currentUser) return
    if (maintenanceMode && !isAdmin) {
      setErrorMessage('Online play is temporarily unavailable for maintenance.')
      return
    }
    setErrorMessage('')

    const hostPlayer: RoomPlayer = {
      uid: currentUser.uid,
      name: playerName,
      isHost: true,
    }

    try {
      const generatedCode = await gameSocket.createRoom({
        uid: currentUser.uid,
        displayName: playerName,
        email: currentUser.email ?? '',
        photoURL: currentUser.photoURL,
        avatarId: profile?.avatarId,
        avatarStyle: profile?.avatarStyle,
        avatarFrameId: profile?.avatarFrameId,
        titleId: profile?.titleId,
        badgeId: profile?.badgeId,
        cardBackId: profile?.cardBackId,
        tableThemeId: profile?.tableThemeId,
        showcaseBadgeIds: profile?.showcaseBadgeIds,
      })
      setRoomId(generatedCode)
      setPlayers([hostPlayer])
      setRoomHostUid(currentUser.uid)
      setHostNotice('')
      setRoomSettings({ minPlayers: 2, maxPlayers: 6, startingHandSize: 6, decks: 1 })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create room'
      setErrorMessage(msg)
      setStatus('error')
    }
  }

  // Action: Join Private Room via Code
  const handleJoinWithCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!currentUser) return
    if (maintenanceMode && !isAdmin) {
      setErrorMessage('Online play is temporarily unavailable for maintenance.')
      return
    }

    const cleanCode = codeInputValue.trim().toUpperCase()
    if (!cleanCode) {
      setErrorMessage('Please enter a room code.')
      return
    }

    if (cleanCode.length < 4) {
      setErrorMessage('Room code must be at least 4 characters.')
      return
    }

    setErrorMessage('')
    setRoomId(cleanCode)

    const joiningPlayer: RoomPlayer = {
      uid: currentUser.uid,
      name: playerName,
      isHost: false,
    }

    setPlayers([joiningPlayer])
    setRoomHostUid('')
    setHostNotice('')
    setStatus('searching')

    try {
      await gameSocket.joinRoom(cleanCode, {
        uid: currentUser.uid,
        displayName: playerName,
        email: currentUser.email ?? '',
        photoURL: currentUser.photoURL,
        avatarId: profile?.avatarId,
        avatarStyle: profile?.avatarStyle,
        avatarFrameId: profile?.avatarFrameId,
        titleId: profile?.titleId,
        badgeId: profile?.badgeId,
        cardBackId: profile?.cardBackId,
        tableThemeId: profile?.tableThemeId,
        showcaseBadgeIds: profile?.showcaseBadgeIds,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to join room'
      setErrorMessage(msg)
      setStatus('error')
    }
  }

  // Action: Host Starts Game (requires at least 2 players)
  const suggestedSettings = {
    startingHandSize: players.length >= 5 ? 4 : players.length >= 3 ? 5 : 6,
    decks: players.length >= 4 ? 2 as const : 1 as const,
  }
  const cardsNeeded = players.length * roomSettings.startingHandSize + 1
  const deckCapacity = 54 * roomSettings.decks
  const setupValid = players.length >= 2 && players.length <= 6 && cardsNeeded < deckCapacity
  const handleStartGame = () => {
    if (isHost && setupValid) gameSocket.startGame({ roomId })
  }
  const handleRoomSettingsChange = (startingHandSize: number, decks: number) => {
    setRoomSettings((settings) => ({ ...settings, startingHandSize: startingHandSize as RoomSettings['startingHandSize'], decks: decks as RoomSettings['decks'] }))
    gameSocket.updateRoomSettings({ roomId, startingHandSize, decks })
  }

  // Action: Cancel / Leave Room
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

  const handleLeaveMatch = () => {
    if (roomId) gameSocket.leaveRoom(roomId)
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

  // Copy Room Code Only
  const handleCopyCode = () => {
    if (!roomId) return
    navigator.clipboard?.writeText(roomId)
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2200)
  }

  // Copy Direct Invite URL
  const handleCopyInviteLink = () => {
    if (!roomId) return
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomId}`
    navigator.clipboard?.writeText(inviteUrl)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2200)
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

  return (
    <>
    {status === 'matched' && matchData ? (
      <OnlineWhotGame
        matchData={matchData}
        localPlayerName={playerName}
        localPlayerUid={currentUser?.uid ?? ''}
        localPlayerIsAdmin={isAdmin}
        onLeave={handleLeaveMatch}
      />
    ) : (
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
        </div>

        <button type="button" className="mm-logout" onClick={handleLogout}>
          Sign out
        </button>
      </header>

      <AnnouncementTicker />
      <div className="mm-card">
        {/* Current user profile badge */}
        <div className="mm-player-badge">
          <PlayerIdentityBadge rating={getProfileRating(profile)}
            name={playerName}
            isAdmin={isAdmin}
            className="mm-identity"
            status={playerStatus}
            statusDot
            photoURL={profile?.photoURL}
            avatarId={profile?.avatarId}
            avatarType={profile?.avatarStyle}
            avatarFrameId={profile?.avatarFrameId}
            titleId={profile?.titleId}
            badgeId={profile?.badgeId}
            showcaseBadgeIds={profile?.showcaseBadgeIds}
          />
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
              Play with friends using a shared Room Code or jump into quick matchmaking.
            </p>

            {/* Section 1: Private Room with Code */}
            <div className="mm-private-card">
              <h3 className="mm-private-card-title">Join with Room Code</h3>
              <p className="mm-private-card-desc">
                Have a code from a friend? Enter it below to join their room directly.
              </p>

              <form onSubmit={handleJoinWithCode} className="mm-code-input-row">
                <input
                  type="text"
                  value={codeInputValue}
                  onChange={(e) => setCodeInputValue(e.target.value.toUpperCase())}
                  placeholder="e.g. WHOT-9842"
                  className="mm-input-code"
                  maxLength={12}
                />
                <button
                  type="submit"
                  className="mm-btn-join"
                  disabled={!codeInputValue.trim() || (maintenanceMode && !isAdmin)}
                >
                  Join Room
                </button>
              </form>
            </div>

            <div className="mm-actions-stack">
              <button
                id="mm-create-room-btn"
                type="button"
                className="mm-btn-secondary"
                onClick={handleCreateRoom}
                disabled={maintenanceMode && !isAdmin}
              >
                <span>Create New Room with Code</span>
              </button>

              <div className="mm-divider">
                <span>or</span>
              </div>

              <button
                id="mm-find-match-btn"
                type="button"
                className="mm-btn-primary"
                onClick={handleFindMatch}
                disabled={maintenanceMode && !isAdmin}
              >
                <span>Find Quick Match (Random Queue)</span>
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
            <p className="mm-desc">Matching with live players. The host will start the game when everyone is ready.</p>
            <button
              type="button"
              className="mm-btn-cancel"
              onClick={handleCancel}
            >
              Cancel Search
            </button>
          </div>
        )}

        {/* ── STATE: ERROR ── */}
        {status === 'error' && (
          <div className="mm-state-searching">
            <h2 className="mm-title" style={{ color: '#fca5a5' }}>Matchmaking Notice</h2>
            <p className="mm-desc" style={{ color: '#f87171' }}>
              {errorMessage || 'Unable to connect to matchmaking server.'}
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 15, justifyContent: 'center' }}>
              <button
                type="button"
                className="mm-btn-primary"
                onClick={handleFindMatch}
              >
                <span>Try Again</span>
              </button>
              <button
                type="button"
                className="mm-btn-cancel"
                onClick={handleCancel}
              >
                Back to Lobby
              </button>
            </div>
          </div>
        )}

        {/* ── STATE 3: ROOM LOBBY (HOST OR JOINED WITH CODE) ── */}
        {status === 'lobby' && (
          <div className="mm-lobby-container">
            {/* Prominent Room Code Hero Box */}
            <div className="mm-code-hero">
              <div className="mm-code-hero-top">
                <span className="mm-code-hero-label">Room Code</span>
                <span className="mm-room-count-badge">
                  {players.length} / 6 Players
                </span>
              </div>

              <div className="mm-code-hero-val">{roomId}</div>

              <div className="mm-code-actions-row">
                <button
                  type="button"
                  className="mm-btn-copy-action"
                  onClick={handleCopyCode}
                  title="Copy room code to clipboard"
                >
                  {copiedCode ? 'Copied Code' : 'Copy Room Code'}
                </button>
                <button
                  type="button"
                  className="mm-btn-copy-action"
                  onClick={handleCopyInviteLink}
                  title="Copy direct invite link to clipboard"
                >
                  {copiedLink ? 'Copied Link' : 'Copy Invite Link'}
                </button>
              </div>
            </div>

            {/* Step-by-Step Instructions */}
            <div className="mm-instructions-panel">
              <div className="mm-instructions-step">
                <span className="mm-instructions-num">1.</span>
                <span>Send room code <strong style={{ color: '#34d399' }}>{roomId}</strong> to friends.</span>
              </div>
              <div className="mm-instructions-step">
                <span className="mm-instructions-num">2.</span>
                <span>Friends enter the code in "Join with Room Code" or click the invite link.</span>
              </div>
              <div className="mm-instructions-step">
                <span className="mm-instructions-num">3.</span>
                <span>When 2+ players join, host starts the game.</span>
              </div>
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
                      <PlayerIdentityBadge rating={getProfileRating(profile)}
                        name={p.name}
                        isAdmin={Boolean(p.isAdmin) || (isSelf && isAdmin)}
                        className="mm-room-identity"
                        avatarStyle={{ background: getAvatarGradient(idx, isSelf) }}
                        suffix={isSelf ? 'YOU' : undefined}
                        photoURL={p.photoURL}
                        avatarId={p.avatarId}
                        avatarType={p.avatarStyle}
                        avatarFrameId={p.avatarFrameId}
                        titleId={p.titleId}
                        badgeId={isPickableBadgeId(p.badgeId) ? p.badgeId : null}
                        showcaseBadgeIds={p.showcaseBadgeIds}
                      />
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
                  <span>Waiting for player with code {roomId}...</span>
                </div>
              ))}
            </div>

            {/* Host Controls vs Non-Host Waiting View */}
            {hostNotice && (
              <div className="mm-host-note" style={{ marginBottom: 12 }}>{hostNotice}</div>
            )}

            {isHost ? (
              <div className="mm-host-controls">
                <section className="mm-settings-panel" aria-label="Starting card settings">
                  <div>
                    <h3>Starting Cards</h3>
                    <p>Choose how many cards each player gets</p>
                  </div>
                  <div className="mm-setting-label">Cards per player</div>
                  <div className="mm-segmented-control" role="group" aria-label="Starting cards">
                    {[4, 5, 6, 7, 8].map((size) => (
                      <button key={size} type="button" aria-pressed={roomSettings.startingHandSize === size}
                        onClick={() => handleRoomSettingsChange(size, roomSettings.decks)}>{size}</button>
                    ))}
                  </div>
                  <div className="mm-setting-label">Decks</div>
                  <div className="mm-segmented-control mm-deck-control" role="group" aria-label="Deck count">
                    {[1, 2].map((decks) => (
                      <button key={decks} type="button" aria-pressed={roomSettings.decks === decks}
                        onClick={() => handleRoomSettingsChange(roomSettings.startingHandSize, decks)}>{decks} {decks === 1 ? 'Deck' : 'Decks'}</button>
                    ))}
                  </div>
                  <p className="mm-settings-hint">Recommended for {players.length || 2} players: {suggestedSettings.startingHandSize} cards · {suggestedSettings.decks} {suggestedSettings.decks === 1 ? 'deck' : 'decks'}</p>
                  {!setupValid && players.length >= 2 && <p className="mm-settings-warning">This setup needs {cardsNeeded} cards including the discard, but the selected stack has {deckCapacity}. Choose fewer starting cards or a larger stack.</p>}
                  <p className="mm-settings-hint">Selected stack: {deckCapacity} cards · {Math.max(0, deckCapacity - cardsNeeded)} in the market after dealing</p>
                </section>
                <button
                  id="mm-start-game-btn"
                  type="button"
                  className="mm-btn-primary"
                  disabled={!setupValid}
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
                    Minimum 2 players required. Share code <code style={{ color: '#10b981' }}>{roomId}</code> to begin.
                  </p>
                )}
              </div>
            ) : (
              <div className="mm-guest-settings">
                <strong>Starting Cards</strong>
                <span>Starting cards: {roomSettings.startingHandSize} each · {roomSettings.decks} {roomSettings.decks === 1 ? '54-card stack' : '54-card stacks'}</span>
                <p>Waiting for host to start...</p>
              </div>
            )}

            <button
              type="button"
              className="mm-btn-cancel"
              onClick={handleCancel}
            >
              Leave Room
            </button>
          </div>
        )}
      </div>
    </div>
    )}
    {roomId && players.length >= 2 && (
      <VoiceChatUI
        roomId={roomId}
        isInitiator={isHost}
      />
    )}
    </>
  )
}
