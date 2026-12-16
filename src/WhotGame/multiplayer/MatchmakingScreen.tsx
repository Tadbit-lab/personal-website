import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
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
import useLiveUserRating from '../useLiveUserRating'
import { isPickableBadgeId } from '../badges/badgeCatalog'
import { AnnouncementTicker } from '../../components/AnnouncementBanner'
import {
  Users,
  Copy,
  Check,
  Share2,
  Play,
  Search,
  XCircle,
  Bot,
  Plus,
  Loader2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react'
import LiquidReveal from '../naija-felt/LiquidReveal'
import WhotCard from '../naija-felt/WhotCard'
import { NaijaTopbar, NaijaFooter } from '../naija-felt/NaijaChrome'
import './multiplayer.css'
import { playMatchFound } from '../audio/soundEngine'

export default function MatchmakingScreen() {
  const { currentUser, profile, logout, isAdmin } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const manualLeaveRef = useRef<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'searching' | 'matched' | 'lobby' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [roomId, setRoomId] = useState<string>('')
  const [players, setPlayers] = useState<RoomPlayer[]>([])
  const [roomHostUid, setRoomHostUid] = useState<string>('')
  const [roomSettings, setRoomSettings] = useState<RoomSettings>({
    minPlayers: 2,
    maxPlayers: 6,
    startingHandSize: 6,
    decks: 1,
  })
  const [matchData, setMatchData] = useState<MatchFoundPayload | null>(null)
  const [hostNotice, setHostNotice] = useState('')
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [autoFillQueueWithBots, setAutoFillQueueWithBots] = useState(false)
  const [isReconnecting, setIsReconnecting] = useState(false)

  useEffect(() => {
    if (status === 'matched') playMatchFound()
  }, [status])

  // Quick play search timer
  const [queueTimeSeconds, setQueueTimeSeconds] = useState(0)

  // Room code inputs & copy/share state
  const [codeInputValue, setCodeInputValue] = useState<string>(
    searchParams.get('room')?.toUpperCase() || ''
  )
  const [copiedCode, setCopiedCode] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  const playerName = useMemo(() => {
    return profile?.displayName || currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Player'
  }, [profile?.displayName, currentUser])
  const playerPhotoURL = profile?.photoURL ?? currentUser?.photoURL ?? null
  const userRating = useLiveUserRating(profile)

  useEffect(() => {
    if (!currentUser) return
    void gameSocket.registerPlayerPresence({
      uid: currentUser.uid,
      displayName: playerName,
      email: currentUser.email ?? '',
      photoURL: playerPhotoURL,
      avatarId: profile?.avatarId,
      avatarStyle: profile?.avatarStyle,
      avatarFrameId: profile?.avatarFrameId,
      titleId: profile?.titleId,
      badgeId: profile?.badgeId,
      cardBackId: profile?.cardBackId,
      tableThemeId: profile?.tableThemeId,
      showcaseBadgeIds: profile?.showcaseBadgeIds,
    }).catch(() => {})
  }, [
    currentUser,
    playerName,
    playerPhotoURL,
    profile?.avatarId,
    profile?.avatarStyle,
    profile?.avatarFrameId,
    profile?.titleId,
    profile?.badgeId,
    profile?.cardBackId,
    profile?.tableThemeId,
    profile?.showcaseBadgeIds,
  ])

  const playerStatus = status === 'idle'
    ? 'Online · Ready to play'
    : status === 'searching'
      ? 'In matchmaking queue...'
      : status === 'lobby'
        ? `In room (${players.length}/6)`
        : 'Connection issue'

  // Socket reconnection listener
  useEffect(() => {
    const onReconnecting = () => setIsReconnecting(true)
    const onReconnected = () => setIsReconnecting(false)
    window.addEventListener('whot:socket-reconnecting', onReconnecting)
    window.addEventListener('whot:socket-reconnected', onReconnected)
    window.addEventListener('whot:socket-connected', onReconnected)
    return () => {
      window.removeEventListener('whot:socket-reconnecting', onReconnecting)
      window.removeEventListener('whot:socket-reconnected', onReconnected)
      window.removeEventListener('whot:socket-connected', onReconnected)
    }
  }, [])

  // Queue elapsed time counter
  useEffect(() => {
    if (status !== 'searching') {
      setQueueTimeSeconds(0)
      return
    }
    const start = Date.now()
    const timer = window.setInterval(() => {
      setQueueTimeSeconds(Math.floor((Date.now() - start) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [status])

  // Format MM:SS for queue search
  const formattedQueueTime = useMemo(() => {
    const mins = Math.floor(queueTimeSeconds / 60)
    const secs = queueTimeSeconds % 60
    return `${mins}:${String(secs).padStart(2, '0')}`
  }, [queueTimeSeconds])

  // Connect socket and listen to room events & feature flags
  useEffect(() => {
    gameSocket.connect()
    const onFeatureFlags = (event: Event) => {
      const flags = (
        event as CustomEvent<{ maintenanceMode?: boolean; autoFillQueueWithBots?: boolean }>
      ).detail
      if (typeof flags?.maintenanceMode === 'boolean') setMaintenanceMode(flags.maintenanceMode)
      if (typeof flags?.autoFillQueueWithBots === 'boolean') setAutoFillQueueWithBots(flags.autoFillQueueWithBots)
    }
    window.addEventListener('whot:feature-flags', onFeatureFlags)

    const offWaiting = gameSocket.onWaiting(() => {
      setStatus('searching')
    })

    const offRoomUpdate = gameSocket.onRoomUpdate((payload: RoomUpdatePayload) => {
      if (!payload || !payload.roomId) return
      setRoomId(payload.roomId)
      setPlayers(payload.players || [])
      setRoomHostUid(payload.hostUid || payload.players?.find((player) => player.isHost)?.uid || "")
      if (payload.settings) setRoomSettings(payload.settings)

      if (payload.state === "playing") {
        setStatus("matched")
      } else if (payload.state !== "ended") {
        setStatus("lobby")
      }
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
      if (!gameState || !gameState.roomId) return
      // Ignore stale broadcasts from a room the player deliberately left,
      // otherwise a late game-state packet can remount the old, frozen game.
      if (manualLeaveRef.current === gameState.roomId) return
      setRoomId(gameState.roomId)
      setPlayers(gameState.players || [])
      setMatchData((prev) => {
        if (!prev || prev.roomId !== gameState.roomId) {
          return {
            roomId: gameState.roomId,
            players: gameState.players || [],
            startsFirst: gameState.currentTurnUid === currentUser?.uid,
            startingPlayerUid: gameState.currentTurnUid,
            gameState,
          }
        }
        return { ...prev, gameState }
      })
      if (gameState.status === "playing") {
        setStatus("matched")
      }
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
    manualLeaveRef.current = null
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
        photoURL: playerPhotoURL,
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
    if (!currentUser || isSubmitting) return
    if (maintenanceMode && !isAdmin) {
      setErrorMessage('Online play is temporarily unavailable for maintenance.')
      return
    }
    setErrorMessage('')
    setIsSubmitting(true)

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
        photoURL: playerPhotoURL,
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
      setStatus('lobby')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create room'
      setErrorMessage(msg)
      setStatus('error')
    } finally {
      setIsSubmitting(false)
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

    if (!/^[2-9A-HJ-NP-Z]{4,6}$/i.test(cleanCode)) {
      setErrorMessage('Room code must be 4–6 valid uppercase characters.')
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
        photoURL: playerPhotoURL,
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
    setRoomSettings((settings) => ({
      ...settings,
      startingHandSize: startingHandSize as RoomSettings['startingHandSize'],
      decks: decks as RoomSettings['decks'],
    }))
    gameSocket.updateRoomSettings({ roomId, startingHandSize, decks })
  }

  // Action: Cancel / Leave Queue or Room
  const handleCancel = useCallback(() => {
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
  }, [status, roomId])

  const handleLeaveMatch = () => {
    if (roomId) {
      manualLeaveRef.current = roomId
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

  // Copy Room Code Only
  const handleCopyCode = () => {
    if (!roomId) return
    void navigator.clipboard?.writeText(roomId)
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2200)
  }

  // Native Mobile Share or Copy Direct Invite URL
  const handleShareInvite = async () => {
    if (!roomId) return
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomId}`
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Whot Game Room',
          text: `Join my Whot game room! Code: ${roomId}`,
          url: inviteUrl,
        })
        return
      } catch {
        /* User cancelled or share failed, fallback to copy */
      }
    }
    void navigator.clipboard?.writeText(inviteUrl)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2200)
  }

  // Avatar gradient generator
  const getAvatarGradient = (idx: number, isSelf: boolean) => {
    if (isSelf) return 'linear-gradient(135deg, #52cdb0, #2f8f78)'
    const gradients = [
      'linear-gradient(135deg, #D4AF37, #8f7124)',
      'linear-gradient(135deg, #52cdb0, #286f62)',
      'linear-gradient(135deg, #f3bd61, #946e2c)',
      'linear-gradient(135deg, #94a3b8, #536170)',
      'linear-gradient(135deg, #63d6ad, #2f7d68)',
    ]
    return gradients[idx % gradients.length]
  }

  return (
    <>
      {/* Floating Reconnect Overlay */}
      {isReconnecting && (
        <div className="mm-reconnect-overlay" role="status" aria-live="assertive">
          <div className="mm-reconnect-card glass-panel">
            <Loader2 size={24} className="icon-spin text-teal" />
            <span>Reconnecting to game server...</span>
          </div>
        </div>
      )}

      {status === 'matched' && matchData ? (
        <OnlineWhotGame
          matchData={matchData}
          localPlayerName={playerName}
          localPlayerUid={currentUser?.uid ?? ''}
          localPlayerIsAdmin={isAdmin}
          onLeave={handleLeaveMatch}
        />
      ) : (
        <div className="mm-page nf-shell">
          <LiquidReveal />
          <NaijaTopbar onLogout={() => void handleLogout()} playTo="/whot/singleplayer" playLabel="Solo Table →" />

          <div className="nf-mm-stage">
            <svg className="nf-mm-contours" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
              <g stroke="rgba(234,242,237,0.06)" strokeWidth="1.4" fill="none">
                <path d="M-40,110 C220,50 380,180 640,120 C900,60 1120,190 1400,100" />
                <path d="M-40,260 C240,190 420,330 680,260 C940,190 1160,340 1400,240" />
              </g>
            </svg>

            <div className="nf-wrap nf-mm-wrap">
              <div className="nf-sec-head nf-mm-sec-head">
                <span className="no">02 /</span>
                <h2>Online Lobby</h2>
                <span className="flex-rule" />
                <span className="side">Whot Multiplayer · 2–6 Seats</span>
              </div>

              <AnnouncementTicker />
              <div className="mm-card">
            {/* Current user profile badge */}
            <div className="mm-player-badge">
              <PlayerIdentityBadge
                rating={userRating}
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
                <div className="mm-cards-preview nf-mm-cards-preview" aria-hidden="true">
                  <div className="mm-card-fan mm-card-fan-1"><WhotCard value={20} suit="stars" size={48} flat isPlayable={false} /></div>
                  <div className="mm-card-fan mm-card-fan-2"><WhotCard value={14} suit="circles" size={48} flat isPlayable={false} /></div>
                  <div className="mm-card-fan mm-card-fan-3"><WhotCard value={2} suit="triangles" size={48} flat isPlayable={false} /></div>
                  <div className="mm-card-fan mm-card-fan-4"><WhotCard value={1} suit="squares" size={48} flat isPlayable={false} /></div>
                </div>

                <h2 className="mm-title">Whot Online Lobby</h2>
                <p className="mm-desc">
                  Play with friends using a shared Room Code or jump into quick matchmaking.
                </p>

                {/* Section 1: Private Room with Code */}
                <div className="mm-private-card">
                  <h3 className="mm-private-card-title">Join with Room Code</h3>
                  <p className="mm-private-card-desc">
                    Have a 6-character code from a friend? Enter it below to join their room.
                  </p>

                  <form onSubmit={handleJoinWithCode} className="mm-code-input-row">
                    <input
                      type="text"
                      value={codeInputValue}
                      onChange={(e) => setCodeInputValue(e.target.value.toUpperCase())}
                      placeholder="e.g. A7K9Q2"
                      className="mm-input-code"
                      maxLength={6}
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
                    disabled={isSubmitting || (maintenanceMode && !isAdmin)}
                  >
                    <Plus size={16} />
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
                    disabled={isSubmitting || (maintenanceMode && !isAdmin)}
                  >
                    <Search size={16} />
                    <span>Find Quick Match (Random Queue)</span>
                  </button>
                </div>
              </div>
            )}

            {/* ── STATE 2: SEARCHING ── */}
            {status === 'searching' && (
              <div className="mm-state-searching">
                <div className="mm-pulse-ring" aria-hidden="true">
                  <div className="mm-searching-dot" />
                </div>

                <h2 className="mm-title">
                  Searching for Opponents ({formattedQueueTime})
                </h2>

                {autoFillQueueWithBots ? (
                  <p className="mm-desc" style={{ color: '#2dd4bf' }}>
                    Auto-Fill active: If no online players join within 30 seconds, bots will automatically fill the match.
                  </p>
                ) : (
                  <p className="mm-desc">Matching with live players. Please hold...</p>
                )}

                {/* 45-Second Fallback Prompt (Only active when server Auto-Fill is OFF) */}
                {!autoFillQueueWithBots && queueTimeSeconds >= 45 && (
                  <div className="mm-queue-fallback-card glass-panel">
                    <AlertCircle size={18} className="text-amber" />
                    <span>No online opponents found yet. What would you like to do?</span>
                    <div className="mm-fallback-actions">
                      <button
                        type="button"
                        className="mm-btn-fallback"
                        onClick={() => {
                          handleCancel()
                          navigate('/whot')
                        }}
                      >
                        <Bot size={14} /> Play Singleplayer Bots
                      </button>

                      <button
                        type="button"
                        className="mm-btn-fallback"
                        onClick={() => {
                          handleCancel()
                          void handleCreateRoom()
                        }}
                      >
                        <Plus size={14} /> Create Private Room
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="mm-btn-cancel"
                  onClick={handleCancel}
                >
                  <XCircle size={16} /> Cancel Search
                </button>
              </div>
            )}

            {/* ── STATE: ERROR ── */}
            {status === 'error' && (
              <div className="mm-state-searching">
                <div className="mm-error-icon">
                  <AlertCircle size={32} className="text-red" />
                </div>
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
                      <Users size={12} style={{ marginRight: 4 }} />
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
                      {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                      {copiedCode ? 'Copied Code' : 'Copy Room Code'}
                    </button>
                    <button
                      type="button"
                      className="mm-btn-copy-action"
                      onClick={handleShareInvite}
                      title="Share or copy direct invite link"
                    >
                      {copiedLink ? <Check size={14} /> : <Share2 size={14} />}
                      {copiedLink ? 'Copied Link' : 'Share Invite Link'}
                    </button>
                  </div>
                </div>

                {/* Step-by-Step Instructions */}
                <div className="mm-instructions-panel">
                  <div className="mm-instructions-step">
                    <span className="mm-instructions-num">1.</span>
                    <span>Send room code <strong style={{ color: '#2dd4bf' }}>{roomId}</strong> to friends.</span>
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
                          <PlayerIdentityBadge
                            rating={isSelf ? userRating : (p.rating ?? 1200)}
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
                            <span className="mm-badge-host">
                              <ShieldCheck size={10} style={{ marginRight: 3 }} />
                              HOST
                            </span>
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
                          <button
                            key={size}
                            type="button"
                            aria-pressed={roomSettings.startingHandSize === size}
                            onClick={() => handleRoomSettingsChange(size, roomSettings.decks)}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                      <div className="mm-setting-label">Decks</div>
                      <div className="mm-segmented-control mm-deck-control" role="group" aria-label="Deck count">
                        {[1, 2].map((decks) => (
                          <button
                            key={decks}
                            type="button"
                            aria-pressed={roomSettings.decks === decks}
                            onClick={() => handleRoomSettingsChange(roomSettings.startingHandSize, decks)}
                          >
                            {decks} {decks === 1 ? 'Deck' : 'Decks'}
                          </button>
                        ))}
                      </div>
                      <p className="mm-settings-hint">
                        Recommended for {players.length || 2} players: {suggestedSettings.startingHandSize} cards · {suggestedSettings.decks} {suggestedSettings.decks === 1 ? 'deck' : 'decks'}
                      </p>
                      {!setupValid && players.length >= 2 && (
                        <p className="mm-settings-warning">
                          This setup needs {cardsNeeded} cards including the discard, but the selected stack has {deckCapacity}. Choose fewer starting cards or a larger stack.
                        </p>
                      )}
                      <p className="mm-settings-hint">
                        Selected stack: {deckCapacity} cards · {Math.max(0, deckCapacity - cardsNeeded)} in the market after dealing
                      </p>
                    </section>

                    <button
                      id="mm-start-game-btn"
                      type="button"
                      className="mm-btn-primary"
                      disabled={!setupValid}
                      onClick={handleStartGame}
                    >
                      <Play size={16} />
                      {players.length >= 2 ? (
                        <span>Start Game ({players.length} Players)</span>
                      ) : (
                        <span>Start Game (Need 2+ Players)</span>
                      )}
                    </button>

                    {players.length < 2 && (
                      <p className="mm-host-note">
                        Minimum 2 players required. Share code <code style={{ color: '#2dd4bf' }}>{roomId}</code> to begin.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="mm-guest-settings">
                    <strong>Starting Cards</strong>
                    <span>
                      Starting cards: {roomSettings.startingHandSize} each · {roomSettings.decks} {roomSettings.decks === 1 ? '54-card stack' : '54-card stacks'}
                    </span>
                    <p>Waiting for host to start...</p>
                  </div>
                )}

                <button
                  type="button"
                  className="mm-btn-cancel"
                  onClick={handleCancel}
                >
                  <XCircle size={16} /> Leave Room
                </button>
              </div>
            )}
              </div>
            </div>
          </div>
          <NaijaFooter />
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
