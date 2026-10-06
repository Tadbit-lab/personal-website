import { auth } from '../../firebase'

const SERVER_URL = (import.meta.env.VITE_GAME_SERVER_URL || 'http://localhost:3001').replace(/\/$/, '')

export interface AdminRoom {
  roomId: string
  state: string
  playerCount: number
  hostUid: string
  players: Array<{ uid: string; name: string; isHost: boolean; isBot?: boolean }>
  settings?: Record<string, unknown>
  matchId?: string | null
  adminPaused?: boolean
  turnIndex?: number
  createdAt?: string | number
}

export interface AdminMatch {
  id: string
  roomId?: string
  winnerUid?: string | null
  players?: Array<{ uid: string; name: string }>
  status?: string
  totalMoves?: number
  createdAt?: { seconds?: number } | string
  durationSec?: number
}

export interface AdminPlayer {
  uid: string
  displayName: string
  email: string
  banned: boolean
  matchesPlayed: number
  wins: number
}

export class AdminRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'AdminRequestError'
  }
}

export async function adminRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const user = auth.currentUser
  if (!user) throw new Error('Sign in with an administrator account.')
  const idToken = await user.getIdToken(true)
  const adminKey = String(import.meta.env.VITE_ADMIN_KEY || '').trim()
  const response = await fetch(`${SERVER_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
      ...(adminKey ? { 'x-admin-key': adminKey } : {}),
      ...init.headers,
    },
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = response.status === 401
      ? 'Admin authentication failed. Sign in with the configured admin email, then refresh.'
      : typeof payload.error === 'string' ? payload.error : `Admin request failed (${response.status}).`
    throw new AdminRequestError(message, response.status)
  }
  return payload as T
}
