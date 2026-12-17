import { io, type Socket } from 'socket.io-client'
import { auth } from '../../firebase'
import { clearAnnouncement, publishAnnouncement, publishAnnouncements } from '../../components/announcement'

const SERVER_URL = import.meta.env.VITE_GAME_SERVER_URL ?? 'http://localhost:3001'

/**
 * Generates an unambiguous 6-character room code.
 * Strips confusing characters: 0, O, 1, I, L.
 */
export function generateRoomCode(length = 6): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

export interface PlayerData {
  uid: string
  displayName: string
  email: string
  photoURL?: string | null
  avatarId?: string
  avatarStyle?: 'preset' | 'dicebear'
  avatarFrameId?: string
  titleId?: string | null
  badgeId?: string | null
  cardBackId?: string
  tableThemeId?: string
  showcaseBadgeIds?: string[]
}

export interface VoiceSignalPayload {
  roomId: string
  sdp?: RTCSessionDescriptionInit
  candidate?: RTCIceCandidateInit
}

export interface RoomPlayer {
  uid: string
  name: string
  isHost: boolean
  calledLastCard?: boolean
  photoURL?: string | null
  avatarId?: string
  avatarStyle?: 'preset' | 'dicebear'
  avatarFrameId?: string
  titleId?: string | null
  badgeId?: string | null
  cardBackId?: string
  tableThemeId?: string
  showcaseBadgeIds?: string[]
  isAdmin?: boolean
  isBot?: boolean
  rating?: number
}

export interface PlayerEmoteData {
  roomId: string
  uid: string
  emote: 'laugh' | 'fire' | 'skull' | 'brain' | 'flag' | 'lightning'
}

export interface NetworkCard {
  id: string
  suit?: string
  shape?: string
  value?: number | string
  number?: number | string
  label?: string
  isAction?: boolean
  isWild?: boolean
}

export interface RoomUpdatePayload {
  roomId: string
  players: RoomPlayer[]
  maxPlayers?: number
  hostUid?: string
  hostName?: string
  state?: 'waiting' | 'playing' | 'ended'
  settings?: RoomSettings
}

export interface HostChangedPayload {
  roomId: string
  newHostUid?: string
  newHostName?: string
  hostUid?: string
}

export interface RoomSettings {
  minPlayers: number
  maxPlayers: number
  startingHandSize: 4 | 5 | 6 | 7 | 8
  decks: 1 | 2
}

export interface MatchFoundPayload {
  roomId: string
  matchId?: string | null
  players: RoomPlayer[]
  startsFirst: boolean
  startingPlayerUid?: string
  /** Optional 1v1 legacy fallback */
  opponent?: RoomPlayer
  settings?: RoomSettings
  startingPlayerIndex?: number
  hand?: NetworkCard[]
  discardTop?: NetworkCard
  marketCount?: number
  gameState?: GameStatePayload
}

export interface CardPlayData {
  roomId: string
  cardId: string
  card?: NetworkCard
  playerId?: string
  namedSuit?: string | null
  requestedShape?: string | null
  nextTurnIndex?: number
  senderUid?: string
  clientSentAt?: number
}

export interface DrawCardData {
  roomId: string
  playerId?: string
  count: number
  clientSentAt?: number
}

export interface WhotCallData {
  roomId: string
  playerId?: string
  cardId?: string
  namedSuit: string
}

export interface GameStatePayload {
  roomId: string
  players: RoomPlayer[]
  handCounts: Record<string, number>
  currentTurnUid: string
  currentTurnIndex: number
  discardTop: NonNullable<MatchFoundPayload['discardTop']>
  discardPile?: NetworkCard[]
  activeSuit: string | null
  pendingPenalty: number
  penaltyType: 'two' | 'three' | null
  hasDrawnThisTurn?: boolean
  marketCount: number
  status: 'playing' | 'ended'
  winnerUid?: string
  playedCount: number
  winProbabilities?: Record<string, number>
}

export type ServerMoveGrade = 'best' | 'great' | 'good' | 'forced' | 'inaccuracy' | 'blunder'

export interface MatchPlayerAnalysis {
  uid: string
  name: string
  accuracy: number
  evaluatedMoves: number
  breakdown: Record<ServerMoveGrade, number>
  primaryStyle: string
  secondaryStyle: string
  tags: string[]
  coachTip?: string
  insights?: string[]
}

