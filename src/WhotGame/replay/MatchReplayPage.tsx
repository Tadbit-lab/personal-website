import EvalBar from '../multiplayer/EvalBar';
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from 'firebase/firestore'
import { useAuth } from '../../auth/AuthContext'
import { db } from '../../firebase'
import Card from '../Card'
import type { Card as WhotCard, Suit } from '../whotDeck'
import { adminRequest } from '../admin/adminApi'
import { analyzeMatch, type AnalysisCard, type AnalyzableTurn, type EvaluatedTurn, type MoveGrade, type PlayerAnalysis } from '../analysis/GameAnalysisEngine'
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
  analysisReports?: PlayerAnalysis[]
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
  handsCountBefore?: Record<string, number>
  actorHandBefore?: ReplayCard[]
  discardPileBefore?: ReplayCard[]
  discardPileAfter?: ReplayCard[]
  activeShapeBefore?: string | null
  marketCountBefore?: number
  turnSerialBefore?: number
  turnSerialAfter?: number
  grade?: MoveGrade
  insight?: string
  timestamp?: string
}

const suits = new Set<Suit>(['circles', 'triangles', 'crosses', 'squares', 'stars', 'whot'])
const actionNames: Record<number, string> = {
  1: 'HOLD ON', 2: 'PICK TWO', 5: 'PICK THREE', 8: 'SUSPENSION',
  14: 'GENERAL MARKET', 20: 'WHOT',
}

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
    case 'call_whot': return `${actor} called ${turn.requestedShape || 'a shape'}.`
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

function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : []
}

const gradeLabels: Record<MoveGrade, string> = {
  great: 'Great Move',
  best: 'Best Move',
  inaccuracy: 'Inaccuracy',
  blunder: 'Blunder',
}

function analysisCard(card?: ReplayCard | null): AnalysisCard | null {
  return card ? { id: card.id, shape: card.shape, number: card.number } : null
}

function sameReplayCard(left: ReplayCard, right: ReplayCard): boolean {
  if (left.id && right.id) return left.id === right.id
  return String(left.value ?? left.number) === String(right.value ?? right.number)
    && String(left.suit ?? left.shape).toLowerCase() === String(right.suit ?? right.shape).toLowerCase()
}

