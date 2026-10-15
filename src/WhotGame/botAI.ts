import type { Card as WhotCard, Suit, PenaltyType, BotTier } from './whotDeck'

export interface BotAIContext {
  botName: string
  botHand: WhotCard[]
  topCard: WhotCard | null
  activeSuit: Suit | null
  opponentHandCount: number
  pendingPenalty?: number
  penaltyType?: PenaltyType | 'PICK_TWO' | 'PICK_THREE'
  playerElo?: number
  botDifficulty?: BotTier
}

type BotIdentity = 'kofi' | 'amaka' | 'tunde'

/** Resolve the difficulty tier: explicit override wins, else infer from bot name. */
function resolveDifficulty(botName: string, botDifficulty?: BotTier): BotTier {
  if (botDifficulty) return botDifficulty
  const normalized = (botName || '').toLowerCase()
  if (normalized.includes('kofi')) return 'chill'
  if (normalized.includes('amaka')) return 'sharp'
  if (normalized.includes('tunde')) return 'ruthless'
  return 'sharp'
}

/** Resolve the bot identity (base personality) from the bot name. */
function resolveIdentity(botName: string): 'kofi' | 'amaka' | 'tunde' {
  const normalized = (botName || '').toLowerCase()
  if (normalized.includes('amaka')) return 'amaka'
  if (normalized.includes('tunde')) return 'tunde'
  return 'kofi'
}

/** Blunder chance per difficulty tier (human error). */
function blunderChance(difficulty: BotTier): number {
  if (difficulty === 'chill') return 0.25
  if (difficulty === 'sharp') return 0.08
  return 0
}

/** Which card values are considered "attack cards" for the ruthless kill-shot. */
const ATTACK_VALUES = new Set([2, 5, 8, 14, 20])

/**
 * Heuristic score for ONE candidate playable card.
 * Blends Bot Identity (Kofi/Amaka/Tunde) with Difficulty Tier, plus a ±10%
 * "human unpredictability" noise so identical boards produce varied moves.
 */
function evaluateCardScore(
  card: WhotCard,
  ctx: Pick<BotAIContext, 'botName' | 'botHand' | 'topCard' | 'activeSuit' | 'opponentHandCount' | 'playerElo'>,
  identity: BotIdentity,
  difficulty: BotTier
): number {
  const value = Number(card.value)
  const isWild = card.suit === 'whot' || card.isWild || value === 20
  const handSize = ctx.botHand.length

  // Baseline: rank + suit-match bonus
  let score = value
  if (!isWild) {
    if (ctx.activeSuit && ctx.activeSuit !== 'whot' && card.suit === ctx.activeSuit) {
      score += 6
    } else if (ctx.topCard && (card.suit === ctx.topCard.suit || value === Number(ctx.topCard.value))) {
      score += 3
    }
  }

  /* ---- Bot Identity (Base Behavior) ----------------------------------- */

  // KOFI — The Hand Manager: dump high cards early, consolidate suits, hoard Whot.
  if (identity === 'kofi') {
    if (value >= 7 && value <= 14) score += value * 0.8
    if (value === 13 || value === 14) score += 6
    // Suit consolidation: playing the suit we hold the most of keeps the hand tidy.
    const counts: Partial<Record<Suit, number>> = {}
    for (const c of ctx.botHand) {
      if (c.suit && c.suit !== 'whot') counts[c.suit] = (counts[c.suit] || 0) + 1
    }
    const mostCommon: Suit | null = (
      (Object.keys(counts) as Suit[]).sort((a, b) => (counts[b] || 0) - (counts[a] || 0))[0] ?? null
    )
    if (!isWild && mostCommon && card.suit === mostCommon) score += 5
    // Save Whot until absolutely necessary (small hand or nothing else playable).
    if (isWild) score -= handSize <= 3 ? 8 : 60
  }

  // AMAKA — The Trap Setter: hoard 2/5, wait until the opponent is low, then launch.
  if (identity === 'amaka') {
    if (value === 2 || value === 5) {
      if (ctx.opponentHandCount <= 2) score += 90
      else if (ctx.opponentHandCount <= 3) score += 40
      else score -= 60
    } else if (!isWild) {
      score += 4 // prefers dumping neutral/flexible cards while saving traps
    }
  }

  // TUNDE — The Aggressor: chain Hold On, spam Suspension, drop Whot early.
  if (identity === 'tunde') {
    if (value === 1) score += 18
    else if (value === 8) score += 14
    else if (value === 14) score += 10
    if (isWild) score += handSize > 3 ? 16 : 4
  }

  /* ---- Difficulty Tier (Multiplier) ------------------------------------ */
  if (difficulty === 'chill') score *= 0.9
  else if (difficulty === 'sharp') score *= 1.0
  else if (difficulty === 'ruthless') score *= 1.15

  /* ---- Ruthless kill-shot: +100 on attacks when opponent is at <= 2 cards -- */
  if (difficulty === 'ruthless' && ctx.opponentHandCount <= 2 && ATTACK_VALUES.has(value)) {
    score += 100
  }

  /* ---- ELO-informed aggression (subtle, keeps bot relevant at high ratings) -- */
  const eloFactor = ((ctx.playerElo ?? 1200) - 1200) / 400 // ±~1 around 800..1600
  score += eloFactor * (identity === 'tunde' || difficulty === 'ruthless' ? 3 : 1)

  /* ---- Human unpredictability: ±10% noise ------------------------------ */
  score *= 0.9 + Math.random() * 0.2

  return score
}