export interface MatchTurningPoint {
  turnIndex: number
  actorUid: string | null
  actorName: string
  actionType: string
  winProbBefore: number | null
  winProbAfter: number | null
  winProbDelta: number | null
  grade: ServerMoveGrade | null
  reason: string
}

export interface MatchAnalysisPayload {
  players: Record<string, MatchPlayerAnalysis>
  turningPoints: MatchTurningPoint[]
}

export interface GameEndedPayload {
  roomId: string
  winnerUid: string | null
  matchId?: string | null
  handPoints?: Record<string, number>
  matchAnalysis?: MatchAnalysisPayload | null
  eloDeltas?: Record<string, number>
  newRatings?: Record<string, number>
  resultType?: string
}

export interface ReplayTurnEvaluation {
  grade: ServerMoveGrade
  scoreDelta: number
  bestMove?: {
    card?: NetworkCard | null
    suit?: string | null
    actionType?: string
  } | null
  bestAlternativeCard?: NetworkCard | null
  bestAlternativeSuit?: string | null
  reason: string
}

export interface ReplayTurnPayload {
  turnIndex?: number
  turnNumber?: number
  ts?: number
  timestamp?: string
  actorUid?: string | null
  actorName?: string | null
  actionType: string
  cardPlayed?: NetworkCard | null
  card?: NetworkCard | null
  declaredSuit?: string | null
  requestedShape?: string | null
  cardsDrawnCount?: number
  drawnCards?: NetworkCard[]
  penaltyAmount?: number | null
  marketCountAfter?: number
  tableState?: {
    topCard?: NetworkCard | null
    currentSuit?: string | null
    pendingPenaltyCount?: number
    pendingPenaltyType?: 'two' | 'three' | null
    marketCount?: number
    nextTurnUid?: string | null
  }
  playersSnapshot?: Array<{
    uid: string
    name: string
    cardCount: number
    hand: NetworkCard[]
    calledLastCard: boolean
  }>
  winProbabilities?: Record<string, number>
  winProbBefore?: number | null
  winProbAfter?: number | null
  winProbDelta?: number | null
  evaluation?: ReplayTurnEvaluation | null
  grade?: ServerMoveGrade
  insight?: string
  [key: string]: unknown
}

export interface ReplayResponsePayload {
  match: {
    id: string
    roomId?: string
    players: RoomPlayer[]
    participantUids?: string[]
    winnerUid?: string | null
    durationSec?: number
    totalMoves?: number
    status?: string
    resultType?: string
    matchAnalysis?: MatchAnalysisPayload | null
    analysisReports?: MatchPlayerAnalysis[]
    eloDeltas?: Record<string, number>
    newRatings?: Record<string, number>
    startedAt?: unknown
    createdAt?: unknown
    [key: string]: unknown
  }
  turns: ReplayTurnPayload[]
  source?: string
}

export interface GameOverData {
  roomId: string
  winnerId: string
}

export interface AdminDataResponse {
  error?: string
  activeRooms?: Array<{
    roomId: string
    playerCount: number
    players?: string[]
    createdAt?: string | number
    status?: string
  }>
  queueSize?: number
  totalConnections?: number
  uptime?: number
  [key: string]: unknown
}

export interface SecurityLogPayload {
  id: string
  timestamp: string
  type: string
  uid: string | null
  name: string | null
  roomId: string | null
  severity: 'INFO' | 'WARNING' | 'CRITICAL'
  details: string
}

export interface AdminGhostSnapshot extends GameStatePayload {
  handsByUid: Record<string, NetworkCard[]>
  market: NetworkCard[]
}

export interface AdminPacket {
  id: string
  timestamp: string
  actionType: string
  roomId: string
  actorUid: string | null
  actorName: string
  latencyMs: number | null
  card?: { label?: string; value?: number; suit?: string }
  count?: number
  requestedShape?: string
}

class GameSocket {
  private socket: Socket | null = null
  private readonly latestGameStates = new Map<string, GameStatePayload>()
  private readonly latestRoomUpdates = new Map<string, RoomUpdatePayload>()
  private readonly latestHands = new Map<string, NonNullable<MatchFoundPayload['hand']>>()
  private readonly replayCache = new Map<string, ReplayResponsePayload>()
  private cachedProfileOverride: Partial<PlayerData> | null = null
  private reconnectPlayerData: Partial<PlayerData> | null = null
  private resumeInFlight = false
  private reconnectingState = false