function reconstructReplayHands(players: ReplayPlayer[], turns: ReplayTurn[], currentTurnIndex: number): Record<string, ReplayCard[]> {
  const hands = Object.fromEntries(players.map((player) => [player.uid, [] as ReplayCard[]])) as Record<string, ReplayCard[]>
  for (let index = 0; index <= currentTurnIndex && index < turns.length; index += 1) {
    const turn = turns[index]
    if (!turn) continue
    const actorUid = turn.actorUid || ''
    if (actorUid && Array.isArray(turn.actorHandBefore)) hands[actorUid] = [...turn.actorHandBefore]
    if (actorUid && turn.card && ['play', 'whot'].includes(turn.actionType)) {
      const hand = hands[actorUid] || []
      const cardIndex = hand.findIndex((card) => sameReplayCard(card, turn.card!))
      if (cardIndex >= 0) hand.splice(cardIndex, 1)
    }
    for (const player of players) {
      const targetCount = turn.handsCountAfter?.[player.uid]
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


/* --- ADMIN GOD-MODE: OMNISCIENT HAND REVEAL & DIAGNOSTIC SUITE (100% BLUE-FREE GLASS) --- */
interface AdminGodModePanelProps {
  match: ReplayMatch | null
  turns?: ReplayTurn[]
  currentTurnIndex: number
  evaluatedTurns: EvaluatedTurn[]
  reports: PlayerAnalysis[]
}

function AdminGodModePanel({
  match,
  turns = [],
  currentTurnIndex,
  evaluatedTurns,
  reports,
}: AdminGodModePanelProps) {
  if (!match) return null
  const [downloadMsg, setDownloadMsg] = useState('')

  const currentTurn = turns[currentTurnIndex]
  const activeActorUid = currentTurn?.actorUid

  const playerHands = useMemo(() => {
    return reconstructReplayHands(match?.players || [], turns, currentTurnIndex)
  }, [match?.players, turns, currentTurnIndex])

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
    a.download = "admin-analysis-" + match.id + ".json"
    a.click()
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
              All-Seat Hand Reveal (Turn {currentTurnIndex + 1})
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
                        <Card key={(whotCard.id || i) + '-' + i} card={whotCard} />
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
            setTurns(safeArray<ReplayTurn>(response.turns?.length ? response.turns : (response.match as { turns?: ReplayTurn[] })?.turns))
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
          const loadedTurns = turnsSnapshot.docs.map((turn) => turn.data() as ReplayTurn); setTurns(loadedTurns.length > 0 ? loadedTurns : ((matchData as { turns?: ReplayTurn[] }).turns || []));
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
    if (isAdmin || !currentUser) return
    let active = true
    void getDocs(query(
      collection(db, 'matches'),
      where('participantUids', 'array-contains', currentUser.uid),
      orderBy('playedAt', 'desc'),
      limit(20),
    )).then((snapshot) => {
      const values = snapshot.docs.map((entry) => {
        const report = safeArray<PlayerAnalysis>(entry.data().analysisReports).find((item) => item.uid === currentUser.uid)
        return typeof report?.accuracy === 'number' ? report.accuracy : null
      }).filter((value): value is number => value !== null).reverse()
      if (active) setAccuracyHistory(values)
    }).catch(() => { if (active) setAccuracyHistory([]) })
    return () => { active = false }
  }, [currentUser, isAdmin])

  useEffect(() => {
    if (!playing || turns.length < 2) return
    if (index >= turns.length - 1) {
      const stop = window.setTimeout(() => setPlaying(false), 0)
      return () => window.clearTimeout(stop)
    }
    const timer = window.setTimeout(() => setIndex((current) => current + 1), 1000 / speed)
    return () => window.clearTimeout(timer)
  }, [index, playing, speed, turns.length])

  const currentTurn = turns[index];
  const turnProbabilities = useMemo(() => {
    if (!match?.players) return {};
    const probs: Record<string, number> = {};
    if (match.players.length === 0) return {};

    match.players.forEach((p) => {
      const count = currentTurn?.handsCountAfter?.[p.uid] ?? 5;
      probs[p.uid] = Math.max(1, (15 - count) * 8);
    });

    const sum = Object.values(probs).reduce((a, b) => a + b, 0);
    const finalProbs: Record<string, number> = {};
    Object.keys(probs).forEach((uid) => {
      finalProbs[uid] = Math.round((probs[uid] / Math.max(1, sum)) * 100);
    });
    return finalProbs;
  }, [match?.players, turns, index]);
  const analyzed = useMemo(() => analyzeMatch(
    turns.map((turn) => ({
      ...turn,
      card: analysisCard(turn.card),
      actorHandBefore: safeArray<ReplayCard>(turn.actorHandBefore).map((card) => analysisCard(card)!).filter(Boolean),
      discardPileBefore: safeArray<ReplayCard>(turn.discardPileBefore).map((card) => analysisCard(card)!).filter(Boolean),
      discardPileAfter: safeArray<ReplayCard>(turn.discardPileAfter).map((card) => analysisCard(card)!).filter(Boolean),
    } as AnalyzableTurn)),
    safeArray<ReplayPlayer>(match?.players).map((player) => ({ uid: player.uid, name: player.name })),
  ), [turns, match?.players])
  const evaluatedTurns = analyzed.turns
  const reports = safeArray<PlayerAnalysis>(match?.analysisReports).length
    ? safeArray<PlayerAnalysis>(match?.analysisReports)
    : analyzed.players
  const visibleReports = isAdmin ? reports : reports.filter((report) => report.uid === currentUser?.uid)
  const viewerReport = visibleReports[0]
  const viewerMistakes = evaluatedTurns
    .map((turn, turnIndex) => ({ turn, turnIndex }))
    .filter(({ turn }) => turn.actorUid === currentUser?.uid && turn.grade === 'blunder')
    .slice(0, 3)
  const currentTurnEvaluation: EvaluatedTurn | undefined = evaluatedTurns[index]
  const currentCard = useMemo(
    () => toCard(currentTurn?.card || currentTurn?.discardTopAfter),
    [currentTurn],
  )
  const countPairs = Object.entries(currentTurn?.handsCountAfter || {})
  const visiblePlayers = safeArray<ReplayPlayer>(match?.players)
  const discardCount = currentTurn?.discardPileAfter?.length ?? (currentTurn?.turnNumber ? currentTurn.turnNumber : 1)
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
        <div className="whot-replay-sticky-bar">
          <div><strong>{match.roomId || match.id.slice(0, 8)}</strong><span>Turn {index + 1} of {turns.length}</span></div>
          <input
            className="whot-replay-sticky-scrubber"
            aria-label="Jump to replay turn"
            type="range"
            min={0}
            max={Math.max(0, turns.length - 1)}
            value={index}
            title={`Turn ${index + 1}: ${currentTurn ? actionDescription(currentTurn, match) : 'Match setup'}`}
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
            <span>TURN {String(currentTurn?.turnNumber ?? 0).padStart(2, '0')}</span>
            <span>{currentTurn?.activeShapeAfter ? `ACTIVE SHAPE · ${currentTurn.activeShapeAfter.toUpperCase()}` : 'STANDARD PLAY'}</span>
            <span>DISCARD · {discardCount} CARDS</span>
          </div>
          <div className="whot-replay-card-slot">
            <div className="whot-replay-market-count"><span>MARKET</span><strong>{currentTurn?.marketCountAfter ?? '—'}</strong></div>
            {currentCard ? <Card card={currentCard} isPlayable={false} className="whot-replay-card is-last-played" /> : <div className="whot-replay-card-placeholder">No card played on this action</div>}
            <div className="whot-replay-seat-counts">
              {visiblePlayers.map((player) => (
                <div key={player.uid} className={player.uid === currentTurn?.actorUid ? 'is-active' : ''}>
                  <span>{player.name}</span>
                  <strong>{currentTurn?.handsCountAfter?.[player.uid] ?? currentTurn?.handsCountBefore?.[player.uid] ?? '—'}</strong>
                </div>
              ))}
            </div>
          </div>
          <p className="whot-replay-action">{currentTurn ? actionDescription(currentTurn, match) : 'No recorded turns are available.'}</p>
          {currentTurnEvaluation?.grade && (isAdmin || currentTurn?.actorUid === currentUser?.uid) && (
            <div className={`whot-replay-grade is-${currentTurnEvaluation.grade}`} title={currentTurnEvaluation.insight}>
              {gradeLabels[currentTurnEvaluation.grade]}
            </div>
          )}
          <div className="whot-replay-public-state">
            {countPairs.map(([uid, count]) => <span key={uid}>{visiblePlayers.find((player) => player.uid === uid)?.name || 'Player'} · {count} cards</span>)}
            {winnerName && <strong>Winner · {winnerName}</strong>}
          </div>
        </section>

        
        <EvalBar probabilities={turnProbabilities} players={match?.players || []} turnNumber={index + 1} />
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
          title={`Turn ${index + 1}`}
          onChange={(event) => { setPlaying(false); setIndex(Number(event.target.value)) }}
        />
        <div className="whot-replay-timeline-label"><span>Turn {index + 1} / {turns.length}</span><span>{match.totalMoves ?? Math.max(0, turns.length - 1)} actions recorded</span></div>
        <div className="whot-replay-analysis-layout">
          <section className="whot-replay-move-list" aria-label="Match move list">
            <header><h2>Move list</h2><span>{turns.length} events</span></header>
            <div className="whot-replay-moves">
              {evaluatedTurns.map((turn, moveIndex) => (
                <button
                  type="button"
                  key={`${turn.turnNumber}-${moveIndex}`}
                  className={`${moveIndex === index ? 'is-current' : ''}${turn.grade ? ` has-${turn.grade}` : ''}`}
                  onClick={() => { setPlaying(false); setIndex(moveIndex) }}
                  aria-current={moveIndex === index ? 'step' : undefined}
                >
                  <span className="whot-replay-move-number">{String(turn.turnNumber).padStart(2, '0')}</span>
                  <span className="whot-replay-move-copy">
                    <strong>{match.players.find((player) => player.uid === turn.actorUid)?.name || turn.actorName || 'Match'}</strong>
                    <small>{actionDescription(turn, match)}</small>
                  </span>
                  {turn.grade && (isAdmin || turn.actorUid === currentUser?.uid) && <span title={turn.insight || undefined} className={`whot-replay-move-grade is-${turn.grade}`}>{gradeLabels[turn.grade]}</span>}
                </button>
              ))}
              {!turns.length && <p className="whot-replay-empty">No turns have been recorded yet.</p>}
            </div>
          </section>
          <section className="whot-replay-analysis" aria-label="Player analysis">
            <header><h2>Hindsight analysis</h2><span>Only information available at each move</span></header>
            <div className="whot-replay-reports">
              {visibleReports.map((report: PlayerAnalysis) => (
                <article key={report.uid}>
                  <div className="whot-replay-report-heading"><strong>{report.name}</strong><b>{report.accuracy}% <small>optimal</small></b></div>
                  <div className="whot-replay-breakdown">
                    <span className="is-great">{report.breakdown.great} Great</span>
                    <span className="is-best">{report.breakdown.best} Best</span>
                    <span className="is-inaccuracy">{report.breakdown.inaccuracy} Inaccurate</span>
                    <span className="is-blunder">{report.breakdown.blunder} Blunders</span>
                  </div>
                  {report.insights.map((insight) => <p key={insight}>{insight}</p>)}
                  {!report.insights.length && <p>No major deductions or missed threats detected.</p>}
                </article>
              ))}
            </div>
          </section>
        </div>
        {isAdmin && match && (
          <AdminGodModePanel match={match} turns={turns} currentTurnIndex={index} evaluatedTurns={evaluatedTurns} reports={reports} />
        )}
        {!isAdmin && viewerReport && <section className="whot-replay-player-summary" aria-label="Your match performance">
          <h2>Your performance</h2>
          <p>{viewerReport.accuracy}% optimal decisions · {viewerReport.breakdown.blunder} blunders</p>
          <p>{viewerReport.insights[0] || 'Keep reviewing your choices and look for safer matching cards.'}</p>
          {viewerMistakes.length > 0 && <div><h3>Your largest mistakes</h3>{viewerMistakes.map(({ turn }, mistakeIndex) => <button key={turn.turnNumber} type="button" onClick={() => { setPlaying(false); setIndex(turn.turnNumber - 1) }}>Turn {turn.turnNumber}: {turn.insight || gradeLabels.blunder} · Mistake {mistakeIndex + 1}</button>)}</div>}
          <div className="whot-replay-accuracy-history" aria-label="Accuracy across recent matches">
            <span>Recent match accuracy</span>
            {accuracyHistory.length > 1 ? <svg viewBox="0 0 200 44" role="img" aria-label={`Accuracy history: ${accuracyHistory.join(', ')} percent`}>
              <polyline points={accuracyHistory.map((accuracy, pointIndex) => `${(pointIndex / (accuracyHistory.length - 1)) * 200},${40 - (accuracy / 100) * 36}`).join(' ')} fill="none" stroke="#63d6ad" strokeWidth="2" />
            </svg> : <small>More completed matches are needed to show a trend.</small>}
          </div>
        </section>}
      </section>
    </main>
  )
}
