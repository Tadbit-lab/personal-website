import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { useAuth } from '../auth/AuthContext'
import { db } from '../firebase'
import Card from './Card'
import type { Card as WhotCard, Suit } from './whotDeck'
import { adminRequest } from './admin/adminApi'
import './whot.css'
import './replay.css'

interface ReplayPlayer {
  uid: string
  name: string
  seatIndex?: number
}

interface ReplayMatch {
  id: string
  players: ReplayPlayer[]
  participantUids?: string[]
  winnerUid?: string | null
  roomId?: string
  durationSec?: number
  totalMoves?: number
  status?: string
  resultType?: string
  startedAt?: unknown
  createdAt?: unknown
}

interface ReplayCard {
  id?: string
  shape?: string
  number?: number
}

interface ReplayTurn {
  turnNumber: number
  actorUid?: string | null
  actorName?: string | null
  actionType: string
  card?: ReplayCard | null
  requestedShape?: string | null
  penaltyAmount?: number | null
  turnIndexAfter?: number
  marketCountAfter?: number
  discardTopAfter?: ReplayCard | null
  activeShapeAfter?: string | null
  handsCountAfter?: Record<string, number>
  timestamp?: string
}

const suits = new Set<Suit>(['circles', 'triangles', 'crosses', 'squares', 'stars', 'whot'])
const actionNames: Record<number, string> = {
  1: 'HOLD ON', 2: 'PICK TWO', 5: 'PICK THREE', 8: 'SUSPENSION',
  14: 'GENERAL MARKET', 20: 'WHOT',
}

function toCard(record?: ReplayCard | null): WhotCard | null {
  if (!record || !Number.isFinite(Number(record.number))) return null
  const suit = String(record.shape || '').toLowerCase() as Suit
  if (!suits.has(suit)) return null
  const value = Number(record.number)
  return {
    id: record.id || `${suit}-${value}`,
    suit,
    value,
    label: actionNames[value] || String(value),
    isAction: Object.prototype.hasOwnProperty.call(actionNames, value),
    isWild: value === 20 || suit === 'whot',
  }
}

function asDate(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return value.toDate().toLocaleString()
  }
  if (typeof value === 'string') return new Date(value).toLocaleString()
  return 'Match archive'
}

function actionDescription(turn: ReplayTurn, match: ReplayMatch): string {
  const actor = match.players.find((player) => player.uid === turn.actorUid)?.name || turn.actorName || 'Match setup'
  switch (turn.actionType) {
    case 'game_start': return 'The match was dealt and the opening turn was set.'
    case 'play': return `${actor} played ${turn.card?.number ?? 'a card'}.`
    case 'whot': return turn.card
      ? `${actor} played Whot and called ${turn.requestedShape || 'a shape'}.`
      : `${actor} called ${turn.requestedShape || 'a shape'}.`
    case 'draw': return `${actor} drew from the market.`
    case 'penalty_draw': return `${actor} drew ${turn.penaltyAmount || 'penalty'} cards.`
    case 'pass': return `${actor} passed the turn.`
    case 'disconnect': return `${actor} disconnected.`
    case 'game_end': return match.winnerUid
      ? `${match.players.find((player) => player.uid === match.winnerUid)?.name || 'A player'} won the match.`
      : 'The match ended without a winner.'
    default: return `${actor}: ${turn.actionType.replaceAll('_', ' ')}.`
  }
}