  private buildPlayerIdentityPayload(
    user: NonNullable<typeof auth.currentUser>,
    idToken: string,
    playerData?: Partial<PlayerData>,
  ) {
    const merged: Partial<PlayerData> = {
      ...this.cachedProfileOverride,
      ...playerData,
    }
    const displayName =
      merged.displayName?.trim() ||
      user.displayName?.trim() ||
      user.email?.split('@')[0] ||
      'Player'

    return {
      idToken,
      uid: user.uid,
      name: displayName,
      displayName,
      email: user.email ?? '',
      photoURL: merged.photoURL !== undefined ? merged.photoURL : (user.photoURL ?? null),
      avatarId: merged.avatarId,
      avatarStyle: merged.avatarStyle,
      avatarFrameId: merged.avatarFrameId,
      titleId: merged.titleId,
      badgeId: merged.badgeId,
      cardBackId: merged.cardBackId,
      tableThemeId: merged.tableThemeId,
      showcaseBadgeIds: merged.showcaseBadgeIds,
    }
  }

  private async resumeActiveMatch(): Promise<void> {
    if (!this.socket?.connected || !this.reconnectPlayerData || this.resumeInFlight) return
    const user = auth.currentUser
    if (!user) return
    this.resumeInFlight = true
    try {
      const idToken = await user.getIdToken(true)
      const identity = this.buildPlayerIdentityPayload(user, idToken, this.reconnectPlayerData)
      this.socket.emit('resume_game', identity)
    } catch {
      // A normal reconnect may not belong to an active game; leave the socket usable.
    } finally {
      this.resumeInFlight = false
    }
  }

  connect(): Socket {
    if (this.socket?.connected) return this.socket
    if (!this.socket) {
      this.socket = io(SERVER_URL, {
        transports: ['websocket', 'polling'],
        autoConnect: false,
      })

      this.socket.on('connect', () => {
        this.reconnectingState = false
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('whot:socket-connected'))
        }
        void this.resumeActiveMatch()
      })

