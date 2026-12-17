import AdminVoiceRecorder from './AdminVoiceRecorder';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { AdminMark } from '../PlayerIdentityBadge'
import { publishAnnouncement } from '../../components/announcement'
import { gameSocket, type AdminGhostSnapshot, type AdminPacket, type NetworkCard } from '../multiplayer/GameSocket'
import { adminRequest, AdminRequestError, type AdminMatch, type AdminPlayer, type AdminRoom } from './adminApi'
import CommandPalette from './CommandPalette'
import LiveTelemetryChart from './LiveTelemetryChart'
import RoomPodMatrix from './RoomPodMatrix'
import PlayerAreaPanel from './PlayerAreaPanel'
import {
  CircleDashed,
  Users,
  Megaphone,
  Radio,
  Terminal,
  Activity,
  ShieldAlert,
  Globe,
  RefreshCw,
  Search,
  Trash2,
  Play,
  Square,
  EyeOff,
  Cpu,
  Bot,
  X
} from 'lucide-react'
import './admin.css'

interface AdminData {
  activeRooms: number
  queueSize: number
  totalConnections: number
  uptimeSeconds: number
  gamesLast24h: number
  gamesStarted: number
  gamesCompleted: number
  actionErrors: number
  forfeitRate: number
  memory?: { heapUsed: number; heapTotal: number }
}

interface AuditEntry {
  id: string
  actorEmail: string
  action: string
  target: string
  timestamp?: { seconds?: number }
}

interface Flags {
  maintenanceMode: boolean
  voiceEnabled: boolean
  rankedEnabled: boolean
  maxPlayers: number
  minStartingCards: number
  maxStartingCards: number
  autoFillQueueWithBots: boolean
}

interface SecurityEvent {
  id: string
  timestamp: string
  type: string
  uid: string | null
  name: string | null
  roomId: string | null
  severity: 'INFO' | 'WARNING' | 'CRITICAL'
  details: string
}

interface AdminSnapshot {
  metrics: AdminData
  rooms: AdminRoom[]
  queue: Array<{ uid: string; name: string; joinedAt: string }>
  matches: AdminMatch[]
  players: AdminPlayer[]
  audit: AuditEntry[]
  securityLogs: SecurityEvent[]
  bannedUsers: AdminPlayer[]
  alerts24h: number
  activeBans: number
  flags: Flags
  matchmakingPaused: boolean
}

interface GeographySnapshot {
  connectionsByCountry: Array<{ country: string; count: number }>
  activePoints: Array<{ city: string; count: number }>
  unknownCount: number
  recentConnections: Array<{ socketId: string; uid?: string | null; name?: string | null; region: string }>
}

interface HappyHour {
  enabled: boolean
  multiplier: number
  startsAt: string | null
  endsAt: string | null
  label: string
}

interface Notice {
  id: string
  message: string
  priority: string
  expiresAt: string | null
}

interface ReplayTurn {
  turnIndex?: number
  turnNumber?: number
  actionType?: string
  type?: string
  actorName?: string
  actorUid?: string
  winProbDelta?: number | null
  evaluation?: { grade?: string; reason?: string } | null
  timestamp?: string
  [key: string]: unknown
}

interface ReplayPayload {
  match?: {
    id?: string
    roomId?: string
    status?: string
    winnerUid?: string
    totalMoves?: number
    [key: string]: unknown
  }
  turns?: ReplayTurn[]
}

function ensureArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : []
}

const defaultFlags: Flags = {
  maintenanceMode: false,
  voiceEnabled: true,
  rankedEnabled: true,
  maxPlayers: 6,
  minStartingCards: 4,
  maxStartingCards: 8,
  autoFillQueueWithBots: false,
}

const initialSnapshot: AdminSnapshot = {
  metrics: {
    activeRooms: 0, queueSize: 0, totalConnections: 0, uptimeSeconds: 0,
    gamesLast24h: 0, gamesStarted: 0, gamesCompleted: 0, actionErrors: 0, forfeitRate: 0,
  },
  rooms: [],
  queue: [],
  matches: [],
  players: [],
  audit: [],
  securityLogs: [],
  bannedUsers: [],
  alerts24h: 0,
  activeBans: 0,
  flags: defaultFlags,
  matchmakingPaused: false,
}

function formatDate(value: AdminMatch['createdAt'] | AuditEntry['timestamp'] | SecurityEvent['timestamp']): string {
  if (typeof value === 'string') return new Date(value).toLocaleString()
  if (value && typeof value === 'object' && value.seconds) return new Date(value.seconds * 1000).toLocaleString()
  return '—'
}

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    if (display === value) return
    const duration = 300
    const start = performance.now()
    const startVal = display
    const animate = (time: number) => {
      const progress = Math.min((time - start) / duration, 1)
      setDisplay(Math.floor(startVal + (value - startVal) * progress))
      if (progress < 1) requestAnimationFrame(animate)
      else setDisplay(value)
    }
    requestAnimationFrame(animate)
  }, [value, display])

  if (value === 0) return <span className="admin-muted">—</span>
  return <>{display}</>
}

function AdminFirstVisitGuide({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="admin-guide-backdrop" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <div className="admin-guide-modal">
        <div className="admin-guide-header">
          <span className="admin-access-badge"><ShieldAlert size={14} /> OPERATOR BRIEFING</span>
          <h2 id="guide-title">Command Center 2.0 Quick Guide</h2>
        </div>
        <p className="admin-guide-intro">
          Whot operations deck guide for monitoring matches, investigating security anomalies, and executing interventions.
        </p>
        <div className="admin-guide-grid">
          <div className="admin-guide-card">
            <strong>Command Palette</strong>
            <p>Press <kbd>Ctrl</kbd> + <kbd>K</kbd> (or <kbd>Cmd</kbd> + <kbd>K</kbd>) to quickly run actions like inspecting rooms, banning players, or triggering happy hour.</p>
          </div>
          <div className="admin-guide-card">
            <strong>Room Pod Matrix &amp; Live Spectate</strong>
            <p>Every active multiplayer match displays current seats, turn clock, and draw counts. Click <em>Spectate</em> to enter live ghost inspection.</p>
          </div>
          <div className="admin-guide-card">
            <strong>Operations Terminal</strong>
            <p>Use the <code>whot&gt;</code> prompt to execute room controls (<code>pause</code>, <code>skip</code>, <code>draw</code>, <code>nuke</code>, <code>smite</code>, and <code>kick</code>).</p>
          </div>
          <div className="admin-guide-card">
            <strong>Live Threat Feed &amp; Presence</strong>
            <p>Telemetry monitors disconnect patterns and security alerts. Moderate players directly from the presence and threat logs.</p>
          </div>
        </div>
        <div className="admin-guide-actions">
          <button type="button" className="admin-control-button" onClick={onDismiss}>
            Acknowledge &amp; Dismiss
          </button>
        </div>
      </div>
    </div>
  )
}

interface PresencePanelProps {
  rooms: AdminRoom[]
  queue: Array<{ uid: string; name: string; joinedAt: string }>
  onInspectRoom: (roomId: string) => void
  onKickPlayer: (roomId: string, uid: string, name: string) => void
  onToggleBan: (uid: string, name: string, banned: boolean) => void
  bannedUids: Set<string>
  working: boolean
}

