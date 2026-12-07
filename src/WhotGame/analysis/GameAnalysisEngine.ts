export type MoveGrade = 'great' | 'best' | 'good' | 'forced' | 'inaccuracy' | 'blunder'

export interface AnalysisCard {
  id?: string
  shape?: string
  number?: number | string
  suit?: string
  value?: number | string
}

export interface AnalysisContext {
  actorHandBefore?: AnalysisCard[]
  discardPileBefore?: AnalysisCard[]
  handsCountBefore?: Record<string, number>
  activeShapeBefore?: string | null
  marketCountBefore?: number
  turnSerialBefore?: number
  turnSerialAfter?: number
}

export interface AnalyzableTurn extends AnalysisContext {
  turnNumber: number
  actorUid?: string | null
  actorName?: string | null
  actionType: string
  card?: AnalysisCard | null
  requestedShape?: string | null
  penaltyAmount?: number | null
  grade?: MoveGrade
  insight?: string
}

export interface AnalysisPlayer {
  uid: string
  name: string
}

export interface EvaluatedTurn extends AnalyzableTurn {
  grade?: MoveGrade
  insight?: string
}

export interface PlayerAnalysis {
  uid: string
  name: string
  accuracy: number
  evaluatedMoves: number
  breakdown: Record<MoveGrade, number>
  insights: string[]
}

const SHAPE_CARD_TOTALS: Record<string, number> = {
  circles: 11,
  triangles: 11,
  crosses: 10,
  squares: 10,
  stars: 7,
}

const normalizeShape = (card?: AnalysisCard | null): string =>
  String(card?.shape ?? card?.suit ?? '').toLowerCase()

const cardNumber = (card?: AnalysisCard | null): number =>
  Number(card?.number ?? card?.value)

const isWild = (card?: AnalysisCard | null): boolean =>
  cardNumber(card) === 20 || normalizeShape(card) === 'whot'

const pickCard = (hand: AnalysisCard[]): AnalysisCard | undefined =>
  hand.find((card) => [2, 5].includes(cardNumber(card)))

function discardedCounts(discard: AnalysisCard[]): Record<string, number> {
  const counts: Record<string, number> = { ...Object.fromEntries(Object.keys(SHAPE_CARD_TOTALS).map((shape) => [shape, 0])) }
  for (const card of discard) {
    const shape = normalizeShape(card)
    if (shape in counts) counts[shape] += 1
  }
  return counts
}

function validCards(
  hand: AnalysisCard[],
  top: AnalysisCard | undefined,
  activeShape: string | null | undefined,
  actionType: string,
): AnalysisCard[] {
  return hand.filter((card) => {
    if (isWild(card)) return true
    if (actionType === 'penalty_draw') return false
    const value = cardNumber(card)
    const topValue = cardNumber(top)
    const suit = normalizeShape(card)
    const required = String(activeShape || '').toLowerCase()
    if (required) return suit === required || value === topValue
    return suit === normalizeShape(top) || value === topValue
  })
}

