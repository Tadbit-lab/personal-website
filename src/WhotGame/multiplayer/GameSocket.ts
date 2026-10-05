import { io, type Socket } from 'socket.io-client'
import { auth } from '../../firebase'

const SERVER_URL = import.meta.env.VITE_GAME_SERVER_URL ?? 'http://localhost:3001'

export interface PlayerData {
  uid: string
  displayName: string
  email: string
  photoURL?: string | null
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
}

export interface RoomUpdatePayload {
  roomId: string
  players: RoomPlayer[]
  maxPlayers?: number
}

export interface MatchFoundPayload {
  roomId: string
  players: RoomPlayer[]
  startsFirst: boolean
  startingPlayerUid?: string
  /** Optional 1v1 legacy fallback */
  opponent?: RoomPlayer
}

export interface CardPlayData {
  roomId: string
  cardId: string
  playerId?: string
  namedSuit?: string | null
}

export interface DrawCardData {
  roomId: string
  playerId?: string
  count: number
}

export interface WhotCallData {
  roomId: string
  playerId?: string
  namedSuit: string
}

export interface GameOverData {
  roomId: string
  winnerId: string
}

export interface AdminDataResponse {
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

class GameSocket {
  private socket: Socket | null = null

  connect(): Socket {
    if (this.socket?.connected) return this.socket
    if (!this.socket) {
      this.socket = io(SERVER_URL, {
        transports: ['websocket', 'polling'],
        autoConnect: false,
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
  }

  get isConnected(): boolean {
    return this.socket?.connected ?? false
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
    const displayName =
      playerData?.displayName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'Player'

    const payload = {
      idToken,
      name: displayName,
      uid: user.uid,
      photoURL: playerData?.photoURL ?? user.photoURL ?? null,
    }

    socket.emit('join_queue', payload, callback)
  }

  leaveQueue(callback?: (response: unknown) => void): void {
    this.socket?.emit('leave_queue', callback)
  }

  async createRoom(
    playerData?: Partial<PlayerData>,
    roomId?: string,
    callback?: (response: unknown) => void
  ): Promise<string> {
    const socket = this.connect()
    const user = auth.currentUser
    if (!user) throw new Error('Not authenticated')

    const idToken = await user.getIdToken(true)
    const displayName =
      playerData?.displayName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'Player'

    const targetRoomId = (
      roomId ||
      'WHOT-' + Math.random().toString(36).substring(2, 7).toUpperCase()
    ).trim().toUpperCase()

    const payload = {
      idToken,
      uid: user.uid,
      name: displayName,
      displayName,
      email: user.email ?? '',
      photoURL: playerData?.photoURL ?? user.photoURL ?? null,
      roomId: targetRoomId,
      roomCode: targetRoomId,
    }

    socket.emit('create_room', payload, callback)
    socket.emit('join_queue', payload)
    return targetRoomId
  }

  async joinRoom(
    roomId: string,
    playerData?: Partial<PlayerData>,
    callback?: (response: unknown) => void
  ): Promise<void> {
    const socket = this.connect()
    const user = auth.currentUser
    if (!user) throw new Error('Not authenticated')

    const idToken = await user.getIdToken(true)
    const displayName =
      playerData?.displayName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'Player'

    const targetRoomId = roomId.trim().toUpperCase()

    const payload = {
      idToken,
      uid: user.uid,
      name: displayName,
      displayName,
      email: user.email ?? '',
      photoURL: playerData?.photoURL ?? user.photoURL ?? null,
      roomId: targetRoomId,
      roomCode: targetRoomId,
    }

    socket.emit('join_room', payload, callback)
    socket.emit('join_queue', payload)
  }

  leaveRoom(roomId: string): void {
    this.socket?.emit('leave_room', { roomId })
  }

  startGame(data: { roomId: string }): void {
    this.socket?.emit('start_game', data)
  }

  playCard(data: CardPlayData): void {
    this.socket?.emit('play_card', data)
  }

  drawCard(data: DrawCardData): void {
    this.socket?.emit('draw_card', data)
  }

  callWhot(data: WhotCallData): void {
    this.socket?.emit('call_whot', data)
  }

  gameOver(data: GameOverData): void {
    this.socket?.emit('game_over', data)
  }

  emitVoiceOffer(payload: VoiceSignalPayload): void { this.socket?.emit('voice_offer', payload) }
  emitVoiceAnswer(payload: VoiceSignalPayload): void { this.socket?.emit('voice_answer', payload) }
  emitIceCandidate(payload: VoiceSignalPayload): void { this.socket?.emit('ice_candidate', payload) }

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

  requestAdminData(adminKey?: string): Promise<AdminDataResponse> {
    const socket = this.connect()
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Timeout waiting for admin data'))
      }, 7000)

      const handleResponse = (data: AdminDataResponse) => {
        clearTimeout(timeout)
        socket.off('admin_data_response', handleResponse)
        resolve(data)
      }

      socket.on('admin_data_response', handleResponse)

      socket.emit('get_admin_data', { adminKey }, (ackData: AdminDataResponse) => {
        if (ackData) {
          clearTimeout(timeout)
          socket.off('admin_data_response', handleResponse)
          resolve(ackData)
        }
      })
    })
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
    socket.on('room_update', cb)
    return () => socket.off('room_update', cb)
  }

  onGameStarted(cb: (payload: { roomId: string; startingPlayerUid?: string }) => void): () => void {
    const socket = this.connect()
    socket.on('game_started', cb)
    return () => socket.off('game_started', cb)
  }
}

// Singleton instance shared across the multiplayer module
export const gameSocket = new GameSocket()
