import EvalBar from '../multiplayer/EvalBar'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore'
import { useAuth } from '../../auth/AuthContext'
import { db } from '../../firebase'
import Card from '../Card'
import type { Card as WhotCard, Suit } from '../whotDeck'
import { adminRequest } from '../admin/adminApi'
import {
  gameSocket,
  type MatchAnalysisPayload,
  type MatchPlayerAnalysis,
  type MatchTurningPoint,
  type ReplayTurnPayload,
} from '../multiplayer/GameSocket'
import { analyzeMatch, type AnalysisCard, type AnalyzableTurn, type MoveGrade, type PlayerAnalysis } from '../analysis/GameAnalysisEngine'
import LiquidReveal from '../naija-felt/LiquidReveal'
import { NaijaTopbar, NaijaFooter } from '../naija-felt/NaijaChrome'
import '../whot.css'
import './replay.css'

interface ReplayPlayer {
  uid: string
  name: string
  seatIndex?: number
}

interface ReplayMatch {
  turns?: ReplayTurn[]
  id: string
  players: ReplayPlayer[]
  participantUids?: string[]
  winnerUid?: string | null
  roomId?: string
  durationSec?: number
  totalMoves?: number
  status?: string
  resultType?: string
  matchAnalysis?: MatchAnalysisPayload | null
  analysisReports?: Array<PlayerAnalysis | MatchPlayerAnalysis>
  startedAt?: unknown
  createdAt?: unknown
}

interface ReplayCard {
  id?: string
  shape?: string
  number?: number | string
  suit?: string
  value?: number | string
}

type ReplayTurn = ReplayTurnPayload

const suits = new Set<Suit>(['circles', 'triangles', 'crosses', 'squares', 'stars', 'whot'])
const actionNames: Record<number, string> = {
  1: 'HOLD ON',
  2: 'PICK TWO',
  5: 'PICK THREE',
  8: 'SUSPENSION',
  14: 'GENERAL MARKET',
  20: 'WHOT',
}

const accuracyHistoryCache = new Map<string, number[]>()

function toCard(record?: ReplayCard | null): WhotCard | null {
  if (!record) return null
  const num = record.value ?? record.number
  if (!Number.isFinite(Number(num))) return null
  const suitRaw = String(record.suit || record.shape || '').toLowerCase() as Suit
  if (!suits.has(suitRaw)) return null
  const value = Number(num)
  return {
    id: record.id || `${suitRaw}-${value}`,
    suit: suitRaw,
    value,
    label: actionNames[value] || String(value),
    isAction: Object.prototype.hasOwnProperty.call(actionNames, value),
    isWild: value === 20 || suitRaw === 'whot',
  }
}

function formatCardText(record?: ReplayCard | null): string {
  if (!record) return 'a card'
  const val = Number(record.value ?? record.number)
  const suit = String(record.suit ?? record.shape ?? '').toLowerCase()
  const label = actionNames[val] || String(val)
  return suit && suit !== 'whot' ? `${suit} ${label}` : label
}

function asDate(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return value.toDate().toLocaleString()
  }
  if (typeof value === 'string' || typeof value === 'number') return new Date(value).toLocaleString()
  return 'Match archive'
}

function getTurnIdx(turn: ReplayTurn, fallback = 0): number {
  return typeof turn.turnIndex === 'number'
    ? turn.turnIndex
    : (typeof turn.turnNumber === 'number' ? turn.turnNumber : fallback)
}

function getTurnCard(turn?: ReplayTurn): ReplayCard | null {
  return (turn?.cardPlayed || turn?.card || null) as ReplayCard | null
}

function getTurnTopCard(turn?: ReplayTurn): ReplayCard | null {
  return (turn?.tableState?.topCard || turn?.discardTopAfter || null) as ReplayCard | null
}

function getTurnSuit(turn?: ReplayTurn): string | null {
  return (turn?.declaredSuit ?? turn?.requestedShape ?? turn?.tableState?.currentSuit ?? turn?.activeShapeAfter ?? null) as string | null
}

function getHandCounts(turn?: ReplayTurn): Record<string, number> {
  if (!turn) return {}
  if (Array.isArray(turn.playersSnapshot) && turn.playersSnapshot.length > 0) {
    return Object.fromEntries(turn.playersSnapshot.map((p) => [p.uid, p.cardCount]))
  }
  return (turn.handsCountAfter as Record<string, number> | undefined)
    ?? (turn.handsCountBefore as Record<string, number> | undefined)
    ?? {}
}