function evaluateTurn(
  turn: AnalyzableTurn,
  knownGaps: Map<string, Set<string>>,
  heldPickTurns: Map<string, number>,
  lastCountedTurn: Map<string, number>,
): EvaluatedTurn {
  const evaluated: EvaluatedTurn = { ...turn }
  const uid = turn.actorUid || ''
  const hand = Array.isArray(turn.actorHandBefore) ? turn.actorHandBefore : []
  const history = Array.isArray(turn.discardPileBefore) ? turn.discardPileBefore : []
  const counts = discardedCounts(history)
  const top = history[history.length - 1]
  const activeShape = turn.activeShapeBefore || normalizeShape(top) || null
  const beforeCounts = turn.handsCountBefore || {}
  const opponents = Object.entries(beforeCounts).filter(([opponentUid]) => opponentUid !== uid)
  const card = turn.card
  const value = cardNumber(card)
  const chosenShape = String(turn.requestedShape || '').toLowerCase()
  const isShapeCall = turn.actionType === 'call_whot' || (turn.actionType === 'whot' && !card)

  if (turn.actionType === 'draw' && uid && activeShape
    && (!Array.isArray(turn.actorHandBefore) || !hand.some((held) => normalizeShape(held) === activeShape))) {
    const gaps = knownGaps.get(uid) || new Set<string>()
    gaps.add(activeShape)
    knownGaps.set(uid, gaps)
  }

  const exploit = uid && chosenShape && opponents.some(([opponentUid]) =>
    knownGaps.get(opponentUid)?.has(chosenShape),
  )
  if (isShapeCall && chosenShape) {
    const total = SHAPE_CARD_TOTALS[chosenShape]
    const ratio = total ? (counts[chosenShape] || 0) / total : 0
    const bestRemaining = Object.entries(SHAPE_CARD_TOTALS).reduce((best, [shape, shapeTotal]) => {
      const remaining = (shapeTotal - (counts[shape] || 0)) / shapeTotal
      return remaining > best.remaining ? { shape, remaining } : best
    }, { shape: '', remaining: -1 })
    if (exploit) {
      evaluated.grade = 'great'
      evaluated.insight = `Called ${chosenShape} to exploit a previously observed gap.`
    } else if (ratio >= 0.75 && bestRemaining.shape && bestRemaining.shape !== chosenShape && bestRemaining.remaining > 1 - ratio) {
      evaluated.grade = 'inaccuracy'
      evaluated.insight = `Called ${chosenShape} after ${Math.round(ratio * 100)}% of its cards were discarded.`
    } else {
      evaluated.grade = 'best'
      evaluated.insight = `Called ${chosenShape} with ${Math.round((1 - ratio) * 100)}% of its deck cards still unseen.`
    }
  } else if (turn.actionType === 'play' || (turn.actionType === 'whot' && card)) {
    const playable = validCards(hand, top, activeShape, turn.actionType)
    const threats = opponents.filter(([, count]) => count <= 2)
    const hasHandSnapshot = Array.isArray(turn.actorHandBefore)
    const playedPick = [2, 5].includes(value)
    const cardShape = normalizeShape(card)
    const exploitsKnownGap = uid && cardShape && opponents.some(([opponentUid]) =>
      knownGaps.get(opponentUid)?.has(cardShape),
    )

    if (playedPick && threats.length) {
      evaluated.grade = 'great'
      evaluated.insight = `Applied a pick penalty with an opponent at ${Math.min(...threats.map(([, count]) => count))} cards.`
    } else if (isWild(card) && playable.some((candidate) => !isWild(candidate))) {
      evaluated.grade = 'blunder'
      evaluated.insight = 'Used a Whot wildcard while a non-wild playable card was available.'
    } else if (exploitsKnownGap) {
      evaluated.grade = 'great'
      evaluated.insight = `Played into ${cardShape}, a shape an opponent was previously unable to match.`
    } else if (exploit && chosenShape) {
      evaluated.grade = 'great'
      evaluated.insight = `Played into ${chosenShape}, a suit an opponent was previously unable to match.`
    } else if (!hasHandSnapshot) {
      evaluated.grade = undefined
    } else {
      const activeShapeCandidate = playable.find((candidate) => normalizeShape(candidate) === activeShape)
      const moveMatchesGap = uid && activeShapeCandidate && opponents.some(([opponentUid]) =>
        knownGaps.get(opponentUid)?.has(normalizeShape(activeShapeCandidate)),
      )
      if (moveMatchesGap) {
        evaluated.grade = 'great'
        evaluated.insight = `Played ${normalizeShape(activeShapeCandidate)} against a known opponent gap.`
      } else {
        const remainingRatio = SHAPE_CARD_TOTALS[cardShape]
          ? (SHAPE_CARD_TOTALS[cardShape] - (counts[cardShape] || 0)) / SHAPE_CARD_TOTALS[cardShape]
          : 0
        const bestCandidate = playable.reduce<AnalysisCard | undefined>((best, candidate) => {
          if (!best) return candidate
          const candidateScore = SHAPE_CARD_TOTALS[normalizeShape(candidate)]
            ? (SHAPE_CARD_TOTALS[normalizeShape(candidate)] - (counts[normalizeShape(candidate)] || 0))
              / SHAPE_CARD_TOTALS[normalizeShape(candidate)]
            : 0
          const bestScore = SHAPE_CARD_TOTALS[normalizeShape(best)]
            ? (SHAPE_CARD_TOTALS[normalizeShape(best)] - (counts[normalizeShape(best)] || 0))
              / SHAPE_CARD_TOTALS[normalizeShape(best)]
            : 0
          return candidateScore > bestScore ? candidate : best
        }, undefined)
        if (bestCandidate && normalizeShape(bestCandidate) !== cardShape && remainingRatio < 0.45) {
          evaluated.grade = 'inaccuracy'
          evaluated.insight = `Played ${cardShape} with fewer than half of its deck cards unseen despite another legal option.`
        } else {
          evaluated.grade = 'best'
          evaluated.insight = playedPick
            ? 'Applied a pick card without exposing an immediate late-game threat.'
            : 'Selected a strong legal play from the information available.'
        }
      }
    }

  }

  const isTurnAction = ['play', 'whot', 'draw', 'pass', 'penalty_draw'].includes(turn.actionType)
  const serial = turn.turnSerialBefore
  if (uid && turn.actionType === 'play' && [2, 5].includes(value)) heldPickTurns.set(uid, 0)
  if (uid && isTurnAction && serial !== undefined && lastCountedTurn.get(uid) !== serial) {
    lastCountedTurn.set(uid, serial)
    if (Array.isArray(turn.actorHandBefore)) {
      const holdingPick = Boolean(pickCard(hand))
      const playedPick = turn.actionType === 'play' && [2, 5].includes(value)
      const heldTurns = holdingPick && !playedPick ? (heldPickTurns.get(uid) || 0) + 1 : 0
      heldPickTurns.set(uid, heldTurns)
      if (heldTurns >= 4 && opponents.some(([, count]) => count <= 2)) {
        evaluated.grade = 'blunder'
        evaluated.insight = `Held a pick penalty for ${heldTurns} turns while an opponent had two or fewer cards.`
      }
    }
  }

  if (!evaluated.grade && ['call_whot', 'whot'].includes(turn.actionType)) {
    evaluated.grade = chosenShape ? 'best' : undefined
  }
  return evaluated
}

