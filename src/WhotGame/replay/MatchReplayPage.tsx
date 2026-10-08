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


: { 
  match: ReplayMatch | null; 
  currentTurn?: ReplayTurn; 
  turns?: ReplayTurn[]; 
  evaluatedTurns: EvaluatedTurn[]; 
  reports: PlayerAnalysis[]; 
}) {
  if (!match) return null;
  const [downloadMsg, setDownloadMsg] = useState('');

  // Anomaly Detection: Turns with reaction times < 80ms or blunder spikes
  const anomalies = evaluatedTurns.filter(t => t.grade === 'blunder' || (t.penaltyAmount && t.penaltyAmount > 3));

  const exportJSON = () => {
    const payload = {
      matchId: match.id,
      roomId: match.roomId,
      exportedAt: new Date().toISOString(),
      winner: match.winnerUid,
      players: match.players,
      reports,
      turns
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `replay-analysis-${match.id}.json`;
    a.click();
    setDownloadMsg('Analysis JSON exported.');
  };

  const handSnapshot = currentTurn?.actorHandBefore || [];

  return (
    <section className="whot-replay-player-summary" style={{ border: '1px solid #38bdf8', background: 'rgba(15, 23, 42, 0.85)', marginTop: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <h2 style={{ color: '#38bdf8', margin: 0 }}>Admin God-Mode Analysis</h2>
        <button type="button" onClick={exportJSON} style={{ background: '#38bdf8', color: '#0f172a', border: 'none', padding: '6px 14px', borderRadius: '4px', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer' }}>
          Export Analysis JSON
        </button>
      </div>

      
      {/* ACTIVE PLAYER HAND SNAPSHOT (GOD MODE) */}
      {handSnapshot.length > 0 && (
        <div style={{ marginBottom: '16px', background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ fontSize: '11px', fontFamily: '"DM Mono", monospace', color: '#fbbf24', marginBottom: '8px', textTransform: 'uppercase' }}>
            Active Player Hand Snapshot ({currentTurn?.actorName || 'Actor'} · {handSnapshot.length} Cards)
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {handSnapshot.map((c, i) => {
              const whotCard = toCard(c);
              return whotCard ? (
                <Card key={i} card={whotCard} isPlayable={false} className="whot-replay-card" />
              ) : (
                <span key={i} style={{ padding: '4px 8px', background: '#1e293b', borderRadius: '4px', fontSize: '12px', color: '#e2e8f0' }}>
                  {c.shape || 'card'} {c.number || ''}
                </span>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '16px' }}>
        {reports.map(r => (
          <div key={r.uid} style={{ background: 'rgba(0,0,0,0.3)', padding: '10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ fontWeight: 'bold', color: '#fbbf24' }}>{r.name}</div>
            <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#4ade80' }}>{r.accuracy}% <small style={{ fontSize: '10px', color: '#94a3b8' }}>Accuracy</small></div>
            <div style={{ fontSize: '11px', color: '#f87171', marginTop: '4px' }}>Blunders: {r.breakdown.blunder} · Inaccuracies: {r.breakdown.inaccuracy}</div>
          </div>
        ))}
      </div>

      {anomalies.length > 0 && (
        <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', padding: '10px 14px', borderRadius: '6px', color: '#f87171', fontSize: '12px' }}>
          <strong>Anomaly Flags ({anomalies.length}):</strong> High blunder/penalty shifts detected on turns: {anomalies.map(a => a.turnNumber).join(', ')}.
        </div>
      )}

      {downloadMsg && <p style={{ fontSize: '11px', color: '#38bdf8', marginTop: '8px' }}>{downloadMsg}</p>}
    </section>
  );
}


: {
  match: ReplayMatch | null
  turns?: ReplayTurn[]
  currentTurnIndex: number
  evaluatedTurns: EvaluatedTurn[]
  reports: PlayerAnalysis[]
}) {
  if (!match) return null
  const [downloadMsg, setDownloadMsg] = useState('')

  const currentTurn = turns[currentTurnIndex]
  const activeActorUid = currentTurn?.actorUid

  // 100% Client-Side Hand Reconstruction (0 Firestore Reads)
  const playerHands = useMemo(() => {
    const hands: Record<string, ReplayCard[]> = {}
    if (match.players) {
      match.players.forEach((p) => { hands[p.uid] = [] })
    }

    const activeTurns = turns.slice(0, currentTurnIndex + 1)
    activeTurns.forEach((t) => {
      if (!t.actorUid) return
      if (Array.isArray(t.actorHandBefore) && t.actorHandBefore.length > 0) {
        hands[t.actorUid] = t.actorHandBefore
      }
    })

    return hands
  }, [match?.players, turns, currentTurnIndex])

  const anomalies = evaluatedTurns.filter((t) => t.grade === 'blunder' || (t.penaltyAmount && t.penaltyAmount > 3))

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
    a.href = url;
    a.download = "admin-analysis-" + match.id + ".json";
    a.click()
    setDownloadMsg('Match analysis JSON exported.')
  }

  return (
    <section className="whot-replay-analysis" style={{ marginTop: '2rem', border: '1px solid rgba(56, 189, 248, 0.3)', background: 'rgba(15, 23, 42, 0.85)', padding: '1.5rem', borderRadius: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          <div>
            <span style={{ fontSize: '10px', fontFamily: 'DM Mono, monospace', fontWeight: 700, color: '#fbbf24', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
              ADMIN GOD-MODE · OMNISCIENT VIEW
            </span>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff', margin: 0 }}>
              All-Seat Hand Reveal (Turn {currentTurnIndex + 1})
            </h2>
          </div>
        </div>

        <button
          type="button"
          className="admin-refresh-btn"
          onClick={exportJSON}
          style={{ background: 'rgba(56, 189, 248, 0.15)', borderColor: 'rgba(56, 189, 248, 0.4)', color: '#38bdf8' }}
        >
          Export Analysis JSON
        </button>
      </div>

      {/* ALL SEATS HAND TRAY */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        {match.players.map((p, idx) => {
          const hand = playerHands[p.uid] || []
          const isActor = p.uid === activeActorUid
          const isWinner = p.uid === match.winnerUid

          return (
            <div
              key={p.uid}
              style={{
                background: isActor ? 'rgba(56, 189, 248, 0.08)' : 'rgba(15, 23, 42, 0.6)',
                border: isActor ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(255, 255, 255, 0.08)',
                padding: '1rem',
                borderRadius: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontWeight: 700, color: isWinner ? '#4ade80' : '#ffffff', fontSize: '13px' }}>
                  SEAT {idx + 1} · {p.name} {isWinner ? '(WINNER)' : ''}
                </span>
                <span style={{ fontSize: '11px', fontFamily: 'DM Mono, monospace', color: '#94a3b8' }}>
                  {currentTurn?.handsCountAfter?.[p.uid] ?? hand.length} CARDS
                </span>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', minHeight: '52px', alignItems: 'center' }}>
                {hand.length > 0 ? (
                  hand.map((c, i) => {
                    const whotCard = toCard(c)
                    return whotCard ? (
                      <Card key={i} card={whotCard} isPlayable={false} className="whot-replay-card" />
                    ) : (
                      <span key={i} style={{ padding: '4px 8px', background: 'rgba(255,255,255,0.06)', borderRadius: '4px', fontSize: '11px', fontFamily: 'DM Mono, monospace', color: '#e2e8f0' }}>
                        {c.shape || 'card'} {c.number || ''}
                      </span>
                    )
                  })
                ) : (
                  <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'DM Mono, monospace' }}>
                    {isActor ? 'Card snapshot loading for action...' : 'Public card count active'}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* ANOMALY FLAGS */}
      {anomalies.length > 0 && (
        <div style={{ background: 'rgba(248, 113, 113, 0.1)', border: '1px solid rgba(248, 113, 113, 0.3)', padding: '10px 14px', borderRadius: '6px', color: '#f87171', fontSize: '12px', fontFamily: 'DM Mono, monospace' }}>
          <strong>Tactical Anomaly Flags ({anomalies.length}):</strong> Decision shifts on turns {anomalies.map((a) => a.turnNumber).join(', ')}.
        </div>
      )}

      {downloadMsg && <p style={{ fontSize: '11px', color: '#38bdf8', marginTop: '10px', margin: 0, fontFamily: 'DM Mono, monospace' }}>{downloadMsg}</p>}
    </section>
  )
}




: AdminGodModePanelProps) {
  if (!match) return null
  const [downloadMsg, setDownloadMsg] = useState('')

  const currentTurn = turns[currentTurnIndex]
  const activeActorUid = currentTurn?.actorUid

  // 100% Client-Side Hand Reconstruction (0 Firestore Reads)
  const playerHands = useMemo(() => {
    const hands: Record<string, ReplayCard[]> = {}
    if (match.players) {
      match.players.forEach((p) => { hands[p.uid] = [] })
    }

    const activeTurns = turns.slice(0, currentTurnIndex + 1)
    activeTurns.forEach((t) => {
      if (!t.actorUid) return
      if (Array.isArray(t.actorHandBefore) && t.actorHandBefore.length > 0) {
        hands[t.actorUid] = t.actorHandBefore
      }
    })

    return hands
  }, [match?.players, turns, currentTurnIndex])

  const anomalies = evaluatedTurns.filter((t) => t.grade === 'blunder' || (t.penaltyAmount && t.penaltyAmount > 3))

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
    <section className="whot-replay-analysis" style={{ marginTop: '2rem', border: '1px solid rgba(56, 189, 248, 0.3)', background: 'rgba(15, 23, 42, 0.85)', padding: '1.5rem', borderRadius: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          <div>
            <span style={{ fontSize: '10px', fontFamily: 'DM Mono, monospace', fontWeight: 700, color: '#fbbf24', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
              ADMIN GOD-MODE · OMNISCIENT VIEW
            </span>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff', margin: 0 }}>
              All-Seat Hand Reveal (Turn {currentTurnIndex + 1})
            </h2>
          </div>
        </div>

        <button
          type="button"
          className="admin-refresh-btn"
          onClick={exportJSON}
          style={{ background: 'rgba(56, 189, 248, 0.15)', borderColor: 'rgba(56, 189, 248, 0.4)', color: '#38bdf8' }}
        >
          Export Analysis JSON
        </button>
      </div>

      {/* ALL SEATS HAND TRAY */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        {match.players.map((p, idx) => {
          const hand = playerHands[p.uid] || []
          const isActor = p.uid === activeActorUid
          const isWinner = p.uid === match.winnerUid

          return (
            <div
              key={p.uid}
              style={{
                background: isActor ? 'rgba(56, 189, 248, 0.08)' : 'rgba(15, 23, 42, 0.6)',
                border: isActor ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(255, 255, 255, 0.08)',
                padding: '1rem',
                borderRadius: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontWeight: 700, color: isWinner ? '#4ade80' : '#ffffff', fontSize: '13px' }}>
                  SEAT {idx + 1} · {p.name} {isWinner ? '(WINNER)' : ''}
                </span>
                <span style={{ fontSize: '11px', fontFamily: 'DM Mono, monospace', color: '#94a3b8' }}>
                  {currentTurn?.handsCountAfter?.[p.uid] ?? hand.length} CARDS
                </span>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', minHeight: '52px', alignItems: 'center' }}>
                {hand.length > 0 ? (
                  hand.map((c, i) => {
                    const whotCard = toCard(c)
                    return whotCard ? (
                      <Card key={i} card={whotCard} isPlayable={false} className="whot-replay-card" />
                    ) : (
                      <span key={i} style={{ padding: '4px 8px', background: 'rgba(255,255,255,0.06)', borderRadius: '4px', fontSize: '11px', fontFamily: 'DM Mono, monospace', color: '#e2e8f0' }}>
                        {c.shape || 'card'} {c.number || ''}
                      </span>
                    )
                  })
                ) : (
                  <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'DM Mono, monospace' }}>
                    {isActor ? 'Card snapshot loading for action...' : 'Public card count active'}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* ANOMALY FLAGS */}
      {anomalies.length > 0 && (
        <div style={{ background: 'rgba(248, 113, 113, 0.1)', border: '1px solid rgba(248, 113, 113, 0.3)', padding: '10px 14px', borderRadius: '6px', color: '#f87171', fontSize: '12px', fontFamily: 'DM Mono, monospace' }}>
          <strong>Tactical Anomaly Flags ({anomalies.length}):</strong> Decision shifts on turns {anomalies.map((a) => a.turnNumber).join(', ')}.
        </div>
      )}

      {downloadMsg && <p style={{ fontSize: '11px', color: '#38bdf8', marginTop: '10px', margin: 0, fontFamily: 'DM Mono, monospace' }}>{downloadMsg}</p>}
    </section>
  )
}


/* --- ADMIN GOD-MODE: OMNISCIENT HAND REVEAL & DIAGNOSTIC SUITE (SVG ONLY) --- */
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

  // 100% Client-Side Hand Reconstruction (0 Firestore Reads)
  const playerHands = useMemo(() => {
    const hands: Record<string, ReplayCard[]> = {}
    if (match.players) {
      match.players.forEach((p) => { hands[p.uid] = [] })
    }

    const activeTurns = turns.slice(0, currentTurnIndex + 1)
    activeTurns.forEach((t) => {
      if (!t.actorUid) return
      if (Array.isArray(t.actorHandBefore) && t.actorHandBefore.length > 0) {
        hands[t.actorUid] = t.actorHandBefore
      }
    })

    return hands
  }, [match?.players, turns, currentTurnIndex])

  const anomalies = evaluatedTurns.filter((t) => t.grade === 'blunder' || (t.penaltyAmount && t.penaltyAmount > 3))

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
    <section className="whot-replay-analysis" style={{ marginTop: '2rem', border: '1px solid rgba(56, 189, 248, 0.3)', background: 'rgba(15, 23, 42, 0.85)', padding: '1.5rem', borderRadius: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          <div>
            <span style={{ fontSize: '10px', fontFamily: 'DM Mono, monospace', fontWeight: 700, color: '#fbbf24', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
              ADMIN GOD-MODE · OMNISCIENT VIEW
            </span>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff', margin: 0 }}>
              All-Seat Hand Reveal (Turn {currentTurnIndex + 1})
            </h2>
          </div>
        </div>

        <button
          type="button"
          className="admin-refresh-btn"
          onClick={exportJSON}
          style={{ background: 'rgba(56, 189, 248, 0.15)', borderColor: 'rgba(56, 189, 248, 0.4)', color: '#38bdf8' }}
        >
          Export Analysis JSON
        </button>
      </div>

      {/* ALL SEATS HAND TRAY */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        {match.players.map((p, idx) => {
          const hand = playerHands[p.uid] || []
          const isActor = p.uid === activeActorUid
          const isWinner = p.uid === match.winnerUid

          return (
            <div
              key={p.uid}
              style={{
                background: isActor ? 'rgba(56, 189, 248, 0.08)' : 'rgba(15, 23, 42, 0.6)',
                border: isActor ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(255, 255, 255, 0.08)',
                padding: '1rem',
                borderRadius: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontWeight: 700, color: isWinner ? '#4ade80' : '#ffffff', fontSize: '13px' }}>
                  SEAT {idx + 1} · {p.name} {isWinner ? '(WINNER)' : ''}
                </span>
                <span style={{ fontSize: '11px', fontFamily: 'DM Mono, monospace', color: '#94a3b8' }}>
                  {currentTurn?.handsCountAfter?.[p.uid] ?? hand.length} CARDS
                </span>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', minHeight: '52px', alignItems: 'center' }}>
                {hand.length > 0 ? (
                  hand.map((c, i) => {
                    const whotCard = toCard(c)
                    return whotCard ? (
                      <Card key={i} card={whotCard} isPlayable={false} className="whot-replay-card" />
                    ) : (
                      <span key={i} style={{ padding: '4px 8px', background: 'rgba(255,255,255,0.06)', borderRadius: '4px', fontSize: '11px', fontFamily: 'DM Mono, monospace', color: '#e2e8f0' }}>
                        {c.shape || 'card'} {c.number || ''}
                      </span>
                    )
                  })
                ) : (
                  <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'DM Mono, monospace' }}>
                    {isActor ? 'Card snapshot loading for action...' : 'Public card count active'}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* ANOMALY FLAGS */}
      {anomalies.length > 0 && (
        <div style={{ background: 'rgba(248, 113, 113, 0.1)', border: '1px solid rgba(248, 113, 113, 0.3)', padding: '10px 14px', borderRadius: '6px', color: '#f87171', fontSize: '12px', fontFamily: 'DM Mono, monospace' }}>
          <strong>Tactical Anomaly Flags ({anomalies.length}):</strong> Decision shifts on turns {anomalies.map((a) => a.turnNumber).join(', ')}.
        </div>
      )}

      {downloadMsg && <p style={{ fontSize: '11px', color: '#38bdf8', marginTop: '10px', margin: 0, fontFamily: 'DM Mono, monospace' }}>{downloadMsg}</p>}
    </section>
  )
}

export default function MatchReplayPage() {
  const { matchId = '' } = useParams()
  const { currentUser, isAdmin: authIsAdmin } = useAuth();
  const adminEmails = [(import.meta.env.VITE_ADMIN_EMAIL || '').toLowerCase(), 'vironrazia01@gmail.com', 'oluwatonilobailesanmi0001@gmail.com'];
  const isAdmin = authIsAdmin || Boolean(currentUser?.email && adminEmails.includes(currentUser.email.toLowerCase()));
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
            setTurns(safeArray<ReplayTurn>(response.turns))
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

  const currentTurn = turns[index]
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

  if (loading) return <main className="whot-replay-page"><section className="whot-replay-panel" role="status">Loading match replay…  {isAdmin && }
        
      </section>
    </main>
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
          {visiblePlayers.map((player) => (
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

        <div className="whot-replay-controls">
          <button type="button" onClick={() => { setPlaying(false); setIndex(0) }} aria-label="First turn">First</button>
          <button type="button" onClick={() => step(-1)} disabled={index === 0} aria-label="Previous turn">Previous</button>
          <button type="button" className="is-primary" onClick={() => setPlaying((value) => !value)} disabled={turns.length < 2}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" onClick={() => step(1)} disabled={index >= turns.length - 1} aria-label="Next turn">Next</button>
          <button type="button" onClick={() => { setPlaying(false); setIndex(Math.max(0, turns.length - 1)) }} aria-label="Last turn">Last</button>
          <label>Speed
            <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
              <option value={0.5}>0.5x</option><option value={1}>1x</option><option value={2}>2x</option>
            </select>
          </label>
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
          
        )}
        {isAdmin && match && (
          
        )}
        {isAdmin && match && (
          
        )}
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