function actionDescription(turn: ReplayTurn, match: ReplayMatch): string {
  const actor = match.players.find((player) => player.uid === turn.actorUid)?.name || turn.actorName || 'Match setup'
  const card = getTurnCard(turn)
  const suit = turn.declaredSuit || turn.requestedShape
  const drawnCount = turn.cardsDrawnCount ?? (turn.penaltyAmount || 1)
  switch (turn.actionType) {
    case 'initial_deal':
    case 'game_start':
      return 'Opening hands dealt and starting discard set.'
    case 'play_card':
    case 'play':
      return `${actor} played ${formatCardText(card)}.`
    case 'call_whot':
    case 'whot':
      return card
        ? `${actor} played Whot 20 and called ${suit || 'a suit'}.`
        : `${actor} called ${suit || 'a suit'}.`
    case 'draw_card':
    case 'draw':
      return drawnCount > 1
        ? `${actor} drew ${drawnCount} cards.`
        : `${actor} drew from the market.`
    case 'penalty_draw':
      return `${actor} drew ${turn.penaltyAmount || drawnCount} penalty cards.`
    case 'pass_turn':
    case 'pass':
      return `${actor} passed the turn.`
    case 'call_last_card':
      return `${actor} toggled Last Card.`
    case 'disconnect_forfeit':
    case 'disconnect':
      return `${actor} forfeited via disconnect.`
    case 'timeout':
      return `${actor} timed out.`
    case 'admin_action':
      return `${actor}: administrative table action.`
    case 'game_end':
      return match.winnerUid
        ? `${match.players.find((player) => player.uid === match.winnerUid)?.name || 'A player'} won the match.`
        : 'The match ended.'
    default:
      return `${actor}: ${turn.actionType.replaceAll('_', ' ')}.`
  }
}

function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

const gradeLabels: Record<MoveGrade, string> = {
  great: 'Great Move',
  best: 'Best Move',
  good: 'Good Move',
  forced: 'Forced',
  inaccuracy: 'Inaccuracy',
  blunder: 'Blunder',
}

function analysisCard(card?: ReplayCard | null): AnalysisCard | null {
  return card ? { id: card.id, shape: card.shape ?? card.suit, number: card.number ?? card.value } : null
}

function sameReplayCard(left: ReplayCard, right: ReplayCard): boolean {
  if (left.id && right.id) return left.id === right.id
  return String(left.value ?? left.number) === String(right.value ?? right.number)
    && String(left.suit ?? left.shape).toLowerCase() === String(right.suit ?? right.shape).toLowerCase()
}

function reconstructReplayHands(players: ReplayPlayer[], turns: ReplayTurn[], currentTurnIndex: number): Record<string, ReplayCard[]> {
  const turn = turns[currentTurnIndex]
  if (turn && Array.isArray(turn.playersSnapshot) && turn.playersSnapshot.length > 0) {
    return Object.fromEntries(turn.playersSnapshot.map((p) => [p.uid, (p.hand || []) as ReplayCard[]]))
  }

  const hands = Object.fromEntries(players.map((player) => [player.uid, [] as ReplayCard[]])) as Record<string, ReplayCard[]>
  for (let index = 0; index <= currentTurnIndex && index < turns.length; index += 1) {
    const t = turns[index]
    if (!t) continue
    const actorUid = t.actorUid || ''
    const actorHandBefore = safeArray<ReplayCard>(t.actorHandBefore)
    if (actorUid && actorHandBefore.length) hands[actorUid] = [...actorHandBefore]
    const played = getTurnCard(t)
    if (actorUid && played && ['play', 'whot', 'play_card', 'call_whot'].includes(t.actionType)) {
      const hand = hands[actorUid] || []
      const cardIndex = hand.findIndex((card) => sameReplayCard(card, played))
      if (cardIndex >= 0) hand.splice(cardIndex, 1)
    }
    const countsAfter = getHandCounts(t)
    for (const player of players) {
      const targetCount = countsAfter[player.uid]
      if (typeof targetCount !== 'number' || targetCount < 0) continue
      const hand = hands[player.uid] || (hands[player.uid] = [])
      if (hand.length > targetCount) hands[player.uid] = hand.slice(0, targetCount)
      while (hands[player.uid].length < targetCount) {
        hands[player.uid].push({ id: `unrecorded-${index}-${player.uid}-${hands[player.uid].length}`, shape: 'unrecorded', number: '?' })
      }
    }
  }
  return hands
}

/* --- ADMIN GOD-MODE: OMNISCIENT HAND REVEAL & DIAGNOSTIC SUITE --- */
interface AdminGodModePanelProps {
  match: ReplayMatch | null
  turns?: ReplayTurn[]
  currentTurnIndex: number
  evaluatedTurns: Array<{ turn: ReplayTurn; grade?: MoveGrade; reason?: string }>
  reports: Array<PlayerAnalysis | MatchPlayerAnalysis>
}