export function analyzeMatch(
  sourceTurns: AnalyzableTurn[],
  players: AnalysisPlayer[],
): { turns: EvaluatedTurn[]; players: PlayerAnalysis[] } {
  const knownGaps = new Map<string, Set<string>>()
  const heldPickTurns = new Map<string, number>()
  const lastCountedTurn = new Map<string, number>()
  const turns = [...sourceTurns]
    .sort((first, second) => first.turnNumber - second.turnNumber)
    .map((turn) => {
      const evaluated = evaluateTurn(turn, knownGaps, heldPickTurns, lastCountedTurn)
      return turn.grade ? { ...evaluated, grade: turn.grade, insight: turn.insight } : evaluated
    })

  const reports = players.map((player) => {
    const evaluated = turns.filter((turn) => turn.actorUid === player.uid && turn.grade)
    const nonForced = evaluated.filter((turn) => turn.grade !== 'forced')
    const breakdown: Record<MoveGrade, number> = { great: 0, best: 0, good: 0, forced: 0, inaccuracy: 0, blunder: 0 }
    for (const turn of evaluated) if (turn.grade && turn.grade in breakdown) breakdown[turn.grade] += 1
    const insights = evaluated
      .filter((turn) => turn.insight && (turn.grade === 'great' || turn.grade === 'inaccuracy' || turn.grade === 'blunder'))
      .map((turn) => `Move ${turn.turnNumber}: ${turn.insight}`)
      .slice(0, 5)
    const optimalMoves = breakdown.great + breakdown.best + breakdown.good * 0.8
    return {
      uid: player.uid,
      name: player.name,
      accuracy: nonForced.length ? Math.round((optimalMoves / nonForced.length) * 100) : 100,
      evaluatedMoves: nonForced.length,
      breakdown,
      insights,
    }
  })
  return { turns, players: reports }
}