/** Attach a best-suit choice when the picked card is a Whot 20/wild. */
function withNamedSuit(card: WhotCard, botHand: WhotCard[]): { card: WhotCard; namedSuit?: Suit } {
  if (card.value === 20 || card.suit === 'whot' || card.isWild) {
    return { card, namedSuit: selectBestSuitForHand(botHand) }
  }
  return { card }
}

function selectBestSuitForHand(hand: WhotCard[]): Suit {
  const suits: Suit[] = ['circles', 'triangles', 'crosses', 'squares', 'stars']
  const counts: Record<Suit, number> = { circles: 0, triangles: 0, crosses: 0, squares: 0, stars: 0, whot: 0 }
  for (const c of hand) {
    if (c.suit && c.suit !== 'whot') {
      counts[c.suit] = (counts[c.suit] || 0) + 1
    }
  }
  suits.sort((a, b) => counts[b] - counts[a])
  return suits[0]
}

export function selectBotCard(ctx: BotAIContext): { card: WhotCard; namedSuit?: Suit } | null {
  const {
    botName,
    botHand,
    topCard,
    activeSuit,
    pendingPenalty = 0,
    penaltyType = null,
    botDifficulty,
  } = ctx

  if (!botHand.length || !topCard) return null

  // Stacking & Counter Engine:
  // If there is an active penalty, ONLY a matching Pick 2 or Pick 3 card can counter and stack!
  if (pendingPenalty > 0 && penaltyType) {
    const isPickTwo = penaltyType === 'two' || penaltyType === 'PICK_TWO'
    const isPickThree = penaltyType === 'three' || penaltyType === 'PICK_THREE'
    const counterCard = botHand.find((c) =>
      (isPickTwo && c.value === 2) || (isPickThree && c.value === 5)
    )
    if (counterCard) {
      return { card: counterCard }
    }
    // Cannot counter, must take penalty from market
    return null
  }

  // Check playability using card.value & card.suit
  const isPlayable = (card: WhotCard): boolean => {
    if (card.value === 20 || card.suit === 'whot' || card.isWild) return true
    if (activeSuit && activeSuit !== 'whot') {
      return card.suit === activeSuit || card.value === 20 || card.isWild
    }
    return card.suit === topCard.suit || card.value === topCard.value
  }

  const playable = botHand.filter(isPlayable)
  if (!playable.length) return null

  // Resolve difficulty (explicit override > name inference > sharp default)
  const difficulty = resolveDifficulty(botName, botDifficulty)
  const identity = resolveIdentity(botName)

  // Human error: sometimes the bot just plays a random LEGAL card.
  if (Math.random() < blunderChance(difficulty)) {
    const randomCard = playable[Math.floor(Math.random() * playable.length)]
    return withNamedSuit(randomCard, botHand)
  }

  // Score every playable card and pick the heuristic winner.
  let best: WhotCard = playable[0]
  let bestScore = -Infinity
  for (const card of playable) {
    const score = evaluateCardScore(card, ctx, identity, difficulty)
    if (score > bestScore) {
      bestScore = score
      best = card
    }
  }

  return withNamedSuit(best, botHand)
}