function AdminGodModePanel({
  match,
  turns = [],
  currentTurnIndex,
  evaluatedTurns,
  reports,
}: AdminGodModePanelProps) {
  const [downloadMsg, setDownloadMsg] = useState('')
  const playerHands = useMemo(
    () => reconstructReplayHands(match?.players || [], turns, currentTurnIndex),
    [match?.players, turns, currentTurnIndex],
  )

  if (!match) return null

  const currentTurn = turns[currentTurnIndex]
  const activeActorUid = currentTurn?.actorUid

  const exportJSON = () => {
    const payload = {
      matchId: match.id,
      roomId: match.roomId,
      exportedAt: new Date().toISOString(),
      winner: match.winnerUid,
      players: match.players,
      reports,
      turns: evaluatedTurns,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `admin-analysis-${match.id}.json`
    a.click()
    URL.revokeObjectURL(url)
    setDownloadMsg('Match analysis JSON exported.')
  }

  return (
    <section className="whot-replay-analysis" style={{ marginTop: '22px', border: '1px solid rgba(212, 175, 55, 0.35)', background: '#151b19', boxShadow: '8px 8px 18px #0b0e0d, -8px -8px 18px #1f2624' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '13px', borderBottom: '1px solid rgba(148, 163, 184, 0.12)', background: '#171d1c' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E8C872" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.92, filter: 'drop-shadow(0 0 6px rgba(212, 175, 55, 0.35))' }}>
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" fill="rgba(232, 200, 114, 0.12)" />
          </svg>
          <div>
            <span style={{ color: '#E8C872', font: '700 9px/1.2 "DM Mono", monospace', letterSpacing: '.12em', textTransform: 'uppercase', display: 'block' }}>
              ADMIN GOD-MODE · OMNISCIENT VIEW
            </span>
            <h2 style={{ margin: '2px 0 0', color: '#e7eee9', fontSize: '14px', fontWeight: 800 }}>
              All-Seat Hand Reveal (Turn {currentTurnIndex})
            </h2>
          </div>
        </div>

        <button
          type="button"
          className="admin-control-button"
          onClick={exportJSON}
          style={{ border: '1px solid rgba(212, 175, 55, 0.45)', color: '#E8C872', background: 'rgba(212, 175, 55, 0.08)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', font: '700 11px "DM Mono", monospace' }}
        >
          Export Analysis JSON
        </button>
      </header>

      <div style={{ padding: '12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginBottom: '12px' }}>
          {match.players.map((p, idx) => {
            const hand = playerHands[p.uid] || []
            const isActor = p.uid === activeActorUid
            const isWinner = p.uid === match.winnerUid

            return (
              <div
                key={p.uid}
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  background: '#171d1c',
                  border: isWinner
                    ? '1px solid rgba(212, 175, 55, 0.6)'
                    : isActor
                      ? '1px solid rgba(117, 209, 173, 0.5)'
                      : '1px solid rgba(148, 163, 184, 0.12)',
                  boxShadow: isWinner
                    ? 'inset 3px 0 #d4af37, 5px 5px 12px rgba(11,14,13,0.45)'
                    : isActor
                      ? 'inset 2px 0 #75d1ad, 4px 4px 10px rgba(11,14,13,0.35)'
                      : '4px 4px 10px rgba(11,14,13,0.25)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px' }}>
                  <span style={{ fontWeight: 700, color: isWinner ? '#E8C872' : '#e3ebe6', fontSize: '12px' }}>
                    SEAT {idx + 1} · <strong style={{ color: isWinner ? '#E8C872' : '#f4f4ed', fontWeight: 800 }}>{p.name}</strong> {isWinner ? '(WINNER)' : ''}
                  </span>
                  <span style={{ font: '600 10px "DM Mono", monospace', color: isWinner ? '#E8C872' : '#819087', whiteSpace: 'nowrap' }}>
                    {hand.length} CARDS
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', minHeight: '52px', alignItems: 'center' }}>
                  {hand.length > 0 ? (
                    hand.map((c, i) => {
                      const whotCard = toCard(c)
                      return whotCard ? (
                        <Card key={`${whotCard.id || i}-${i}`} card={whotCard} />
                      ) : (
                        <span key={i} style={{ padding: '3px 7px', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '4px', font: '600 10px "DM Mono", monospace', color: '#e8c872', background: 'rgba(0,0,0,0.3)' }}>
                          {c.suit || c.shape || 'Card'} {c.value ?? c.number ?? ''}
                        </span>
                      )
                    })
                  ) : (
                    <span style={{ color: '#819087', font: '11px "DM Mono", monospace' }}>
                      {isWinner && currentTurnIndex >= turns.length - 1 ? '0 Cards · Hand cleared!' : 'No cards at this turn'}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        {downloadMsg && <p style={{ margin: '6px 0 0', color: '#75d1ad', font: '600 11px "DM Mono", monospace' }}>{downloadMsg}</p>}
      </div>
    </section>
  )
}

export default function MatchReplayPage() {
  const { matchId = '' } = useParams()
  const { currentUser, isAdmin: authIsAdmin } = useAuth()
  const adminEmails = [(import.meta.env.VITE_ADMIN_EMAIL || '').toLowerCase(), 'vironrazia01@gmail.com', 'oluwatonilobailesanmi0001@gmail.com']
  const isAdmin = authIsAdmin || Boolean(currentUser?.email && adminEmails.includes(currentUser.email.toLowerCase()))
  const [match, setMatch] = useState<ReplayMatch | null>(null)
  const [turns, setTurns] = useState<ReplayTurn[]>([])
  const [index, setIndex] = useState(() => {
    const requestedTurn = Number(new URLSearchParams(window.location.search).get('turn'))
    return Number.isInteger(requestedTurn) && requestedTurn >= 0 ? requestedTurn : 0
  })
  const [shareMessage, setShareMessage] = useState('')
  const [accuracyHistory, setAccuracyHistory] = useState<number[]>([])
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
            const loadedTurns = safeArray<ReplayTurn>(response.turns?.length ? response.turns : response.match?.turns)
            setTurns(loadedTurns)
            setIndex((curr) => Math.min(curr, Math.max(0, loadedTurns.length - 1)))
          }
          return
        }
        if (!currentUser) throw new Error('Sign in to view this replay.')
        const response = await gameSocket.fetchMatchReplay(matchId)
        if (!cancelled) {
          setMatch(response.match as ReplayMatch)
          const loadedTurns = safeArray<ReplayTurn>(response.turns?.length ? response.turns : (response.match as ReplayMatch)?.turns)
          setTurns(loadedTurns)
          setIndex((curr) => Math.min(curr, Math.max(0, loadedTurns.length - 1)))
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
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(event.target.tagName)) return
      if (event.key === 'ArrowLeft') { event.preventDefault(); setPlaying(false); step(-1) }
      if (event.key === 'ArrowRight') { event.preventDefault(); setPlaying(false); step(1) }
      if (event.code === 'Space') { event.preventDefault(); setPlaying((current) => !current) }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [step])

  useEffect(() => {
    const url = new URL(window.location.href)
    url.searchParams.set('turn', String(index))
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [index])

  useEffect(() => {
    if (isAdmin || !currentUser || accuracyHistoryCache.has(currentUser.uid)) return
    let active = true
    void getDocs(query(
      collection(db, 'matches'),
      where('participantUids', 'array-contains', currentUser.uid),
      orderBy('playedAt', 'desc'),
      limit(10),
    )).then((snapshot) => {
      const values = snapshot.docs.map((entry) => {
        const data = entry.data()
        const serverPlayer = data?.matchAnalysis?.players?.[currentUser.uid]
        if (typeof serverPlayer?.accuracy === 'number') return serverPlayer.accuracy
        const report = safeArray<PlayerAnalysis>(data.analysisReports).find((item) => item.uid === currentUser.uid)
        return typeof report?.accuracy === 'number' ? report.accuracy : null
      }).filter((value): value is number => value !== null).reverse()
      accuracyHistoryCache.set(currentUser.uid, values)
      if (active) setAccuracyHistory(values)
    }).catch(() => { if (active) setAccuracyHistory([]) })
    return () => { active = false }
  }, [currentUser, isAdmin])

  const displayedAccuracyHistory = (currentUser && accuracyHistoryCache.get(currentUser.uid)) || accuracyHistory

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
  const turnProbabilities = useMemo(() => {
    if (currentTurn?.winProbabilities && Object.keys(currentTurn.winProbabilities).length > 0) {
      return currentTurn.winProbabilities
    }
    if (!match?.players || match.players.length === 0) return {}
    const counts = getHandCounts(currentTurn)
    const probs: Record<string, number> = {}
    match.players.forEach((p) => {
      const count = counts[p.uid] ?? 5
      probs[p.uid] = Math.max(1, (15 - count) * 8)
    })
    const sum = Object.values(probs).reduce((a, b) => a + b, 0)
    const finalProbs: Record<string, number> = {}
    Object.keys(probs).forEach((uid) => {
      finalProbs[uid] = Math.round((probs[uid] / Math.max(1, sum)) * 100)
    })
    return finalProbs
  }, [match, currentTurn])

  const hasServerEvaluation = useMemo(
    () => turns.some((t) => Boolean(t.evaluation)),
    [turns],
  )

  const legacyAnalyzed = useMemo(() => {
    if (hasServerEvaluation) return null
    return analyzeMatch(
      turns.map((turn, idx) => ({
        turnNumber: getTurnIdx(turn, idx),
        actorUid: turn.actorUid,
        actorName: turn.actorName,
        actionType: turn.actionType,
        card: analysisCard(getTurnCard(turn)),
        requestedShape: getTurnSuit(turn),
        penaltyAmount: turn.penaltyAmount,
        grade: turn.grade as MoveGrade | undefined,
        insight: turn.insight,
        actorHandBefore: safeArray<ReplayCard>(turn.actorHandBefore).map((card) => analysisCard(card)!).filter(Boolean),
        discardPileBefore: safeArray<ReplayCard>(turn.discardPileBefore).map((card) => analysisCard(card)!).filter(Boolean),
      } as AnalyzableTurn)),
      safeArray<ReplayPlayer>(match?.players).map((player) => ({ uid: player.uid, name: player.name })),
    )
  }, [hasServerEvaluation, turns, match])

  const evaluatedTurns = useMemo(() => {
    return turns.map((turn, idx) => {
      if (turn.evaluation) {
        return {
          turn,
          grade: turn.evaluation.grade as MoveGrade,
          reason: turn.evaluation.reason,
        }
      }
      const legacy = legacyAnalyzed?.turns[idx]
      return {
        turn,
        grade: (turn.grade ?? legacy?.grade) as MoveGrade | undefined,
        reason: turn.insight ?? legacy?.insight,
      }
    })
  }, [turns, legacyAnalyzed])

  const reports = useMemo(() => {
    if (match?.matchAnalysis?.players) {
      return Object.values(match.matchAnalysis.players)
    }
    if (safeArray<PlayerAnalysis | MatchPlayerAnalysis>(match?.analysisReports).length) {
      return safeArray<PlayerAnalysis | MatchPlayerAnalysis>(match?.analysisReports)
    }
    return legacyAnalyzed?.players ?? []
  }, [match, legacyAnalyzed])

  const turningPoints = useMemo<MatchTurningPoint[]>(() => {
    if (match?.matchAnalysis?.turningPoints?.length) {
      return match.matchAnalysis.turningPoints
    }
    return turns
      .filter((t, idx) => idx > 0 && typeof t.winProbDelta === 'number' && Math.abs(t.winProbDelta) >= 3)
      .sort((a, b) => Math.abs(b.winProbDelta || 0) - Math.abs(a.winProbDelta || 0))
      .slice(0, 3)
      .map((t, idx) => ({
        turnIndex: getTurnIdx(t, idx),
        actorUid: t.actorUid ?? null,
        actorName: t.actorName || 'Player',
        actionType: t.actionType,
        winProbBefore: t.winProbBefore ?? null,
        winProbAfter: t.winProbAfter ?? null,
        winProbDelta: t.winProbDelta ?? null,
        grade: t.evaluation?.grade ?? null,
        reason: t.evaluation?.reason || '',
      }))
  }, [match, turns])

  const visibleReports = isAdmin ? reports : reports.filter((report) => report.uid === currentUser?.uid)
  const viewerReport = visibleReports[0]
  const viewerMistakes = evaluatedTurns
    .map((entry, turnArrayIdx) => ({ ...entry, turnArrayIdx }))
    .filter(({ turn, grade }) => turn.actorUid === currentUser?.uid && (grade === 'blunder' || grade === 'inaccuracy'))
    .slice(0, 3)

  const currentEvalEntry = evaluatedTurns[index]
  const currentCard = useMemo(
    () => toCard(getTurnCard(currentTurn) || getTurnTopCard(currentTurn)),
    [currentTurn],
  )
  const countsMap = getHandCounts(currentTurn)
  const countPairs = Object.entries(countsMap)
  const visiblePlayers = safeArray<ReplayPlayer>(match?.players)
  const rawMarketCount = currentTurn?.tableState?.marketCount ?? currentTurn?.marketCountAfter
  const marketCount = typeof rawMarketCount === 'number' ? rawMarketCount : undefined
  const activeSuit = getTurnSuit(currentTurn)
  const pendingPenaltyCount = currentTurn?.tableState?.pendingPenaltyCount ?? 0
  const winnerName = match?.players.find((player) => player.uid === match.winnerUid)?.name

  const localPlayerHandAtTurn = useMemo(() => {
    if (!currentUser || !currentTurn) return []
    const snap = currentTurn.playersSnapshot?.find((p) => p.uid === currentUser.uid)
    if (snap && Array.isArray(snap.hand)) return snap.hand as ReplayCard[]
    if (currentTurn.actorUid === currentUser.uid && Array.isArray(currentTurn.actorHandBefore)) {
      return currentTurn.actorHandBefore as ReplayCard[]
    }
    return []
  }, [currentTurn, currentUser])

  if (loading) {
    return (
      <div className="whot-replay-page nf-shell">
        <NaijaTopbar />
        <main className="nf-wrap nf-replay-wrap">
          <section className="whot-replay-panel" role="status">Loading match replay…</section>
        </main>
        <NaijaFooter />
      </div>
    )
  }
  if (error || !match) {
    return (
      <div className="whot-replay-page nf-shell">
        <NaijaTopbar />
        <main className="nf-wrap nf-replay-wrap">
          <section className="whot-replay-panel">
            <p className="whot-replay-error" role="alert">{error || 'Replay unavailable.'}</p>
            <Link className="nf-pill nf-pill-ghost nf-pill-sm" to="/whot/profile">← Back to profile</Link>
          </section>
        </main>
        <NaijaFooter />
      </div>
    )
  }

  return (
    <div className="whot-replay-page nf-shell">
      <LiquidReveal />
      <NaijaTopbar />
      <main className="nf-wrap nf-replay-wrap">
        <section className="whot-replay-panel">
        <div className="whot-replay-sticky-bar">
          <div><strong>{match.roomId || match.id.slice(0, 8)}</strong><span>Turn {index} of {Math.max(0, turns.length - 1)}</span></div>
          <input
            className="whot-replay-sticky-scrubber"
            aria-label="Jump to replay turn"
            type="range"
            min={0}
            max={Math.max(0, turns.length - 1)}
            value={index}
            title={`Turn ${index}: ${currentTurn ? actionDescription(currentTurn, match) : 'Match setup'}`}
            onChange={(event) => { setPlaying(false); setIndex(Number(event.target.value)) }}
          />
        </div>
        <header className="whot-replay-header">
          <Link to="/whot/profile">Back to profile</Link>
          <p className="whot-replay-kicker">MATCH ARCHIVE · {match.roomId || match.id.slice(0, 8)}</p>
          <h1>Match replay</h1>
          <p>{asDate(match.startedAt || match.createdAt)} · {match.durationSec ? `${Math.floor(match.durationSec / 60)}m ${match.durationSec % 60}s` : 'Duration unavailable'}</p>
        </header>

        <div className="whot-replay-scoreboard">
          {visiblePlayers.map((player) => (
            <article key={player.uid} className={player.uid === match.winnerUid ? 'is-winner' : ''}>
              <span>SEAT {(player.seatIndex ?? match.players.indexOf(player)) + 1}</span>
              <strong>{player.name}</strong>
              <small>{player.uid === match.winnerUid ? 'WINNER' : 'PLAYER'}</small>
            </article>
          ))}
        </div>

        <section className={`whot-replay-table ${playing ? 'is-autoplaying' : ''}`} aria-live="polite">
          <div className="whot-replay-table-meta">
            <span>TURN {String(getTurnIdx(currentTurn || ({ actionType: 'initial_deal' } as ReplayTurn), index)).padStart(2, '0')}</span>
            <span>{activeSuit ? `ACTIVE SUIT · ${String(activeSuit).toUpperCase()}` : 'STANDARD PLAY'}</span>
            <span>{pendingPenaltyCount > 0 ? `PENALTY · +${pendingPenaltyCount}` : `MARKET · ${marketCount ?? '—'}`}</span>
          </div>
          <div className="whot-replay-card-slot">
            <div className="whot-replay-market-count"><span>MARKET</span><strong>{marketCount ?? '—'}</strong></div>
            {currentCard ? <Card card={currentCard} isPlayable={false} className="whot-replay-card is-last-played" /> : <div className="whot-replay-card-placeholder">Opening deal snapshot</div>}
            <div className="whot-replay-seat-counts">
              {visiblePlayers.map((player) => (
                <div key={player.uid} className={player.uid === currentTurn?.actorUid ? 'is-active' : ''}>
                  <span>{player.name}</span>
                  <strong>{countsMap[player.uid] ?? '—'}</strong>
                </div>
              ))}
            </div>
          </div>
          <p className="whot-replay-action">{currentTurn ? actionDescription(currentTurn, match) : 'No recorded turns are available.'}</p>

          {(currentEvalEntry?.grade || currentTurn?.evaluation) && (isAdmin || currentTurn?.actorUid === currentUser?.uid || currentTurn?.evaluation) && (
            <div className="whot-replay-eval-card">
              <div className="whot-replay-eval-head">
                {currentEvalEntry?.grade && (
                  <span className={`whot-replay-grade is-${currentEvalEntry.grade}`}>
                    {gradeLabels[currentEvalEntry.grade]}
                  </span>
                )}
                {typeof currentTurn?.winProbDelta === 'number' && (
                  <span className={`whot-replay-eval-delta ${currentTurn.winProbDelta >= 0 ? 'is-up' : 'is-down'}`}>
                    {currentTurn.winProbBefore ?? '—'}% → {currentTurn.winProbAfter ?? '—'}% ({currentTurn.winProbDelta >= 0 ? `+${currentTurn.winProbDelta}` : currentTurn.winProbDelta}%)
                  </span>
                )}
              </div>
              {currentEvalEntry?.reason && <p className="whot-replay-eval-reason">{currentEvalEntry.reason}</p>}
              {(currentTurn?.evaluation?.bestAlternativeCard || currentTurn?.evaluation?.bestAlternativeSuit) && (
                <p className="whot-replay-eval-alt">
                  Best alternative: {currentTurn.evaluation.bestAlternativeCard
                    ? formatCardText(currentTurn.evaluation.bestAlternativeCard as ReplayCard)
                    : 'Whot call'}
                  {currentTurn.evaluation.bestAlternativeSuit ? ` → ${currentTurn.evaluation.bestAlternativeSuit.toUpperCase()}` : ''}
                </p>
              )}
            </div>
          )}

          {!isAdmin && localPlayerHandAtTurn.length > 0 && (
            <div className="whot-replay-local-hand">
              <span>YOUR HAND AT TURN {index} ({localPlayerHandAtTurn.length})</span>
              <div className="whot-replay-hand-cards">
                {localPlayerHandAtTurn.map((c, idx) => {
                  const whotCard = toCard(c)
                  return whotCard ? <Card key={`${whotCard.id}-${idx}`} card={whotCard} /> : null
                })}
              </div>
            </div>
          )}

          <div className="whot-replay-public-state">
            {countPairs.map(([uid, count]) => <span key={uid}>{visiblePlayers.find((player) => player.uid === uid)?.name || 'Player'} · {count} cards</span>)}
            {winnerName && <strong>Winner · {winnerName}</strong>}
          </div>
        </section>

        <EvalBar probabilities={turnProbabilities} players={match?.players || []} turnNumber={index} />

        {turningPoints.length > 0 && (
          <div className="whot-replay-turning-points">
            <span>TURNING POINTS:</span>
            {turningPoints.map((tp) => {
              const targetIdx = turns.findIndex((t, i) => getTurnIdx(t, i) === tp.turnIndex)
              const jumpIdx = targetIdx >= 0 ? targetIdx : Math.min(tp.turnIndex, Math.max(0, turns.length - 1))
              const delta = tp.winProbDelta ?? 0
              return (
                <button
                  key={tp.turnIndex}
                  type="button"
                  className={`whot-replay-tp-btn ${index === jumpIdx ? 'is-active' : ''}`}
                  onClick={() => { setPlaying(false); setIndex(jumpIdx) }}
                >
                  T{tp.turnIndex} · {tp.actorName} ({delta >= 0 ? `+${delta}` : delta}%)
                </button>
              )
            })}
          </div>
        )}

        <div className="whot-replay-controls">
          <button type="button" onClick={() => { setPlaying(false); setIndex(0) }} aria-label="First turn">First</button>
          <button type="button" onClick={() => step(-1)} disabled={index === 0} aria-label="Previous turn">Previous</button>
          <button type="button" className={`is-primary whot-replay-play-button ${playing ? 'is-playing' : ''}`} onClick={() => setPlaying((value) => !value)} disabled={turns.length < 2}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" onClick={() => step(1)} disabled={index >= turns.length - 1} aria-label="Next turn">Next</button>
          <button type="button" onClick={() => { setPlaying(false); setIndex(Math.max(0, turns.length - 1)) }} aria-label="Last turn">Last</button>
          <div className="whot-replay-speed-pills" aria-label="Playback speed">
            {[0.5, 1, 2].map((value) => <button key={value} type="button" className={speed === value ? 'is-active' : ''} onClick={() => setSpeed(value)}>{value}x</button>)}
          </div>
          <button type="button" onClick={() => {
            void (async () => {
              const url = new URL(window.location.href)
              url.searchParams.set('turn', String(index))
              try { await navigator.clipboard.writeText(url.toString()); setShareMessage('Replay link copied.') }
              catch { setShareMessage('Could not copy the replay link.') }
            })()
          }}>Share turn</button>
        </div>
        {shareMessage && <p className="whot-replay-share-status" role="status">{shareMessage}</p>}
        <input
          className="whot-replay-timeline"
          aria-label="Replay turn"
          type="range"
          min={0}
          max={Math.max(0, turns.length - 1)}
          value={index}
          title={`Turn ${index}`}
          onChange={(event) => { setPlaying(false); setIndex(Number(event.target.value)) }}
        />
        <div className="whot-replay-timeline-label"><span>Turn {index} / {Math.max(0, turns.length - 1)}</span><span>{match.totalMoves ?? Math.max(0, turns.length - 1)} actions recorded</span></div>
        <div className="whot-replay-analysis-layout">
          <section className="whot-replay-move-list" aria-label="Match move list">
            <header><h2>Move list</h2><span>{turns.length} events</span></header>
            <div className="whot-replay-moves">
              {evaluatedTurns.map(({ turn, grade, reason }, moveIndex) => (
                <button
                  type="button"
                  key={`${getTurnIdx(turn, moveIndex)}-${moveIndex}`}
                  className={`${moveIndex === index ? 'is-current' : ''}${grade ? ` has-${grade}` : ''}`}
                  onClick={() => { setPlaying(false); setIndex(moveIndex) }}
                  aria-current={moveIndex === index ? 'step' : undefined}
                >
                  <span className="whot-replay-move-number">{String(getTurnIdx(turn, moveIndex)).padStart(2, '0')}</span>
                  <span className="whot-replay-move-copy">
                    <strong>{match.players.find((player) => player.uid === turn.actorUid)?.name || turn.actorName || 'Match'}</strong>
                    <small>{actionDescription(turn, match)}</small>
                  </span>
                  {grade && <span title={reason || undefined} className={`whot-replay-move-grade is-${grade}`}>{gradeLabels[grade]}</span>}
                </button>
              ))}
              {!turns.length && <p className="whot-replay-empty">No turns have been recorded yet.</p>}
            </div>
          </section>
          <section className="whot-replay-analysis" aria-label="Player analysis">
            <header><h2>Hindsight analysis</h2><span>Counterfactual 1-ply evaluation</span></header>
            <div className="whot-replay-reports">
              {visibleReports.map((report) => {
                const bd = (report.breakdown || {}) as Partial<Record<MoveGrade, number>>
                const tags = 'tags' in report && Array.isArray(report.tags) ? report.tags : []
                const insights = Array.isArray(report.insights) ? report.insights : []
                return (
                  <article key={report.uid}>
                    <div className="whot-replay-report-heading">
                      <strong>{report.name}{tags.length ? ` · ${tags.join(', ')}` : ''}</strong>
                      <b>{report.accuracy}% <small>accuracy</small></b>
                    </div>
                    <div className="whot-replay-breakdown">
                      <span className="is-great">{bd.great ?? 0} Great</span>
                      <span className="is-best">{bd.best ?? 0} Best</span>
                      <span className="is-good">{bd.good ?? 0} Good</span>
                      <span className="is-forced">{bd.forced ?? 0} Forced</span>
                      <span className="is-inaccuracy">{bd.inaccuracy ?? 0} Inacc.</span>
                      <span className="is-blunder">{bd.blunder ?? 0} Blunders</span>
                    </div>
                    {insights.map((insight) => <p key={insight}>{insight}</p>)}
                    {!insights.length && <p>No major deductions or missed threats detected.</p>}
                  </article>
                )
              })}
            </div>
          </section>
        </div>
        {isAdmin && match && (
          <AdminGodModePanel match={match} turns={turns} currentTurnIndex={index} evaluatedTurns={evaluatedTurns} reports={reports} />
        )}
        {!isAdmin && viewerReport && <section className="whot-replay-player-summary" aria-label="Your match performance">
          <h2>Your performance</h2>
          <p>{viewerReport.accuracy}% move accuracy · {viewerReport.breakdown?.blunder ?? 0} blunders</p>
          <p>{('coachTip' in viewerReport && viewerReport.coachTip) || viewerReport.insights?.[0] || 'Keep reviewing your choices and look for safer matching cards.'}</p>
          {viewerMistakes.length > 0 && <div><h3>Key mistakes to review</h3>{viewerMistakes.map(({ turn, reason, turnArrayIdx }, mistakeIndex) => <button key={`${getTurnIdx(turn, turnArrayIdx)}-${mistakeIndex}`} type="button" onClick={() => { setPlaying(false); setIndex(turnArrayIdx) }}>Turn {getTurnIdx(turn, turnArrayIdx)}: {reason || gradeLabels.blunder}</button>)}</div>}
          <div className="whot-replay-accuracy-history" aria-label="Accuracy across recent matches">
            <span>Recent match accuracy</span>
            {displayedAccuracyHistory.length > 1 ? <svg viewBox="0 0 200 44" role="img" aria-label={`Accuracy history: ${displayedAccuracyHistory.join(', ')} percent`}>
              <polyline points={displayedAccuracyHistory.map((accuracy, pointIndex) => `${(pointIndex / (displayedAccuracyHistory.length - 1)) * 200},${40 - (accuracy / 100) * 36}`).join(' ')} fill="none" stroke="#63d6ad" strokeWidth="2" />
            </svg> : <small>More completed matches are needed to show a trend.</small>}
          </div>
        </section>}
      </section>
      </main>
      <NaijaFooter />
    </div>
  )
}