function AdminLivePresencePanel({
  rooms,
  queue,
  onInspectRoom,
  onKickPlayer,
  onToggleBan,
  bannedUids,
  working,
}: PresencePanelProps) {
  const [copiedUid, setCopiedUid] = useState<string | null>(null)

  const handleCopy = (uid: string) => {
    void navigator.clipboard.writeText(uid)
    setCopiedUid(uid)
    window.setTimeout(() => setCopiedUid(null), 2000)
  }

  const inRoomPlayers = rooms.flatMap((r) =>
    (r.players || []).map((p) => ({
      uid: p.uid,
      name: p.name,
      status: 'in_room' as const,
      roomId: r.roomId,
    }))
  )

  const queuedPlayers = (queue || []).map((q) => ({
    uid: q.uid,
    name: q.name,
    status: 'in_queue' as const,
    roomId: null,
  }))

  const allActive = [...inRoomPlayers, ...queuedPlayers]

  return (
    <section className="admin-rooms-section" aria-label="Live player presence">
      <div className="admin-section-heading">
        <h2 className="admin-section-title">Live Player Presence</h2>
        <span className="admin-muted">
          {allActive.length} active · {inRoomPlayers.length} in match · {queuedPlayers.length} in queue
        </span>
      </div>

      <div className="admin-presence-grid">
        {allActive.map((p) => {
          const isBanned = bannedUids.has(p.uid)
          return (
            <div key={`${p.uid}-${p.roomId ?? 'q'}`} className="admin-presence-card">
              <div className="admin-presence-info">
                <span className="admin-presence-name">{p.name}</span>
                <span className="admin-presence-uid" onClick={() => handleCopy(p.uid)} role="button" tabIndex={0} title="Click to copy UID">
                  <code>{p.uid.slice(0, 10)}…</code>
                  <small>{copiedUid === p.uid ? 'Copied' : 'Copy'}</small>
                </span>
                <span className={`admin-presence-pill ${p.status === 'in_room' ? 'is-room' : 'is-queue'}`}>
                  {p.status === 'in_room' ? `Room ${p.roomId}` : 'In Queue'}
                </span>
              </div>
              <div className="admin-presence-actions">
                {p.status === 'in_room' && p.roomId && (
                  <>
                    <button
                      type="button"
                      className="admin-control-button"
                      onClick={() => onInspectRoom(p.roomId!)}
                      title="Inspect match"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      className="admin-control-button is-danger"
                      onClick={() => onKickPlayer(p.roomId!, p.uid, p.name)}
                      disabled={working}
                      title="Kick from seat"
                    >
                      Kick
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={`admin-control-button ${isBanned ? '' : 'is-danger'}`}
                  onClick={() => onToggleBan(p.uid, p.name, isBanned)}
                  disabled={working}
                >
                  {isBanned ? 'Unban' : 'Restrict'}
                </button>
              </div>
            </div>
          )
        })}
        {!allActive.length && (
          <div className="admin-empty-card">
            <Users size={24} />
            <p>No players in queue or matches</p>
          </div>
        )}
      </div>
    </section>
  )
}

export default function AdminDashboard() {
  const { isAdmin, loading: authLoading } = useAuth()
  const [snapshot, setSnapshot] = useState(initialSnapshot)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [showGuide, setShowGuide] = useState(() => {
    try {
      return !localStorage.getItem('whot_admin_guide_dismissed')
    } catch {
      return false
    }
  })

  const dismissGuide = () => {
    try {
      localStorage.setItem('whot_admin_guide_dismissed', 'true')
    } catch { }
    setShowGuide(false)
  }

  const [authFailed, setAuthFailed] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const [announcementPriority, setAnnouncementPriority] = useState<'info' | 'warning' | 'urgent'>('info')
  const [announcementSticky, setAnnouncementSticky] = useState(false)
  const [playerQuery, setPlayerQuery] = useState('')
  const [geography, setGeography] = useState<GeographySnapshot>({ connectionsByCountry: [], activePoints: [], unknownCount: 0, recentConnections: [] })
  const [happyHour, setHappyHour] = useState<HappyHour>({ enabled: false, multiplier: 2, startsAt: null, endsAt: null, label: 'Happy Hour' })
  const [notices, setNotices] = useState<Notice[]>([])
  const [ghostSnapshot, setGhostSnapshot] = useState<AdminGhostSnapshot | null>(null)

  const [command, setCommand] = useState('')
  const [commandOutput, setCommandOutput] = useState('Type help for full operator guide (discover, room control, chaos, events).')
  const [typedOutput, setTypedOutput] = useState('')

  const [happyMultiplierInput, setHappyMultiplierInput] = useState('2')
  const [happyDurationInput, setHappyDurationInput] = useState('60')
  const [packetPaused, setPacketPaused] = useState(false)
  const [packetRoomFilter, setPacketRoomFilter] = useState('')
  const [packets, setPackets] = useState<AdminPacket[]>([])
  const packetListRef = useRef<HTMLDivElement>(null)
  const packetPausedRef = useRef(packetPaused)

  // In-dashboard replay drawer state
  const [replayOpen, setReplayOpen] = useState(false)
  const [replayLoading, setReplayLoading] = useState(false)
  const [replayData, setReplayData] = useState<ReplayPayload | null>(null)
  const [replayError, setReplayError] = useState('')

  const openMatchReplay = async (matchId: string) => {
    setReplayOpen(true)
    setReplayLoading(true)
    setReplayError('')
    setReplayData(null)
    try {
      const data = await adminRequest<ReplayPayload>(`/api/admin/matches/${encodeURIComponent(matchId)}/replay`)
      setReplayData(data)
    } catch (err) {
      setReplayError(err instanceof Error ? err.message : 'Could not load replay.')
    } finally {
      setReplayLoading(false)
    }
  }

  const closeMatchReplay = () => {
    setReplayOpen(false)
    setReplayData(null)
    setReplayError('')
  }

  const refresh = useCallback(async () => {
    try {
      const [metrics, roomData, matchData, playerData, auditData, flagData, securityData, bannedData, geoData, happyHourData, noticeData] = await Promise.all([
        adminRequest<AdminData>('/api/admin/metrics'),
        adminRequest<{ rooms?: unknown; queue?: unknown }>('/api/admin/rooms'),
        adminRequest<{ matches?: unknown }>('/api/admin/matches?limit=50'),
        adminRequest<{ players?: unknown }>('/api/admin/players'),
        adminRequest<{ entries?: unknown }>('/api/admin/audit'),
        adminRequest<{ flags: Flags; matchmakingPaused: boolean }>('/api/admin/flags'),
        adminRequest<{ securityLogs?: unknown; alerts24h?: number; activeBans?: number }>('/api/admin/security'),
        adminRequest<{ players?: unknown }>('/api/admin/players?banned=true'),
        adminRequest<GeographySnapshot>('/api/admin/geography'),
        adminRequest<{ happyHour?: HappyHour }>('/api/admin/happy-hour'),
        adminRequest<{ announcements?: Notice[] }>('/api/admin/announcements'),
      ])
      const rooms = ensureArray<AdminRoom>(roomData.rooms).map((room) => ({
        ...room,
        players: ensureArray<AdminRoom['players'][number]>(room.players),
      }))
      setSnapshot({
        metrics,
        rooms,
        queue: ensureArray<AdminSnapshot['queue'][number]>(roomData.queue),
        matches: ensureArray<AdminMatch>(matchData.matches).map((match) => ({
          ...match,
          players: ensureArray<NonNullable<AdminMatch['players']>[number]>(match.players),
        })),
        players: ensureArray<AdminPlayer>(playerData.players),
        audit: ensureArray<AuditEntry>(auditData.entries),
        securityLogs: ensureArray<SecurityEvent>(securityData.securityLogs),
        bannedUsers: ensureArray<AdminPlayer>(bannedData.players),
        alerts24h: Number(securityData.alerts24h) || 0,
        activeBans: Number(securityData.activeBans) || 0,
        flags: { ...defaultFlags, ...flagData.flags },
        matchmakingPaused: flagData.matchmakingPaused,
      })
      setGeography({
        connectionsByCountry: ensureArray(geoData.connectionsByCountry),
        activePoints: ensureArray(geoData.activePoints),
        unknownCount: Number(geoData.unknownCount) || 0,
        recentConnections: ensureArray(geoData.recentConnections),
      })
      setHappyHour(happyHourData.happyHour || { enabled: false, multiplier: 2, startsAt: null, endsAt: null, label: 'Happy Hour' })
      setNotices(ensureArray<Notice>(noticeData.announcements))
      setError('')
      setAuthFailed(false)
    } catch (loadError) {
      if (loadError instanceof AdminRequestError && loadError.status === 401) {
        setAuthFailed(true)
        try {
          const fallback = await gameSocket.requestAdminData()
          setSnapshot((previous) => ({
            ...previous,
            metrics: {
              ...previous.metrics,
              activeRooms: ensureArray(fallback.activeRooms).length,
              queueSize: Number(fallback.queueSize) || 0,
              totalConnections: Number(fallback.totalConnections) || 0,
              uptimeSeconds: Number(fallback.uptimeSeconds ?? fallback.uptime) || 0,
              gamesLast24h: Number(fallback.gamesLast24h) || 0,
              gamesStarted: Number(fallback.gamesStarted) || 0,
              gamesCompleted: Number(fallback.gamesCompleted) || 0,
              actionErrors: Number(fallback.actionErrors) || 0,
              forfeitRate: Number(fallback.forfeitRate) || 0,
            },
          }))
          setError('Admin REST authentication failed. Live KPIs were recovered through Socket.IO; verify ADMIN_EMAIL and Firebase token configuration.')
        } catch {
          setError('Admin authentication failed. Sign in with the configured admin email, then refresh.')
        }
      } else {
        setError(loadError instanceof Error ? loadError.message : 'Could not load admin data.')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  // Terminal typewriter effect
  useEffect(() => {
    setTypedOutput('')
    let i = 0
    const interval = setInterval(() => {
      setTypedOutput(commandOutput.slice(0, i))
      i++
      if (i > commandOutput.length) clearInterval(interval)
    }, 5)
    return () => clearInterval(interval)
  }, [commandOutput])

  useEffect(() => {
    const handleSnapshot = (event: Event) => setGhostSnapshot((event as CustomEvent<AdminGhostSnapshot | null>).detail)
    const handleError = (event: Event) => setError((event as CustomEvent<{ error?: string }>).detail?.error || 'Private room inspection failed.')
    window.addEventListener('whot:admin-ghost-snapshot', handleSnapshot)
    window.addEventListener('whot:admin-ghost-error', handleError)
    return () => {
      window.removeEventListener('whot:admin-ghost-snapshot', handleSnapshot)
      window.removeEventListener('whot:admin-ghost-error', handleError)
    }
  }, [])

  useEffect(() => {
    packetPausedRef.current = packetPaused
  }, [packetPaused])

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    const stopListening = gameSocket.onAdminPacket((packet) => {
      if (active && !packetPausedRef.current) {
        setPackets((current) => [...current.slice(-249), packet])
      }
    })
    void gameSocket.authenticateAdminSocket().catch((socketError: unknown) => {
      if (active) setError(socketError instanceof Error ? socketError.message : 'Admin packet stream authentication failed.')
    })
    return () => {
      active = false
      stopListening()
    }
  }, [isAdmin])

  useEffect(() => {
    if (!packetPaused && packetListRef.current) packetListRef.current.scrollTop = packetListRef.current.scrollHeight
  }, [packets, packetPaused])

  useEffect(() => {
    if (!isAdmin || authFailed) return
    const initialLoad = window.setTimeout(() => void refresh(), 0)
    const timer = window.setInterval(() => void refresh(), 20_000)
    return () => {
      window.clearTimeout(initialLoad)
      window.clearInterval(timer)
    }
  }, [authFailed, isAdmin, refresh])

  const perform = async (operation: () => Promise<unknown>, successMessage: string) => {
    setWorking(true)
    setError('')
    setNotice('')
    try {
      await operation()
      setNotice(successMessage)
      await refresh()
      return true
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : 'The requested action failed.')
      return false
    } finally {
      setWorking(false)
    }
  }

  const roomAction = (room: AdminRoom, action: string, uid?: string) => {
    const actionLabel = action.replaceAll('_', ' ')
    if (!window.confirm(`Confirm ${actionLabel} for room ${room.roomId}?`)) return
    void perform(
      () => adminRequest(`/api/admin/rooms/${encodeURIComponent(room.roomId)}/action`, {
        method: 'POST',
        body: JSON.stringify({ action, uid }),
      }),
      `Room action complete: ${actionLabel}.`,
    )
  }

  const updateFlags = (patch: Partial<Flags>) => {
    const flags = { ...snapshot.flags, ...patch }
    void perform(
      () => adminRequest('/api/admin/flags', { method: 'PATCH', body: JSON.stringify(flags) }),
      'Feature flags saved.',
    )
  }

  const toggleMatchmaking = () => {
    const paused = !snapshot.matchmakingPaused
    void perform(
      () => adminRequest('/api/admin/matchmaking', { method: 'POST', body: JSON.stringify({ paused }) }),
      paused ? 'Matchmaking paused.' : 'Matchmaking resumed.',
    )
  }

  const clearQueue = () => {
    if (!snapshot.queue.length || !window.confirm(`Remove all ${snapshot.queue.length} queued players?`)) return
    void perform(() => adminRequest('/api/admin/queue', { method: 'DELETE' }), 'Queue cleared.')
  }

  const sendAnnouncement = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const message = announcement.trim()
    if (!message) return
    void perform(async () => {
      const response = await adminRequest<{ announcement: unknown }>('/api/admin/broadcast', {
        method: 'POST',
        body: JSON.stringify({ message, priority: announcementPriority, sticky: announcementSticky }),
      })
      publishAnnouncement(response.announcement)
    }, 'Announcement sent to connected players.').then((success) => { if (success) setAnnouncement('') })
  }

  const searchPlayers = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    void adminRequest<{ players: AdminPlayer[] }>(`/api/admin/players?q=${encodeURIComponent(playerQuery)}`)
      .then(({ players }) => setSnapshot((previous) => ({ ...previous, players: ensureArray<AdminPlayer>(players) })))
      .catch((searchError: unknown) => setError(searchError instanceof Error ? searchError.message : 'Player search failed.'))
      .finally(() => setLoading(false))
  }

  const toggleBan = (player: AdminPlayer) => {
    const banned = !player.banned
    if (!window.confirm(`${banned ? 'Restrict' : 'Restore'} online access for ${player.displayName}?`)) return
    void perform(
      () => adminRequest(`/api/admin/players/${encodeURIComponent(player.uid)}/ban`, {
        method: 'PATCH',
        body: JSON.stringify({ banned, reason: 'Admin dashboard moderation' }),
      }),
      banned ? `${player.displayName} restricted from online play.` : `${player.displayName} restored.`,
    )
  }

  const banFromThreat = (event: SecurityEvent) => {
    const uid = event.uid
    if (!uid) return
    if (!window.confirm(`Restrict online access for ${event.name || uid}?`)) return
    void perform(
      () => adminRequest(`/api/admin/players/${encodeURIComponent(uid)}/ban`, {
        method: 'PATCH',
        body: JSON.stringify({ banned: true, reason: `Security event: ${event.type}` }),
      }),
      `${event.name || uid} restricted from online play.`,
    )
  }

  const inspectRoom = (event: SecurityEvent) => {
    if (!event.roomId) return
    const room = snapshot.rooms.find((candidate) => candidate.roomId === event.roomId)
    if (!room) {
      setNotice(`Room ${event.roomId} is no longer active.`)
      return
    }
    document.getElementById(`admin-room-${room.roomId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const executePaletteCommand = async (rawCommand: string) => {
    const input = rawCommand.trim()
    const [verb, ...rest] = input.split(/\s+/)
    const args = rest.join(' ')
    try {
      if (verb === 'inspect' && args) {
        await gameSocket.spectateAdminRoom(args.toUpperCase())
        setNotice(`Private inspection opened for room ${args.toUpperCase()}.`)
      } else if (verb === 'warn' && args) {
        const separator = args.indexOf(' ')
        if (separator < 1) throw new Error('Use warn <player UID> <message>.')
        await gameSocket.sendAdminWarning(args.slice(0, separator), args.slice(separator + 1))
        setNotice('Direct warning delivered.')
      } else if (verb === 'ban' && args) {
        const result = await adminRequest<{ players?: AdminPlayer[] }>(`/api/admin/players?q=${encodeURIComponent(args)}`)
        const matches = ensureArray<AdminPlayer>(result.players)
        const target = matches.find((player) => player.displayName.toLowerCase() === args.toLowerCase())
          || (matches.length === 1 ? matches[0] : null)
        if (!target) throw new Error(matches.length ? 'More than one player matches; use the player moderation search.' : 'No matching player found.')
        if (!window.confirm(`Restrict online access for ${target.displayName}?`)) return
        await adminRequest(`/api/admin/players/${encodeURIComponent(target.uid)}/ban`, {
          method: 'PATCH',
          body: JSON.stringify({ banned: true, reason: 'Command palette moderation' }),
        })
        setNotice(`${target.displayName} restricted from online play.`)
        await refresh()
      } else if (verb === 'kick' && args) {
        const player = snapshot.rooms.flatMap((room) => room.players.map((entry) => ({ ...entry, room })))
          .find((entry) => entry.name.toLowerCase() === args.toLowerCase())
        if (!player) throw new Error('No active room player matches that name.')
        if (!window.confirm(`Kick ${player.name} from room ${player.room.roomId}?`)) return
        await adminRequest(`/api/admin/rooms/${encodeURIComponent(player.room.roomId)}/action`, {
          method: 'POST',
          body: JSON.stringify({ action: 'kick', uid: player.uid }),
        })
        setNotice(`${player.name} removed from ${player.room.roomId}.`)
        await refresh()
      } else if (verb === 'broadcast' && args) {
        const result = await adminRequest<{ announcement: Notice }>('/api/admin/broadcast', {
          method: 'POST',
          body: JSON.stringify({ message: args, priority: 'info', sticky: false }),
        })
        setNotices((current) => [...current.filter((item) => item.id !== result.announcement.id), result.announcement])
        setNotice('Announcement sent to connected players.')
      } else if (verb === 'happyhour' && rest[0] === 'on') {
        await updateHappyHour(true, 2, 60)
        setNotice('Happy Hour started at 2× ranking points for 60 minutes.')
      } else if (input === 'clear queue') {
        if (window.confirm(`Remove all ${snapshot.queue.length} queued players?`)) {
          await adminRequest('/api/admin/queue', { method: 'DELETE' })
          setNotice('Matchmaking queue cleared.')
          await refresh()
        }
      } else {
        throw new Error('Unknown command or missing command arguments.')
      }
    } catch (commandError) {
      setError(commandError instanceof Error ? commandError.message : 'Command failed.')
    }
  }

  const runTrafficSimulation = async (players: 10 | 50) => {
    try {
      const result = await gameSocket.simulateAdminTraffic(players)
      setNotice(`Traffic simulation active: ${players} virtual players for 30 seconds (until ${new Date(result.expiresAt).toLocaleTimeString()}).`)
    } catch (simulationError) {
      setError(simulationError instanceof Error ? simulationError.message : 'Traffic simulation failed.')
    }
  }

  const exportSystemData = async () => {
    try {
      const exportData = await adminRequest<Record<string, unknown>>('/api/admin/export')
      const file = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = 'whot-system-backup.json'
      link.click()
      URL.revokeObjectURL(url)
      setNotice('System backup downloaded.')
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'System export failed.')
    }
  }

  const copyRoomId = async (roomId: string) => {
    try {
      await navigator.clipboard.writeText(roomId)
      setNotice(`Copied room ID ${roomId}.`)
    } catch {
      setError('Clipboard access is unavailable in this browser.')
    }
  }

  const updateHappyHour = async (enabled: boolean, multiplier = happyHour.multiplier, durationMinutes = 60) => {
    const response = await adminRequest<{ happyHour: HappyHour }>('/api/admin/happy-hour', {
      method: 'PUT',
      body: JSON.stringify({ enabled, multiplier, durationMinutes, label: 'Happy Hour' }),
    })
    setHappyHour(response.happyHour)
    await refresh()
  }

  const runCommand = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input = command.trim()
    if (!input) return
    const [root, ...args] = input.split(/\s+/)
    const say = (message: string) => setCommandOutput(`whot> ${input}\n${message}`)
    setWorking(true)
    setError('')
    try {
      if (root === 'help') {
        say(`WHOT ADMIN OPERATIONS TERMINAL
Authenticated · audited

DISCOVER
  status                         Server health, sockets, rooms, memory
  rooms                          Active rooms + player uids/names
  geo                            Connections by country/city

ROOM CONTROL
  room <id> spectate             Inspect seats, turn, live state
  room <id> pause | resume       Freeze / unfreeze room
  room <id> skip                 Skip current actor
  room <id> close | end          Soft close / hard end match
  room <id> kick <uid>           Remove player/bot seat
  room <id> draw <uid> [count]   Force draw (default 1, e.g. 5 = nuke-style)

CHAOS MODE
  room <id> nuke                 All seats draw 5
  room <id> reverse              Reverse turn direction
  room <id> force_star           Force active shape to star
  room <id> smite <uid>          Skip + punish target seat
  room <id> shape <suit>         Force shape: circle|square|triangle|star|cross

COMMS / EVENTS
  broadcast <message>            Global announcement
  happyhour on [x] [mins]        Enable multiplier event
  happyhour off                  Disable happy hour
  notices                        List notices
  notice remove <id>             Remove one notice
  notices clear                  Clear all notices

OPERATOR FLOW
  1) rooms  2) room <id> spectate  3) pause -> intervene -> resume`)
        return
      } else if (root === 'status') {
        say(`System ${threatDetected ? 'has active threats' : 'secure'} · ${snapshot.metrics.totalConnections} connections · ${snapshot.rooms.length} rooms · ${snapshot.queue.length} queued.`)
      } else if (root === 'rooms') {
        say(snapshot.rooms.length ? snapshot.rooms.map((room) => `${room.roomId} · ${room.state} · ${room.playerCount} players`).join('\n') : 'No active rooms.')
      } else if (root === 'geo') {
        say(geography.activePoints.length ? geography.activePoints.map((point) => `${point.city}: ${point.count}`).join('\n') : 'No coarse location data is available.')
      } else if (root === 'room' && args.length >= 2) {
        const [roomId, action, uid, count] = args
        if (action === 'spectate') {
          await gameSocket.spectateAdminRoom(roomId.toUpperCase())
          say(`Private spectator feed opened for ${roomId.toUpperCase()}.`)
        } else {
          const actionMap: Record<string, string> = { skip: 'skip_turn', end: 'force_end', draw: 'force_draw' }
          const resolvedAction = actionMap[action] || action
          await adminRequest(`/api/admin/rooms/${encodeURIComponent(roomId.toUpperCase())}/action`, {
            method: 'POST',
            body: JSON.stringify({ action: resolvedAction, uid, count: Number(count) || 1 }),
          })
          say(`Room action "${action}" completed for ${roomId.toUpperCase()}.`)
          await refresh()
        }
      } else if (root === 'broadcast' && args.length) {
        const response = await adminRequest<{ announcement: Notice }>('/api/admin/broadcast', {
          method: 'POST',
          body: JSON.stringify({ message: args.join(' '), priority: 'info', sticky: false }),
        })
        setNotices((current) => [...current.filter((item) => item.id !== response.announcement.id), response.announcement])
        say('Announcement broadcast to connected players.')
      } else if (root === 'happyhour' && (args[0] === 'on' || args[0] === 'off')) {
        await updateHappyHour(args[0] === 'on', Number(args[1]) || happyHour.multiplier, Number(args[2]) || 60)
        say(args[0] === 'on' ? 'Happy Hour enabled.' : 'Happy Hour disabled.')
      } else if (root === 'notices' && args[0] === 'clear') {
        const response = await adminRequest<{ removed: number }>('/api/admin/announcements', { method: 'DELETE' })
        setNotices([])
        say(`Removed ${response.removed} active announcement(s).`)
      } else if (root === 'notices' && !args.length) {
        say(notices.length ? notices.map((item) => `${item.id} · ${item.priority} · ${item.message}`).join('\n') : 'No active announcements.')
      } else if (root === 'notice' && args[0] === 'remove' && args[1]) {
        await adminRequest(`/api/admin/announcements/${encodeURIComponent(args[1])}`, { method: 'DELETE' })
        setNotices((current) => current.filter((item) => item.id !== args[1]))
        say(`Removed announcement ${args[1]}.`)
      } else {
        say('Unknown command. Type help to see available operations.')
      }
    } catch (commandError) {
      const message = commandError instanceof Error ? commandError.message : 'Command failed.'
      setError(message)
      say(`Error: ${message}`)
    } finally {
      setCommand('')
      setWorking(false)
    }
  }

  const handleManualRefresh = () => {
    setLoading(true)
    if (authFailed) setAuthFailed(false)
    else void refresh()
  }

  if (authLoading) return <main className="admin-page"><p className="admin-loading">VERIFYING ACCESS…</p></main>
  if (!isAdmin) {
    return (
      <main className="admin-page">
        <section className="admin-container admin-denied">
          <span className="admin-eyebrow">ACCESS DENIED</span>
          <h1 className="admin-title">Admin dashboard unavailable</h1>
          <p>Your account does not have administrator access.</p>
          <Link to="/whot/menu" className="admin-control-button">Back to menu</Link>
        </section>
      </main>
    )
  }

  const threatDetected = snapshot.securityLogs.some((event) => event.severity !== 'INFO')
  const filteredPackets = packets.filter((packet) => !packetRoomFilter.trim()
    || packet.roomId.toLowerCase().includes(packetRoomFilter.trim().toLowerCase()))

  const pulseState = error ? 'is-red' : authFailed ? 'is-amber' : 'is-teal'

  // Node heap gauge derivation
  const heapUsed = Number(snapshot.metrics.memory?.heapUsed) || 0
  const heapTotal = Number(snapshot.metrics.memory?.heapTotal) || 0
  const heapPct = heapTotal > 0 ? Math.min(100, Math.round((heapUsed / heapTotal) * 100)) : 0
  const heapColor = heapPct >= 90 ? '#ef4444' : heapPct >= 75 ? '#f59e0b' : '#2dd4bf'
  const heapUsedMb = heapUsed / (1024 * 1024)
  const heapTotalMb = heapTotal / (1024 * 1024)

  // Bot performance derivation
  const botNames = ['Amaka', 'Kofi', 'Tunde'] as const
  const botStats = botNames.map((bot) => {
    const botMatches = snapshot.matches.filter((match) =>
      (match.players || []).some((p) => p.name === bot)
    )
    const wins = botMatches.filter((match) =>
      (match.players || []).some((p) => p.uid === match.winnerUid && p.name === bot)
    ).length
    const played = botMatches.length
    const winRate = played ? Math.round((wins / played) * 100) : 0
    return { bot, played, wins, winRate }
  })

  return (
    <main className="admin-page admin-console">
      <nav className="admin-nav">
        <Link to="/whot/menu" className="menu-back-link">Whot Menu</Link>
        <span className="admin-access-badge"><AdminMark /> ADMIN ACCESS</span>
      </nav>

      <div className="admin-container admin-dashboard-container">
        <CommandPalette onExecute={executePaletteCommand} />
        {showGuide && <AdminFirstVisitGuide onDismiss={dismissGuide} />}

        <header className="admin-header-row">
          <div className="admin-title-wrap">
            <span className="admin-eyebrow">LIVE OPERATIONS</span>
            <h1 className="admin-title">
              Command Center 2.0
              <span className={`admin-live-pulse ${pulseState}`} title="Connection Status" />
            </h1>
          </div>
          <div className="admin-header-actions">
            <button className="admin-control-button" type="button" onClick={() => setShowGuide(true)}>Operator guide</button>
            <button className="admin-control-button" type="button" onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}>Command palette <kbd>Ctrl K</kbd></button>
            <button className="admin-control-button" type="button" onClick={handleManualRefresh} disabled={loading || working}>
              <RefreshCw size={14} className={loading ? 'icon-spin' : ''} />
              {loading ? 'Refreshing…' : 'Refresh now'}
            </button>
          </div>
        </header>

        {error && <p className="admin-feedback is-error" role="alert">{error}</p>}
        {notice && <p className="admin-feedback" role="status">{notice}</p>}

        <LiveTelemetryChart />

        {/* SERVER INTEGRITY BLOCK */}
        {(() => {
          const logs = snapshot.securityLogs || []
          const criticalCount = logs.filter((e) => e.severity === 'CRITICAL').length
          const warningCount = logs.filter((e) => e.severity === 'WARNING').length
          const infoCount = logs.filter((e) => e.severity === 'INFO').length
          const totalThreats = logs.length
          const recentBlips = logs.slice(-10)

          const scrollToThreatFeed = () => {
            document.querySelector('[aria-label="Live threat feed"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }

          return (
            <section className="admin-stats-grid admin-integrity-grid" aria-label="Server integrity">
              {/* THREATS HERO CARD */}
              <article
                className={`admin-stat-card admin-threat-card ${criticalCount > 0 ? 'is-critical-threat' : warningCount > 0 ? 'is-warning-threat' : 'is-clear-threat'
                  }`}
                onClick={scrollToThreatFeed}
                role="button"
                tabIndex={0}
                title="Click to jump to Live Threat Feed"
              >
                <div className="admin-stat-card-header">
                  <span className="admin-stat-label">Threats</span>
                  <span className="admin-threat-jump-hint">Jump to feed ↓</span>
                </div>

                <div className="admin-threat-card-body">
                  <strong className="admin-stat-value">
                    {totalThreats === 0 ? (
                      <span className="admin-threat-clear-badge">ALL CLEAR</span>
                    ) : (
                      <AnimatedNumber value={totalThreats} />
                    )}
                  </strong>

                  {totalThreats > 0 && (
                    <div className="admin-threat-pills">
                      {criticalCount > 0 && <span className="admin-pill is-critical">{criticalCount} CRIT</span>}
                      {warningCount > 0 && <span className="admin-pill is-warning">{warningCount} WARN</span>}
                      {infoCount > 0 && <span className="admin-pill is-info">{infoCount} INFO</span>}
                    </div>
                  )}
                </div>

                {totalThreats > 0 ? (
                  <div className="admin-threat-blip-strip" aria-label="Recent security event severity blips">
                    {recentBlips.map((blip, idx) => (
                      <span
                        key={blip.id || idx}
                        className={`admin-threat-blip is-${blip.severity.toLowerCase()}`}
                        title={`${blip.type} (${blip.severity}) · ${formatDate(blip.timestamp)}`}
                      />
                    ))}
                  </div>
                ) : (
                  <span className="admin-threat-subtext">Session telemetry secure</span>
                )}
              </article>

              <article className={`admin-stat-card ${snapshot.alerts24h > 0 ? 'is-warning' : ''}`}>
                <div className="admin-stat-card-header">
                  <span className="admin-stat-label">Alerts · 24 Hours</span>
                </div>
                <strong className="admin-stat-value">
                  <AnimatedNumber value={snapshot.alerts24h} />
                </strong>
                <span className="admin-threat-subtext">Rolling daily volume</span>
              </article>

              <article className={`admin-stat-card ${snapshot.activeBans > 0 ? 'is-active' : ''}`}>
                <div className="admin-stat-card-header">
                  <span className="admin-stat-label">Active Bans</span>
                </div>
                <strong className="admin-stat-value">
                  <AnimatedNumber value={snapshot.activeBans} />
                </strong>
                <span className="admin-threat-subtext">Restricted accounts</span>
              </article>
            </section>
          )
        })()}

        {/* TERMINAL */}
        <section className="admin-cli admin-card-wrapper" aria-label="Admin command line">
          <div className="admin-terminal-header">
            <span><Terminal size={14} /> OPERATIONS TERMINAL</span>
            <span className="admin-terminal-blink">_</span>
          </div>
          <pre className="admin-cli-output" aria-live="polite">{typedOutput}</pre>
          <form className="admin-cli-form" onSubmit={(event) => void runCommand(event)}>
            <label htmlFor="admin-command">whot&gt;</label>
            <input id="admin-command" value={command} onChange={(event) => setCommand(event.target.value)} placeholder="help" autoComplete="off" />
            <button className="admin-control-button" type="submit" disabled={working || !command.trim()}>Run</button>
          </form>
        </section>

        {/* TRAFFIC GROUP */}
        <div className="admin-section-group">
          <h3 className="admin-group-title">TRAFFIC</h3>

          <section className="admin-control-grid">
            <article className="admin-rooms-section">
              <div className="admin-section-heading">
                <h2 className="admin-section-title">Matchmaking</h2>
                <span className={`admin-state ${snapshot.matchmakingPaused ? 'is-paused' : ''}`}>
                  {snapshot.matchmakingPaused ? 'Paused' : 'Accepting players'}
                </span>
              </div>
              <p className="admin-muted">{snapshot.queue.length} players waiting in queue.</p>
              <div className="admin-button-row">
                <button className="admin-control-button" type="button" onClick={toggleMatchmaking} disabled={working}>
                  {snapshot.matchmakingPaused ? <Play size={14} /> : <Square size={14} />}
                  {snapshot.matchmakingPaused ? 'Resume queue' : 'Pause queue'}
                </button>
                <button className="admin-control-button is-danger" type="button" onClick={clearQueue} disabled={working || !snapshot.queue.length}>
                  <Trash2 size={14} /> Clear queue
                </button>
              </div>
              {snapshot.queue.length > 0 && (
                <ul className="admin-queue-list">
                  {snapshot.queue.map((player) => (
                    <li key={player.uid}>
                      <span>{player.name}</span><code>{player.uid}</code>
                      <button type="button" onClick={() => {
                        if (window.confirm(`Remove ${player.name} from the queue?`)) {
                          void perform(
                            () => adminRequest(`/api/admin/queue/${encodeURIComponent(player.uid)}`, { method: 'DELETE' }),
                            `${player.name} removed from queue.`,
                          )
                        }
                      }} disabled={working}>Remove</button>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <article className="admin-rooms-section">
              <div className="admin-section-heading">
                <h2 className="admin-section-title">Traffic simulator</h2>
                <span className="admin-muted">30s virtual load</span>
              </div>
              <p className="admin-muted">Virtual sessions exercise telemetry without joining the live matchmaking queue or affecting player accounts.</p>
              <div className="admin-button-row">
                <button className="admin-control-button" type="button" onClick={() => void runTrafficSimulation(10)} disabled={working}>Simulate 10 Players</button>
                <button className="admin-control-button" type="button" onClick={() => void runTrafficSimulation(50)} disabled={working}>Simulate 50 Players</button>
              </div>
            </article>
          </section>

          <PlayerAreaPanel players={ensureArray<AdminPlayer>(snapshot.players)} />

          <AdminLivePresencePanel
            rooms={ensureArray<AdminRoom>(snapshot.rooms)}
            queue={snapshot.queue}
            onInspectRoom={(roomId) => {
              void gameSocket.spectateAdminRoom(roomId)
                .then(() => setNotice(`Inspecting private game state for ${roomId}.`))
                .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Spectator connection failed.'))
            }}
            onKickPlayer={(roomId, uid, name) => {
              if (!window.confirm(`Kick ${name} from room ${roomId}?`)) return
              void perform(
                () => adminRequest(`/api/admin/rooms/${encodeURIComponent(roomId)}/action`, {
                  method: 'POST',
                  body: JSON.stringify({ action: 'kick', uid }),
                }),
                `${name} removed from ${roomId}.`
              )
            }}
            onToggleBan={(uid, name, isBanned) => {
              void perform(
                () => adminRequest(`/api/admin/players/${encodeURIComponent(uid)}/ban`, {
                  method: 'PATCH',
                  body: JSON.stringify({ banned: !isBanned, reason: 'Live presence moderation' }),
                }),
                isBanned ? `Restored online access for ${name}.` : `${name} restricted from online play.`
              )
            }}
            bannedUids={new Set(snapshot.bannedUsers.map((b) => b.uid))}
            working={working}
          />

          <section className="admin-rooms-section" aria-label="Active rooms">
            <div className="admin-section-heading">
              <h2 className="admin-section-title">Active rooms</h2>
              <span className="admin-muted">{snapshot.rooms.length} live</span>
            </div>
            {snapshot.rooms.length > 0 ? (
              <RoomPodMatrix
                rooms={ensureArray<AdminRoom>(snapshot.rooms)}
                working={working}
                onInspect={(room) => {
                  void gameSocket.spectateAdminRoom(room.roomId)
                    .then(() => setNotice(`Inspecting private game state for ${room.roomId}.`))
                    .catch((spectateError: unknown) => setError(spectateError instanceof Error ? spectateError.message : 'Spectator connection failed.'))
                }}
                onAction={roomAction}
                onCopy={(roomId) => { void copyRoomId(roomId) }}
              />
            ) : (
              <div className="admin-empty-card">
                <CircleDashed size={24} />
                <p>Waiting for games</p>
              </div>
            )}
          </section>

          {ghostSnapshot && (
            <section className="admin-rooms-section admin-ghost-panel" aria-label="Private ghost spectator">
              <div className="admin-section-heading">
                <h2 className="admin-section-title">Private room inspection · {ghostSnapshot.roomId}</h2>
                <button className="admin-control-button" type="button" onClick={() => {
                  void gameSocket.stopAdminSpectating(ghostSnapshot.roomId).catch((stopError: unknown) => setError(stopError instanceof Error ? stopError.message : 'Could not stop spectating.'))
                }}>
                  <EyeOff size={14} /> Stop spectating
                </button>
              </div>
              <div className="admin-ghost-board">
                <div><span>Discard top</span><strong>{ghostSnapshot.discardTop?.label || ghostSnapshot.discardTop?.value || '—'} · {ghostSnapshot.discardTop?.suit || 'unknown'}</strong></div>
                <div><span>Active shape</span><strong>{ghostSnapshot.activeSuit || 'None'}</strong></div>
                <div><span>Market</span><strong>{ghostSnapshot.market.length} cards</strong></div>
                {ghostSnapshot.players.map((player) => {
                  const hand = ghostSnapshot.handsByUid[player.uid] || []
                  return <div className="admin-ghost-hand" key={player.uid}><span>{player.name} · {hand.length} cards</span><strong>{hand.map((card) => card.label || `${card.value} ${card.suit || card.shape || ''}`).join(' · ') || 'Empty hand'}</strong></div>
                })}
              </div>
              <div className="admin-deck-inspector">
                <div className="admin-section-heading">
                  <h3 className="admin-section-title">Unplayed market order</h3>
                  <button className="admin-control-button" type="button" onClick={() => {
                    const room = snapshot.rooms.find((candidate) => candidate.roomId === ghostSnapshot.roomId)
                    if (room) roomAction(room, 'reshuffle_market')
                  }} disabled={working || ghostSnapshot.status !== 'playing'}>Reshuffle market</button>
                </div>
                <div className="admin-market-carousel admin-panel-scroll" aria-label={`${ghostSnapshot.market.length} cards remaining in market`}>
                  {ensureArray<NetworkCard>(ghostSnapshot.market).map((card, index) => (
                    <span className="admin-market-card" key={`${card.id}-${index}`} title={`${card.label || card.value} ${card.suit || card.shape || ''}`}>
                      <strong>{card.label || card.value}</strong><small>{card.suit || card.shape || 'WHOT'}</small>
                    </span>
                  ))}
                  {!ghostSnapshot.market.length && <span className="admin-muted">Market is empty.</span>}
                </div>
              </div>
            </section>
          )}
        </div>

        {/* CONTROLS GROUP */}
        <div className="admin-section-group">
          <h3 className="admin-group-title">CONTROLS</h3>

          {/* NEW: HEAP + BOT GRID */}
          <section className="admin-control-grid">
            <article className="admin-rooms-section">
              <div className="admin-section-heading">
                <h2 className="admin-section-title"><Cpu size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} /> Node heap</h2>
                <span className="admin-muted">{heapPct || 0}%</span>
              </div>
              <div className="admin-heap-readout">
                <strong style={{ color: heapColor }}>
                  {heapUsed > 0 ? `${heapUsedMb.toFixed(0)} MB` : '—'}
                </strong>
                <span className="admin-muted">
                  / {heapTotal > 0 ? `${heapTotalMb.toFixed(0)} MB reserved` : 'metrics pending'}
                </span>
              </div>
              <div className="admin-heap-track" aria-label="Heap usage">
                <div
                  className="admin-heap-fill"
                  style={{
                    width: `${heapPct}%`,
                    background: heapColor,
                    boxShadow: `0 0 12px ${heapColor}55`,
                  }}
                />
              </div>
              <p className="admin-muted" style={{ marginTop: 10 }}>
                Live Node.js process memory from metrics payload. No Firestore reads.
              </p>
            </article>

            <article className="admin-rooms-section">
              <div className="admin-section-heading">
                <h2 className="admin-section-title"><Bot size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} /> Bot balance</h2>
                <span className="admin-muted">derived from recent matches</span>
              </div>
              <div className="admin-bot-grid">
                {botStats.map(({ bot, played, wins, winRate }) => (
                  <div className="admin-bot-row" key={bot}>
                    <div>
                      <strong>{bot}</strong>
                      <small>{wins}W / {played}G</small>
                    </div>
                    <span
                      className="admin-bot-rate"
                      style={{ color: winRate >= 55 ? '#2dd4bf' : winRate <= 40 ? '#f59e0b' : '#f5f0e8' }}
                    >
                      {played ? `${winRate}%` : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </article>
          </section>

          <section className="admin-control-grid">
            <article className="admin-rooms-section">
              <div className="admin-section-heading"><h2 className="admin-section-title">Service flags</h2></div>
              <div className="admin-toggle-list">
                {([
                  ['maintenanceMode', 'Maintenance mode'],
                  ['voiceEnabled', 'Voice chat'],
                  ['rankedEnabled', 'Ranked match stats'],
                ] as const).map(([key, label]) => (
                  <label key={key} className="admin-toggle">
                    <span>{label}</span>
                    <input type="checkbox" checked={snapshot.flags[key]} onChange={(event) => updateFlags({ [key]: event.target.checked })} disabled={working} />
                  </label>
                ))}
                <label className="admin-toggle">
                  <span>Auto-Fill Queue with Bots (30s Timeout)</span>
                  <input
                    type="checkbox"
                    checked={snapshot.flags.autoFillQueueWithBots}
                    onChange={(event) => updateFlags({ autoFillQueueWithBots: event.target.checked })}
                    disabled={working}
                  />
                </label>
                <div className="admin-select-group">
                  <label className="admin-toggle">
                    <span>Maximum room size</span>
                    <select className="admin-select" value={snapshot.flags.maxPlayers} onChange={(event) => updateFlags({ maxPlayers: Number(event.target.value) })} disabled={working}>
                      {[2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count} players</option>)}
                    </select>
                  </label>
                  <label className="admin-toggle">
                    <span>Starting cards · minimum</span>
                    <select className="admin-select" value={snapshot.flags.minStartingCards} onChange={(event) => updateFlags({ minStartingCards: Number(event.target.value) })} disabled={working}>
                      {[4, 5, 6, 7, 8].map((count) => <option key={count} value={count}>{count} cards</option>)}
                    </select>
                  </label>
                  <label className="admin-toggle">
                    <span>Starting cards · maximum</span>
                    <select className="admin-select" value={snapshot.flags.maxStartingCards} onChange={(event) => updateFlags({ maxStartingCards: Number(event.target.value) })} disabled={working}>
                      {[4, 5, 6, 7, 8].map((count) => <option key={count} value={count}>{count} cards</option>)}
                    </select>
                  </label>
                </div>
              </div>
            </article>

            <article className="admin-rooms-section">
              <div className="admin-section-heading">
                <h2 className="admin-section-title">Happy Hour</h2>
                <span className={`admin-state ${happyHour.enabled ? '' : 'is-paused'}`}>{happyHour.enabled ? 'Active' : 'Inactive'}</span>
              </div>
              <p className="admin-muted">Bonus ranking points are stored separately from wins, win rate, and leaderboard match counts.</p>
              {happyHour.enabled && happyHour.endsAt && <p className="admin-happy-countdown">Ends {new Date(happyHour.endsAt).toLocaleString()} · {happyHour.multiplier}× points</p>}
              <div className="admin-happy-controls">
                <label>Points multiplier<input type="number" min="1" max="10" value={happyMultiplierInput} onChange={(event) => setHappyMultiplierInput(event.target.value)} /></label>
                <label>Duration · minutes<input type="number" min="1" max="1440" value={happyDurationInput} onChange={(event) => setHappyDurationInput(event.target.value)} /></label>
              </div>
              <div className="admin-button-row">
                <button className="admin-control-button" type="button" onClick={() => void perform(() => updateHappyHour(true, Number(happyMultiplierInput), Number(happyDurationInput)), 'Happy Hour started.')} disabled={working}>Start Happy Hour</button>
                <button className="admin-control-button is-danger" type="button" onClick={() => void perform(() => updateHappyHour(false), 'Happy Hour stopped.')} disabled={working || !happyHour.enabled}>Stop</button>
              </div>
            </article>

            <article className="admin-rooms-section">
              <div className="admin-section-heading"><h2 className="admin-section-title">Broadcast</h2></div>
              <AdminVoiceRecorder />
              <form className="admin-broadcast-form" onSubmit={sendAnnouncement}>
                <label htmlFor="admin-announcement">Announcement for connected players</label>
                <textarea id="admin-announcement" maxLength={500} value={announcement} onChange={(event) => setAnnouncement(event.target.value)} placeholder="Share a short service update…" />
                <div className="admin-select-group">
                  <label htmlFor="admin-announcement-priority">Priority</label>
                  <select
                    id="admin-announcement-priority"
                    className="admin-select"
                    value={announcementPriority}
                    onChange={(event) => setAnnouncementPriority(event.target.value as typeof announcementPriority)}
                  >
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <label className="admin-toggle">
                  <span>Keep visible until dismissed or expired</span>
                  <input type="checkbox" checked={announcementSticky} onChange={(event) => setAnnouncementSticky(event.target.checked)} />
                </label>
                <button className="admin-control-button" type="submit" disabled={working || !announcement.trim()}>
                  {working ? 'Sending…' : 'Send Broadcast'}
                </button>
              </form>
            </article>

            <article className="admin-rooms-section">
              <div className="admin-section-heading">
                <h2 className="admin-section-title">Active announcements</h2>
                <div className="admin-button-row">
                  <span className="admin-muted">{notices.length} active</span>
                  <button className="admin-control-button is-danger" type="button" onClick={() => void perform(async () => {
                    await adminRequest('/api/admin/announcements', { method: 'DELETE' })
                    setNotices([])
                  }, 'All announcements removed.')} disabled={working || !notices.length}>Clear all</button>
                </div>
              </div>
              {notices.length > 0 ? (
                <div className="admin-notice-list admin-panel-scroll">
                  {notices.map((item) => <div className="admin-notice-row" key={item.id}>
                    <div><strong>{item.message}</strong><small>{item.id} · {item.priority}{item.expiresAt ? ` · expires ${new Date(item.expiresAt).toLocaleString()}` : ''}</small></div>
                    <button className="admin-control-button is-danger" type="button" onClick={() => void perform(async () => {
                      await adminRequest(`/api/admin/announcements/${encodeURIComponent(item.id)}`, { method: 'DELETE' })
                      setNotices((current) => current.filter((notice) => notice.id !== item.id))
                    }, 'Announcement removed.')} disabled={working}>Remove</button>
                  </div>)}
                </div>
              ) : (
                <div className="admin-empty-card">
                  <Megaphone size={24} />
                  <p>No announcements</p>
                </div>
              )}
            </article>
          </section>
        </div>

        {/* INTELLIGENCE GROUP */}
        <div className="admin-section-group">
          <h3 className="admin-group-title">INTELLIGENCE</h3>

          <section className="admin-control-grid">
            <article className="admin-rooms-section">
              <div className="admin-section-heading">
                <h2 className="admin-section-title">Geographic telemetry</h2>
                <span className="admin-muted">{snapshot.metrics.totalConnections} live connections</span>
              </div>
              <p className="admin-muted">Coarse location uses deployment proxy headers when <code>TRUST_PROXY_GEO_HEADERS=true</code>.</p>

              {geography.connectionsByCountry.length > 0 || geography.activePoints.length > 0 ? (
                <div className="admin-geo-list admin-panel-scroll">
                  {geography.connectionsByCountry.map((entry) => (
                    <div className="admin-geo-row" key={entry.country}>
                      <span>{entry.country}</span><strong>{entry.count}</strong>
                    </div>
                  ))}
                  {geography.activePoints.map((entry) => (
                    <div className="admin-geo-row admin-geo-city" key={entry.city}>
                      <span>{entry.city}</span><strong>{entry.count}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="admin-empty-card">
                  <Globe size={24} />
                  <p>Location unknown ({geography.unknownCount} active)</p>
                </div>
              )}
            </article>

            <article className="admin-rooms-section admin-packet-panel" aria-label="Live packet stream">
              <div className="admin-section-heading">
                <div><h2 className="admin-section-title">Real-time packet stream</h2><span className="admin-muted">Authenticated admin feed · {filteredPackets.length} events</span></div>
                <div className="admin-packet-controls">
                  <input
                    aria-label="Filter packet stream by room"
                    placeholder="Filter by room"
                    value={packetRoomFilter}
                    onChange={(event) => setPacketRoomFilter(event.target.value)}
                  />
                  <button className="admin-control-button" type="button" onClick={() => setPacketPaused((paused) => !paused)}>{packetPaused ? 'Resume log' : 'Pause log'}</button>
                  <button className="admin-control-button" type="button" onClick={() => setPackets([])}>Clear log</button>
                </div>
              </div>
              <div className="admin-packet-terminal admin-panel-scroll" ref={packetListRef} aria-live="off">
                {filteredPackets.map((packet) => {
                  const time = new Date(packet.timestamp).toLocaleTimeString()
                  const card = packet.card ? ` [${packet.card.label || packet.card.value} ${packet.card.suit || ''}]` : ''
                  const actor = packet.actorName ? ` (${packet.actorName})` : ''
                  const latency = packet.latencyMs === null ? '' : ` ${packet.latencyMs}ms`
                  return <p key={packet.id} className="admin-packet-row">
                    <time>[{time}]</time> <strong>{packet.actionType}</strong> - Room {packet.roomId}{actor}{card}{latency}
                  </p>
                })}
                {!filteredPackets.length && (
                  <div className="admin-empty-card">
                    <Radio size={24} className={!packetPaused ? 'pulse-icon' : ''} />
                    <p>{packetPaused ? 'Packet log paused.' : 'Listening for packets…'}</p>
                  </div>
                )}
              </div>
            </article>
          </section>

          <section className="admin-rooms-section" aria-label="Live threat feed">
            <div className="admin-section-heading">
              <h2 className="admin-section-title">Live threat feed</h2>
              <span className="admin-muted">{snapshot.securityLogs.length} recent events</span>
            </div>
            <div className="admin-scroll-table">
              <table className="admin-table admin-security-table">
                <thead><tr><th>Timestamp</th><th>Event</th><th>User</th><th>Room</th><th>Severity</th><th>Actions</th></tr></thead>
                <tbody>
                  {snapshot.securityLogs.map((event) => (
                    <tr key={event.id}>
                      <td>{formatDate(event.timestamp)}</td>
                      <td><strong>{event.type.replaceAll('_', ' ')}</strong><small>{event.details}</small></td>
                      <td>{event.name || 'Unknown'}<small>{event.uid || 'No user ID'}</small></td>
                      <td>{event.roomId || '—'}</td>
                      <td><span className={`admin-severity is-${event.severity.toLowerCase()}`}>{event.severity}</span></td>
                      <td>
                        <div className="admin-button-row">
                          {event.uid && <button className="admin-control-button is-danger" type="button" onClick={() => banFromThreat(event)} disabled={working || snapshot.bannedUsers.some((player) => player.uid === event.uid)}>Ban User</button>}
                          {event.roomId && <button className="admin-control-button" type="button" onClick={() => inspectRoom(event)}>Inspect Room</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!snapshot.securityLogs.length && <tr><td colSpan={6} className="admin-empty-state"><ShieldAlert size={20} className="inline-icon" /> No security events recorded.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* MODERATION GROUP */}
        <div className="admin-section-group">
          <h3 className="admin-group-title">MODERATION</h3>

          <section className="admin-control-grid">
            <article className="admin-rooms-section" aria-label="Banned accounts">
              <div className="admin-section-heading">
                <h2 className="admin-section-title">Banned users</h2>
                <span className="admin-muted">{snapshot.bannedUsers.length} accounts</span>
              </div>
              {snapshot.bannedUsers.length > 0 ? (
                <div className="admin-player-list admin-panel-scroll">
                  {snapshot.bannedUsers.map((player) => (
                    <div className="admin-player-row" key={player.uid}>
                      <div><strong>{player.displayName}</strong><small>{player.email || player.uid}</small></div>
                      <button className="admin-control-button" type="button" onClick={() => toggleBan(player)} disabled={working}>Unban User</button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="admin-empty-card">
                  <Activity size={24} />
                  <p>No accounts currently banned.</p>
                </div>
              )}
            </article>

            <article className="admin-rooms-section">
              <div className="admin-section-heading"><h2 className="admin-section-title">Player moderation</h2></div>
              <form className="admin-search-form" onSubmit={searchPlayers}>
                <input aria-label="Search players" value={playerQuery} onChange={(event) => setPlayerQuery(event.target.value)} placeholder="Name, email, or player ID" />
                <button className="admin-control-button" type="submit" disabled={loading}>
                  <Search size={14} /> Search
                </button>
              </form>
              {snapshot.players.length > 0 ? (
                <div className="admin-player-list admin-panel-scroll">
                  {snapshot.players.slice(0, 30).map((player) => (
                    <div className="admin-player-row" key={player.uid}>
                      <div><strong>{player.displayName}</strong><small>{player.email || player.uid} · {player.wins} wins / {player.matchesPlayed} games</small></div>
                      <button className={`admin-control-button${player.banned ? '' : ' is-danger'}`} type="button" onClick={() => toggleBan(player)} disabled={working}>
                        {player.banned ? 'Restore access' : 'Restrict'}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="admin-empty-card">
                  <Users size={24} />
                  <p>Search for players to moderate.</p>
                </div>
              )}
            </article>
          </section>

          <section className="admin-rooms-section">
            <div className="admin-section-heading"><h2 className="admin-section-title">Recent matches</h2><Link to="/whot/leaderboard" className="admin-teal-link">Leaderboard</Link></div>
            <div className="admin-scroll-table">
              <table className="admin-table">
                <thead><tr><th>Match</th><th>Players</th><th>Result</th><th>Moves</th><th>Started</th><th /></tr></thead>
                <tbody>
                  {snapshot.matches.map((match) => (
                    <tr key={match.id}>
                      <td><code>{match.roomId || match.id.slice(0, 8)}</code></td>
                      <td>{match.players?.map((player) => player.name).join(' · ') || '—'}</td>
                      <td>{match.players?.find((player) => player.uid === match.winnerUid)?.name || (match.status === 'ended' ? 'No winner' : 'In progress')}</td>
                      <td>{match.totalMoves ?? 0}</td>
                      <td>{formatDate(match.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className="admin-control-button"
                          onClick={() => void openMatchReplay(match.id)}
                        >
                          Replay
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!snapshot.matches.length && <tr><td colSpan={6} className="admin-empty-state">No match records yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-rooms-section">
            <div className="admin-section-heading"><h2 className="admin-section-title">Admin audit log</h2><span className="admin-muted">{snapshot.audit.length} entries</span></div>
            {snapshot.audit.length > 0 ? (
              <div className="admin-audit-list admin-panel-scroll">
                {snapshot.audit.map((entry) => (
                  <article key={entry.id} className="admin-audit-row">
                    <time>{formatDate(entry.timestamp)}</time><strong>{entry.action.replaceAll('_', ' ')}</strong>
                    <span>{entry.actorEmail} → {entry.target}</span>
                  </article>
                ))}
              </div>
            ) : (
              <div className="admin-empty-card">
                <Activity size={24} />
                <p>Administrative actions will be recorded here.</p>
              </div>
            )}

            <div className="admin-export-action mt-4">
              <button className="admin-control-button" type="button" onClick={() => void exportSystemData()} disabled={working}>Export system backup</button>
            </div>
          </section>
        </div>

      </div>

      {/* REPLAY DRAWER */}
      {replayOpen && (
        <div className="admin-replay-backdrop" role="dialog" aria-modal="true" aria-label="Match replay drawer">
          <aside className="admin-replay-drawer">
            <header className="admin-replay-drawer-head">
              <div>
                <span className="admin-eyebrow">GOD-MODE REPLAY</span>
                <h2 className="admin-section-title">
                  {replayData?.match?.roomId || replayData?.match?.id || 'Match inspection'}
                </h2>
              </div>
              <button type="button" className="admin-control-button" onClick={closeMatchReplay}>
                <X size={14} /> Close
              </button>
            </header>

            {replayLoading && <p className="admin-muted">Loading replay payload…</p>}
            {replayError && <p className="admin-feedback is-error">{replayError}</p>}

            {!replayLoading && !replayError && replayData && (
              <div className="admin-replay-drawer-body">
                <p className="admin-muted">
                  Turns: {Array.isArray(replayData.turns) ? replayData.turns.length : 0}
                  {' · '}
                  Status: {String(replayData.match?.status || '—')}
                  {' · '}
                  Winner: {String(replayData.match?.winnerUid || 'none')}
                </p>

                <div className="admin-replay-turn-list admin-panel-scroll">
                  {(replayData.turns || []).slice(0, 250).map((turn, index) => {
                    const num = turn.turnIndex ?? turn.turnNumber ?? index
                    const grade = turn.evaluation?.grade ? ` · ${turn.evaluation.grade.toUpperCase()}` : ''
                    return (
                      <article key={String(num)} className="admin-replay-turn-row">
                        <code>#{String(num)}</code>
                        <strong>{String(turn.actionType || turn.type || 'event')}{grade}</strong>
                        <span>{String(turn.actorName || turn.actorUid || 'system')}</span>
                      </article>
                    )
                  })}
                  {!(replayData.turns || []).length && (
                    <p className="admin-muted">No turn payload in this match record.</p>
                  )}
                </div>

                <div className="admin-replay-drawer-footer">
                  <Link
                    className="admin-teal-link"
                    to={`/whot/replay/${encodeURIComponent(String(replayData.match?.id || ''))}`}
                  >
                    Open full cinematic replay →
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </main>
  )
}