export default function ReplayPage() {
  const { matchId = '' } = useParams()
  const { currentUser, isAdmin } = useAuth()
  const [match, setMatch] = useState<ReplayMatch | null>(null)
  const [turns, setTurns] = useState<ReplayTurn[]>([])
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        if (isAdmin) {
          const response = await adminRequest<{ match: ReplayMatch; turns: ReplayTurn[] }>(
            `/api/admin/matches/${encodeURIComponent(matchId)}/replay`,
          )
          if (!cancelled) {
            setMatch(response.match)
            setTurns(response.turns)
          }
          return
        }
        if (!currentUser) throw new Error('Sign in to view this replay.')
        const matchRef = doc(db, 'matches', matchId)
        const matchSnapshot = await getDoc(matchRef)
        if (!matchSnapshot.exists()) throw new Error('This match replay is no longer available.')
        const matchData = { id: matchSnapshot.id, ...matchSnapshot.data() } as ReplayMatch
        if (!matchData.participantUids?.includes(currentUser.uid)) {
          throw new Error('Only players in this match can view its replay.')
        }
        const turnsSnapshot = await getDocs(query(
          collection(matchRef, 'turns'),
          orderBy('turnNumber', 'asc'),
          limit(1000),
        ))
        if (!cancelled) {
          setMatch(matchData)
          setTurns(turnsSnapshot.docs.map((turn) => turn.data() as ReplayTurn))
        }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Could not load this replay.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [currentUser, isAdmin, matchId])

  const step = useCallback((delta: number) => {
    setIndex((current) => Math.min(Math.max(0, current + delta), Math.max(0, turns.length - 1)))
  }, [turns.length])

  useEffect(() => {
    if (!playing || turns.length < 2) return
    if (index >= turns.length - 1) {
      const stop = window.setTimeout(() => setPlaying(false), 0)
      return () => window.clearTimeout(stop)
    }
    const timer = window.setTimeout(() => setIndex((current) => current + 1), 1000 / speed)
    return () => window.clearTimeout(timer)
  }, [index, playing, speed, turns.length])

  const currentTurn = turns[index]
  const currentCard = useMemo(
    () => toCard(currentTurn?.card || currentTurn?.discardTopAfter),
    [currentTurn],
  )
  const countPairs = Object.entries(currentTurn?.handsCountAfter || {})
  const winnerName = match?.players.find((player) => player.uid === match.winnerUid)?.name

  if (loading) return <main className="whot-replay-page"><section className="whot-replay-panel" role="status">Loading match replay…</section></main>
  if (error || !match) {
    return (
      <main className="whot-replay-page">
        <section className="whot-replay-panel">
          <p className="whot-replay-error" role="alert">{error || 'Replay unavailable.'}</p>
          <Link to="/whot/profile">Back to profile</Link>
        </section>
      </main>
    )
  }

  return (
    <main className="whot-replay-page">
      <section className="whot-replay-panel">
        <header className="whot-replay-header">
          <Link to="/whot/profile">Back to profile</Link>
          <p className="whot-replay-kicker">MATCH ARCHIVE · {match.roomId || match.id.slice(0, 8)}</p>
          <h1>Match replay</h1>
          <p>{asDate(match.startedAt || match.createdAt)} · {match.durationSec ? `${Math.floor(match.durationSec / 60)}m ${match.durationSec % 60}s` : 'Duration unavailable'}</p>
        </header>

        <div className="whot-replay-scoreboard">
          {match.players.map((player) => (
            <article key={player.uid} className={player.uid === match.winnerUid ? 'is-winner' : ''}>
              <span>SEAT {(player.seatIndex ?? match.players.indexOf(player)) + 1}</span>
              <strong>{player.name}</strong>
              <small>{player.uid === match.winnerUid ? 'WINNER' : 'PLAYER'}</small>
            </article>
          ))}
        </div>

        <section className="whot-replay-table" aria-live="polite">
          <div className="whot-replay-table-meta">
            <span>TURN {String(currentTurn?.turnNumber ?? 0).padStart(2, '0')}</span>
            <span>{currentTurn?.activeShapeAfter ? `ACTIVE SHAPE · ${currentTurn.activeShapeAfter.toUpperCase()}` : 'STANDARD PLAY'}</span>
          </div>
          <div className="whot-replay-card-slot">
            {currentCard ? <Card card={currentCard} isPlayable={false} className="whot-replay-card" /> : <div className="whot-replay-card-placeholder">No public card on this action</div>}
          </div>
          <p className="whot-replay-action">{currentTurn ? actionDescription(currentTurn, match) : 'No recorded turns are available.'}</p>
          <div className="whot-replay-public-state">
            <span>Market {currentTurn?.marketCountAfter ?? '—'}</span>
            {countPairs.map(([uid, count]) => (
              <span key={uid}>{match.players.find((player) => player.uid === uid)?.name || 'Player'} · {count} cards</span>
            ))}
            {winnerName && <strong>Winner · {winnerName}</strong>}
          </div>
        </section>

        <div className="whot-replay-controls">
          <button type="button" onClick={() => { setPlaying(false); setIndex(0) }} aria-label="Restart replay">Start</button>
          <button type="button" onClick={() => step(-1)} disabled={index === 0} aria-label="Previous turn">Previous</button>
          <button type="button" className="is-primary" onClick={() => setPlaying((value) => !value)} disabled={turns.length < 2}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" onClick={() => step(1)} disabled={index >= turns.length - 1} aria-label="Next turn">Next</button>
          <label>Speed
            <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
              <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option>
            </select>
          </label>
        </div>
        <input
          className="whot-replay-timeline"
          aria-label="Replay turn"
          type="range"
          min={0}
          max={Math.max(0, turns.length - 1)}
          value={index}
          onChange={(event) => { setPlaying(false); setIndex(Number(event.target.value)) }}
        />
        <div className="whot-replay-timeline-label"><span>Turn {index + 1} / {turns.length}</span><span>{match.totalMoves ?? Math.max(0, turns.length - 1)} actions recorded</span></div>
      </section>
    </main>
  )
}