      this.socket.io.on('reconnect_attempt', () => {
        this.reconnectingState = true
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('whot:socket-reconnecting'))
        }
      })

      this.socket.io.on('reconnect', () => {
        this.reconnectingState = false
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('whot:socket-reconnected'))
        }
      })

      const handleAnnouncement = (payload: unknown) => {
        if (typeof window !== 'undefined') publishAnnouncement(payload)
      }
      this.socket.on('admin_broadcast', handleAnnouncement)

      const handleVoiceBroadcast = (payload: { audioUrl?: string; id?: string; priority?: string }) => {
        if (!payload || !payload.audioUrl) return
        try {
          const audio = new Audio(payload.audioUrl)
          audio.volume = 1.0
          audio.play().catch((err) => console.warn('Autoplay prevented voice announcement:', err))
        } catch (e) {
          console.warn('Voice playback error:', e)
        }
        if (typeof window !== 'undefined') {
          publishAnnouncement({
            id: payload.id || `voice-${Date.now()}`,
            priority: payload.priority || 'urgent',
            message: 'Admin Voice Announcement',
            sticky: true,
          })
        }
      }

      this.socket.on('admin_voice_broadcast', handleVoiceBroadcast)
      this.socket.on('server_announcement', handleAnnouncement)
      this.socket.on('admin_announcement', handleAnnouncement)
      this.socket.on('server_announcements', (payload: unknown) => {
        if (Array.isArray(payload)) publishAnnouncements(payload)
      })
      this.socket.on('feature_flags_updated', (flags: { maintenanceMode?: boolean }) => {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('whot:feature-flags', { detail: flags }))
        }
      })
      this.socket.on('maintenance_status', (status: { maintenanceMode?: boolean }) => {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('whot:feature-flags', { detail: status }))
        }
      })
      this.socket.on('announcement_cleared', (payload: { id?: string }) => {
        if (typeof window !== 'undefined') clearAnnouncement(payload?.id)
      })
      this.socket.on('admin_ghost_snapshot', (snapshot: AdminGhostSnapshot | null) => {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('whot:admin-ghost-snapshot', { detail: snapshot }))
      })
      this.socket.on('admin_ghost_error', (payload: { error?: string }) => {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('whot:admin-ghost-error', { detail: payload }))
      })
      this.socket.on('admin_direct_warning', (payload: { message: string; sentAt?: string }) => {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('whot:admin-direct-warning', { detail: payload }))
      })
      this.socket.on('server_shutdown', (payload: unknown) => {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('whot:server-shutdown', { detail: payload }))
      })
      this.socket.on('room_closed', (payload: { message?: string }) => {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('whot:room-closed', { detail: payload }))
        }
      })
    }
    if (!this.socket.connected) {
      this.socket.connect()
    }
    return this.socket
  }

  disconnect(): void {
    this.socket?.disconnect()
    this.socket = null
    this.latestGameStates.clear()
    this.latestRoomUpdates.clear()
    this.latestHands.clear()
    this.reconnectPlayerData = null
    this.reconnectingState = false
  }

  get isConnected(): boolean {
    return this.socket?.connected ?? false
  }

  get isReconnecting(): boolean {
    return this.reconnectingState
  }

  get rawSocket(): Socket | null {
    return this.socket
  }

  // ── Emitters ────────────────────────────────────────────────

  async joinQueue(
    playerData?: Partial<PlayerData>,
    callback?: (response: unknown) => void
  ): Promise<void> {
    const socket = this.connect()
    const user = auth.currentUser
    if (!user) throw new Error('Not authenticated')

    const idToken = await user.getIdToken(true)
    const payload = this.buildPlayerIdentityPayload(user, idToken, playerData)
    this.reconnectPlayerData = { ...this.cachedProfileOverride, ...playerData, displayName: payload.displayName }

    socket.emit('join_queue', payload, callback)
  }

  leaveQueue(callback?: (response: unknown) => void): void {
    this.socket?.emit('leave_queue', callback)
  }

  sendEmote(payload: PlayerEmoteData): void {
    this.connect().emit('player_emote', payload)
  }

  async createRoom(
    playerData?: Partial<PlayerData>,
    roomId?: string
  ): Promise<string> {
    const socket = this.connect()
    const user = auth.currentUser
    if (!user) throw new Error('Not authenticated')

    const idToken = await user.getIdToken(true)
    const targetRoomId = (roomId || generateRoomCode()).trim().toUpperCase()
    const identity = this.buildPlayerIdentityPayload(user, idToken, playerData)
    const payload = {
      ...identity,
      roomId: targetRoomId,
      roomCode: targetRoomId,
    }
    this.reconnectPlayerData = { ...this.cachedProfileOverride, ...playerData, displayName: identity.displayName }

    await new Promise<void>((resolve, reject) => socket.emit('create_room', payload, (response: { error?: string } = {}) => response.error ? reject(new Error(response.error)) : resolve()))
    return targetRoomId
  }

  async joinRoom(
    roomId: string,
    playerData?: Partial<PlayerData>
  ): Promise<void> {
    const socket = this.connect()
    const user = auth.currentUser
    if (!user) throw new Error('Not authenticated')

    const idToken = await user.getIdToken(true)
    const targetRoomId = roomId.trim().toUpperCase()
    const identity = this.buildPlayerIdentityPayload(user, idToken, playerData)
    const payload = {
      ...identity,
      roomId: targetRoomId,
      roomCode: targetRoomId,
    }
    this.reconnectPlayerData = { ...this.cachedProfileOverride, ...playerData, displayName: identity.displayName }

    await new Promise<void>((resolve, reject) => socket.emit('join_room', payload, (response: { error?: string } = {}) => response.error ? reject(new Error(response.error)) : resolve()))
  }

  leaveRoom(roomId: string): void {
    this.socket?.emit('leave_room', { roomId })
    this.latestGameStates.delete(roomId)
    this.latestHands.delete(roomId)
  }

  startGame(data: { roomId: string }): void {
    this.socket?.emit('start_game', data)
  }

  updateRoomSettings(data: { roomId: string; startingHandSize: number; decks: number }): void {
    this.socket?.emit('update_room_settings', data)
  }

  playCard(data: CardPlayData): void {
    this.socket?.emit('play_card', { ...data, clientSentAt: Date.now() })
  }

  drawCard(data: DrawCardData): void {
    this.socket?.emit('draw_card', { ...data, clientSentAt: Date.now() })
  }

  passTurn(data: { roomId: string }): void {
    this.socket?.emit('pass_turn', { ...data, clientSentAt: Date.now() })
  }

  callLastCard(data: { roomId: string }): void {
    this.socket?.emit('call_last_card', { ...data, clientSentAt: Date.now() })
  }

  callWhot(data: WhotCallData): void {
    this.socket?.emit('call_whot', { ...data, clientSentAt: Date.now() })
  }

  gameOver(data: GameOverData): void {
    this.socket?.emit('game_over', data)
  }

  emitVoiceOffer(payload: VoiceSignalPayload): void { this.socket?.emit('voice_offer', payload) }
  emitVoiceAnswer(payload: VoiceSignalPayload): void { this.socket?.emit('voice_answer', payload) }
  emitIceCandidate(payload: VoiceSignalPayload): void { this.socket?.emit('ice_candidate', payload) }
  notifyVoiceReady(roomId: string): void { this.socket?.emit('voice_ready', { roomId }) }

  onVoiceReady(cb: (payload: { roomId: string }) => void): () => void {
    const socket = this.connect()
    socket.on('voice_ready', cb)
    return () => socket.off('voice_ready', cb)
  }

  onVoiceOffer(cb: (payload: VoiceSignalPayload) => void): () => void {
    const socket = this.connect()
    socket.on('voice_offer', cb)
    return () => socket.off('voice_offer', cb)
  }

  onVoiceAnswer(cb: (payload: VoiceSignalPayload) => void): () => void {
    const socket = this.connect()
    socket.on('voice_answer', cb)
    return () => socket.off('voice_answer', cb)
  }

  onIceCandidate(cb: (payload: VoiceSignalPayload) => void): () => void {
    const socket = this.connect()
    socket.on('ice_candidate', cb)
    return () => socket.off('ice_candidate', cb)
  }

  onDisconnect(cb: () => void): () => void {
    const socket = this.connect()
    socket.on('disconnect', cb)
    return () => socket.off('disconnect', cb)
  }

  onPlayerAreaRevoked(cb: (payload: { uid?: string }) => void): () => void {
    const socket = this.connect()
    socket.on('player_area_revoked', cb)
    return () => socket.off('player_area_revoked', cb)
  }

  async subscribePlayerAreaRevocations(): Promise<void> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken()
    const socket = this.connect()
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Area revocation subscription timed out.')), 7000)
      socket.emit('subscribe_player_area_revocations', { idToken }, (response: { error?: string }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve()
      })
    })
  }

  async requestAdminData(): Promise<AdminDataResponse> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken()
    const socket = this.connect()
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Timeout waiting for admin data'))
      }, 7000)
      socket.emit('get_admin_data', { idToken }, (response: AdminDataResponse) => {
        clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve(response)
      })
    })
  }

  async requestSecurityLogs(): Promise<SecurityLogPayload[]> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken()
    const socket = this.connect()
    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Timeout waiting for security telemetry.')), 7000)
      socket.emit('get_security_logs', { idToken }, (response: { error?: string; logs?: SecurityLogPayload[] }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve(Array.isArray(response?.logs) ? response.logs : [])
      })
    })
  }

  async setAdminBan(uid: string, banned: boolean, reason?: string): Promise<void> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken()
    const socket = this.connect()
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Timeout waiting for moderation confirmation.')), 7000)
      socket.emit(banned ? 'admin_ban_user' : 'admin_unban_user', { idToken, targetUid: uid, reason }, (response: { error?: string }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve()
      })
    })
  }

  async spectateAdminRoom(roomId: string): Promise<void> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken(true)
    const socket = this.connect()
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Timeout waiting for the private room snapshot.')), 7000)
      socket.emit('admin_spectate_room', { idToken, roomId }, (response: { error?: string }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve()
      })
    })
  }

  async stopAdminSpectating(roomId?: string): Promise<void> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken(true)
    const socket = this.connect()
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Timeout stopping the private room feed.')), 7000)
      socket.emit('admin_stop_spectating', { idToken, roomId }, (response: { error?: string }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve()
      })
    })
  }

  async authenticateAdminSocket(): Promise<void> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken(true)
    const socket = this.connect()
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Admin socket authentication timed out.')), 7000)
      socket.emit('admin_authenticate', { idToken }, (response: { error?: string }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve()
      })
    })
  }

  async measureAdminLatency(): Promise<number> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken()
    const socket = this.connect()
    const startedAt = performance.now()
    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Admin ping timed out.')), 7000)
      socket.emit('admin_ping', { idToken }, (response: { error?: string }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve(Math.round(performance.now() - startedAt))
      })
    })
  }

  async simulateAdminTraffic(players: 10 | 50): Promise<{ expiresAt: string }> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken(true)
    const socket = this.connect()
    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Traffic simulation request timed out.')), 7000)
      socket.emit('admin_simulate_traffic', { idToken, players }, (response: { error?: string; expiresAt?: string }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve({ expiresAt: response.expiresAt || '' })
      })
    })
  }

  async sendAdminWarning(targetUid: string, message: string): Promise<void> {
    const user = auth.currentUser
    if (!user) throw new Error('Admin authentication is required.')
    const idToken = await user.getIdToken(true)
    const socket = this.connect()
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Direct warning request timed out.')), 7000)
      socket.emit('admin_send_direct_warning', { idToken, targetUid, message }, (response: { error?: string }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve()
      })
    })
  }

  async registerPlayerPresence(profileData?: Partial<PlayerData>): Promise<void> {
    if (profileData) {
      this.cachedProfileOverride = { ...this.cachedProfileOverride, ...profileData }
    }
    const user = auth.currentUser
    if (!user) return
    const idToken = await user.getIdToken()
    const socket = this.connect()
    const payload = this.buildPlayerIdentityPayload(user, idToken, profileData)
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Player presence registration timed out.')), 7000)
      socket.emit('register_player_presence', payload, (response: { error?: string }) => {
        window.clearTimeout(timeout)
        if (response?.error) reject(new Error(response.error))
        else resolve()
      })
    })
  }

  async fetchMatchReplay(matchId: string, forceRefresh = false): Promise<ReplayResponsePayload> {
    const cleanId = matchId.trim()
    if (!cleanId) throw new Error('Invalid match ID.')
    if (!forceRefresh && this.replayCache.has(cleanId)) {
      return this.replayCache.get(cleanId)!
    }
    const user = auth.currentUser
    if (!user) throw new Error('Sign in to view this replay.')
    const idToken = await user.getIdToken()
    const base = SERVER_URL.replace(/\/$/, '')
    const response = await fetch(`${base}/api/matches/${encodeURIComponent(cleanId)}/replay`, {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(typeof payload?.error === 'string' ? payload.error : `Could not load replay (${response.status}).`)
    }
    const typed = payload as ReplayResponsePayload
    this.replayCache.set(cleanId, typed)
    return typed
  }

  onAdminPacket(cb: (packet: AdminPacket) => void): () => void {
    const socket = this.connect()
    socket.on('admin_packet_stream', cb)
    return () => socket.off('admin_packet_stream', cb)
  }

  // ── Listeners ───────────────────────────────────────────────

  onWaiting(cb: (data?: unknown) => void): () => void {
    const socket = this.connect()
    socket.on('waiting', cb)
    return () => socket.off('waiting', cb)
  }

  onMatchFound(cb: (payload: MatchFoundPayload) => void): () => void {
    const socket = this.connect()
    socket.on('match_found', cb)
    return () => socket.off('match_found', cb)
  }

  onLeftQueue(cb: (data?: unknown) => void): () => void {
    const socket = this.connect()
    socket.on('left_queue', cb)
    return () => socket.off('left_queue', cb)
  }

  onOpponentPlayedCard(cb: (data: CardPlayData) => void): () => void {
    const socket = this.connect()
    socket.on('opponent_played_card', cb)
    socket.on('opponent_played', cb)
    return () => {
      socket.off('opponent_played_card', cb)
      socket.off('opponent_played', cb)
    }
  }

  onOpponentPlayed(cb: (data: CardPlayData) => void): () => void {
    return this.onOpponentPlayedCard(cb)
  }

  onOpponentDrewCard(cb: (data: DrawCardData) => void): () => void {
    const socket = this.connect()
    socket.on('opponent_drew_card', cb)
    socket.on('opponent_drew', cb)
    return () => {
      socket.off('opponent_drew_card', cb)
      socket.off('opponent_drew', cb)
    }
  }

  onOpponentDrew(cb: (data: DrawCardData) => void): () => void {
    return this.onOpponentDrewCard(cb)
  }

  onOpponentCalledWhot(cb: (data: WhotCallData) => void): () => void {
    const socket = this.connect()
    socket.on('opponent_called_whot', cb)
    return () => socket.off('opponent_called_whot', cb)
  }

  onOpponentEmote(cb: (data: PlayerEmoteData) => void): () => void {
    const socket = this.connect()
    socket.on('opponent_emote', cb)
    return () => socket.off('opponent_emote', cb)
  }

  onOpponentDisconnected(cb: (data?: { uid?: string }) => void): () => void {
    const socket = this.connect()
    socket.on('opponent_disconnected', cb)
    return () => socket.off('opponent_disconnected', cb)
  }

  onActionError(cb: (error: unknown) => void): () => void {
    const socket = this.connect()
    socket.on('action_error', cb)
    return () => socket.off('action_error', cb)
  }

  onServerShutdown(cb: (data?: unknown) => void): () => void {
    const socket = this.connect()
    socket.on('server_shutdown', cb)
    return () => socket.off('server_shutdown', cb)
  }

  onAdminDataResponse(cb: (data: AdminDataResponse) => void): () => void {
    const socket = this.connect()
    socket.on('admin_data_response', cb)
    return () => socket.off('admin_data_response', cb)
  }

  onRoomUpdate(cb: (payload: RoomUpdatePayload) => void): () => void {
    const socket = this.connect()
    socket.on('room_updated', cb)
    socket.on('room_update', cb)
    return () => { socket.off('room_updated', cb); socket.off('room_update', cb) }
  }

  onHostChanged(cb: (payload: HostChangedPayload) => void): () => void {
    const socket = this.connect()
    socket.on('host_changed', cb)
    return () => socket.off('host_changed', cb)
  }

  onGameStarted(cb: (payload: MatchFoundPayload) => void): () => void {
    const socket = this.connect()
    socket.on('game_started', cb)
    return () => socket.off('game_started', cb)
  }

  onGameState(cb: (payload: GameStatePayload) => void): () => void {
    const socket = this.connect()
    const handleState = (payload: GameStatePayload) => {
      this.latestGameStates.set(payload.roomId, payload)
      cb(payload)
    }
    socket.on('game_state', handleState)
    this.latestGameStates.forEach(cb)
    return () => socket.off('game_state', handleState)
  }

  onHandUpdate(cb: (payload: { roomId: string; hand: NonNullable<MatchFoundPayload['hand']> }) => void): () => void {
    const socket = this.connect()
    const handleHand = (payload: { roomId: string; hand: NonNullable<MatchFoundPayload['hand']> }) => {
      this.latestHands.set(payload.roomId, payload.hand)
      cb(payload)
    }
    socket.on('hand_update', handleHand)
    this.latestHands.forEach((hand, roomId) => cb({ roomId, hand }))
    return () => socket.off('hand_update', handleHand)
  }

  onGameEnded(cb: (payload: GameEndedPayload) => void): () => void {
    const socket = this.connect()
    socket.on('game_ended', cb)
    return () => socket.off('game_ended', cb)
  }

  onGameError(cb: (error: { error?: string; message?: string } | string) => void): () => void {
    const socket = this.connect()
    socket.on('game_action_error', cb)
    socket.on('action_error', cb)
    return () => {
      socket.off('game_action_error', cb)
      socket.off('action_error', cb)
    }
  }

  onInitialHand(cb: (payload: { roomId: string; hand: NonNullable<MatchFoundPayload['hand']> }) => void): () => void {
    const socket = this.connect()
    const handleHand = (payload: { roomId: string; hand: NonNullable<MatchFoundPayload['hand']> }) => {
      this.latestHands.set(payload.roomId, payload.hand)
      cb(payload)
    }
    socket.on('initial_hand', handleHand)
    this.latestHands.forEach((hand, roomId) => cb({ roomId, hand }))
    return () => socket.off('initial_hand', handleHand)
  }
}

// Singleton instance shared across the multiplayer module
export const gameSocket = new GameSocket()
