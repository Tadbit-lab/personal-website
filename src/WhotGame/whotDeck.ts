export type Suit = 'circles' | 'crosses' | 'squares' | 'triangles' | 'stars' | 'whot'

export type BotTier = 'chill' | 'sharp' | 'ruthless'

export type GameMode = 'standard' | 'brutality'

export interface Card {
  id: string
  suit: Suit
  value: number
  label: string
  isAction: boolean
  isWild: boolean
}

export interface Player {
  id: string
  name: string
  isHuman: boolean
  email?: string
  photoURL?: string | null
  avatarId?: string
  avatarStyle?: 'preset' | 'dicebear'
  avatarFrameId?: string
  titleId?: string | null
  badgeId?: string | null
  cardBackId?: string
  tableThemeId?: string
  showcaseBadgeIds?: string[]
  rating?: number
  hand: Card[]
  calledLastCard: boolean
  botTier: BotTier
}

export type PenaltyType = 'two' | 'three' | null

export interface PendingPlay {
  playerIndex: number
  card: Card
  namedSuit: Suit | null
  wasLegal: boolean
  timestamp: number
  previousTopDiscard: Card | null
  previousActiveSuit: Suit | null
  previousPendingPenalty: number
  previousPenaltyType: PenaltyType
}

export interface BannerNotification {
  text: string
  type: 'penalty' | 'success' | 'info'
}

export interface GameState {
  mode: GameMode
  deck: Card[]
  discardPile: Card[]
  players: Player[]
  currentTurnIndex: number
  activeSuit: Suit | null
  pendingPenalty: number
  penaltyType: PenaltyType
  hasDrawnThisTurn: boolean
  status: 'setup' | 'playing' | 'suit-picking' | 'challenge-window' | 'game-over'
  winner: Player | null
  turnLog: string[]
  awaitingSuitPickPlayerIndex: number | null
  pendingPlay: PendingPlay | null
  bannerMessage: BannerNotification | null
}

const ACTION_VALUES: Record<number, string> = {
  1: 'HOLD ON',
  2: 'PICK TWO',
  5: 'PICK THREE',
  8: 'SUSPENSION',
  14: 'GENERAL MARKET',
  20: 'WHOT',
}

/** Exact 54-card Whot deck composition */
export function createDeck(): Card[] {
  const cards: Card[] = []
  let idCounter = 1

  // Circles (12 cards)
  const circlesRanks = [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14]
  for (const val of circlesRanks) {
    cards.push({
      id: `c-${val}-${idCounter++}`,
      suit: 'circles',
      value: val,
      label: ACTION_VALUES[val] || `${val}`,
      isAction: val === 1 || val === 2 || val === 5 || val === 8 || val === 14,
      isWild: false,
    })
  }

  // Triangles (12 cards)
  const trianglesRanks = [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14]
  for (const val of trianglesRanks) {
    cards.push({
      id: `t-${val}-${idCounter++}`,
      suit: 'triangles',
      value: val,
      label: ACTION_VALUES[val] || `${val}`,
      isAction: val === 1 || val === 2 || val === 5 || val === 8 || val === 14,
      isWild: false,
    })
  }

  // Crosses (9 cards)
  const crossesRanks = [1, 2, 3, 5, 7, 10, 11, 13, 14]
  for (const val of crossesRanks) {
    cards.push({
      id: `x-${val}-${idCounter++}`,
      suit: 'crosses',
      value: val,
      label: ACTION_VALUES[val] || `${val}`,
      isAction: val === 1 || val === 2 || val === 5 || val === 8 || val === 14,
      isWild: false,
    })
  }

  // Squares (9 cards)
  const squaresRanks = [1, 2, 3, 5, 7, 10, 11, 13, 14]
  for (const val of squaresRanks) {
    cards.push({
      id: `s-${val}-${idCounter++}`,
      suit: 'squares',
      value: val,
      label: ACTION_VALUES[val] || `${val}`,
      isAction: val === 1 || val === 2 || val === 5 || val === 8 || val === 14,
      isWild: false,
    })
  }

  // Stars (7 cards)
  const starsRanks = [1, 2, 3, 4, 5, 7, 8]
  for (const val of starsRanks) {
    cards.push({
      id: `st-${val}-${idCounter++}`,
      suit: 'stars',
      value: val,
      label: ACTION_VALUES[val] || `${val}`,
      isAction: val === 1 || val === 2 || val === 5 || val === 8 || val === 14,
      isWild: false,
    })
  }

  // 5 Whot (20) Wild cards
  for (let i = 1; i <= 5; i++) {
    cards.push({
      id: `w-20-${idCounter++}`,
      suit: 'whot',
      value: 20,
      label: 'WHOT',
      isAction: true,
      isWild: true,
    })
  }

  return cards
}

/** Cryptographically secure unpredictable Fisher-Yates shuffle */
export function shuffleDeck(cards: Card[]): Card[] {
  const arr = [...cards]
  for (let i = arr.length - 1; i > 0; i--) {
    const buffer = new Uint32Array(1)
    crypto.getRandomValues(buffer)
    const j = Number(BigInt(buffer[0]) % BigInt(i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/** Check if card is a valid legal play according to Whot rules */
export function isValidPlay(
  card: Card,
  topDiscard: Card | null,
  activeSuit: Suit | null,
  pendingPenalty: number,
  penaltyType: PenaltyType = null
): boolean {
  if (!topDiscard) return true

  const cardNumber = Number((card as Card & { number?: unknown }).number ?? card.value)
  const topCardNumber = Number((topDiscard as Card & { number?: unknown }).number ?? topDiscard.value)
  const cardShape = String((card as Card & { shape?: unknown }).shape ?? card.suit).toLowerCase()
  const topCardShape = String((topDiscard as Card & { shape?: unknown }).shape ?? topDiscard.suit).toLowerCase()
  const requestedShape = activeSuit ? String(activeSuit).toLowerCase() : null

  // 1. If there is an active stacked penalty (e.g. from 2 or 5), only matching penalty card can counter
  if (pendingPenalty > 0 && penaltyType) {
    if ((penaltyType === 'two' || (penaltyType as string) === 'PICK_TWO') && cardNumber === 2) return true
    if ((penaltyType === 'three' || (penaltyType as string) === 'PICK_THREE') && cardNumber === 5) return true
    return false
  }

  // 2. Whot (20) wildcard can be played on any card when no penalty is pending
  if (card.isWild || cardNumber === 20 || cardShape === 'whot') return true

  // 3. If a shape was called from Whot 20, card must match that shape or be another 20
  if (requestedShape && requestedShape !== 'whot') {
    return cardShape === requestedShape || cardNumber === 20 || card.isWild
  }

  // 4. Normal matching: suit or value
  return cardShape === topCardShape || cardNumber === topCardNumber
}

/** Alias for backward compatibility */
export const isCardPlayable = isValidPlay

/** Check if any card in hand is playable */
export function hasPlayableCard(
  hand: Card[],
  topDiscard: Card | null,
  activeSuit: Suit | null,
  pendingPenalty: number,
  penaltyType: PenaltyType
): boolean {
  return hand.some((c) => isValidPlay(c, topDiscard, activeSuit, pendingPenalty, penaltyType))
}

/** Initialize a fresh game */
export function initGame(
  mode: GameMode = 'standard',
  botTiers: Record<string, BotTier> = {
    Kofi: 'chill',
    Amaka: 'sharp',
    Tunde: 'ruthless',
  },
  startingIndex = 0
): GameState {
  let deck = shuffleDeck(createDeck())
  const playerNames = ['You', 'Kofi', 'Amaka', 'Tunde']
  const players: Player[] = playerNames.map((name, idx) => ({
    id: `player-${idx}`,
    name,
    isHuman: idx === 0,
    hand: [],
    calledLastCard: false,
    botTier: idx === 0 ? 'chill' : botTiers[name] || 'chill',
  }))

  // Deal 6 cards to each player
  for (let round = 0; round < 6; round++) {
    for (const player of players) {
      if (deck.length > 0) {
        player.hand.push(deck.pop()!)
      }
    }
  }

  // Flip top card for discard pile (avoid wild 20 or re-pick if 20)
  let firstDiscard = deck.pop()!
  while (firstDiscard.isWild && deck.length > 0) {
    deck.unshift(firstDiscard)
    deck = shuffleDeck(deck)
    firstDiscard = deck.pop()!
  }

  const discardPile = [firstDiscard]
  const state: GameState = {
    mode,
    deck,
    discardPile,
    players,
    currentTurnIndex: ((startingIndex % players.length) + players.length) % players.length,
    activeSuit: null,
    pendingPenalty: 0,
    penaltyType: null,
    hasDrawnThisTurn: false,
    status: 'playing',
    winner: null,
    turnLog: [`Game started (${mode.toUpperCase()} MODE). First card is ${firstDiscard.value} of ${firstDiscard.suit.toUpperCase()}.`],
    awaitingSuitPickPlayerIndex: null,
    pendingPlay: null,
    bannerMessage: null,
  }

  // If first discard is an action card, apply initial effect
  applyInitialCardEffect(state, firstDiscard)

  return state
}

/** Apply initial discard card effect on start */
function applyInitialCardEffect(state: GameState, card: Card): void {
  if (card.value === 2) {
    state.pendingPenalty = 2
    state.penaltyType = 'two'
    state.turnLog.push(`Start card is PICK TWO! Player ${state.players[state.currentTurnIndex].name} must play 2 or draw 2.`)
  } else if (card.value === 5) {
    state.pendingPenalty = 3
    state.penaltyType = 'three'
    state.turnLog.push(`Start card is PICK THREE! Player ${state.players[state.currentTurnIndex].name} must play 5 or draw 3.`)
  } else if (card.value === 8) {
    const skippedPlayers = card.suit === 'stars' ? 2 : 1
    state.currentTurnIndex = (state.currentTurnIndex + skippedPlayers) % state.players.length
    state.turnLog.push(`Start card is SUSPENSION! ${skippedPlayers === 2 ? 'Two turns were skipped.' : 'One turn was skipped.'} Next up: ${state.players[state.currentTurnIndex].name}.`)
  } else if (card.value === 14) {
    drawGeneralMarket(state, -1)
    state.turnLog.push(`Start card is GENERAL MARKET! All players drew 1 card.`)
  }
}

/** Reshuffle discards into deck if stock empty with crypto shuffle */
export function ensureDeckHasCards(state: GameState, countNeeded = 1): void {
  if (state.deck.length >= countNeeded) return
  if (state.discardPile.length <= 1) return

  const top = state.discardPile.pop()!
  const toReshuffle = shuffleDeck(state.discardPile)
  state.deck = [...toReshuffle, ...state.deck]
  state.discardPile = [top]
  state.turnLog.push('Deck replenished & crypto-shuffled from discard pile.')
}

/** General Market: all players except excludedIndex draw 1 card */
export function drawGeneralMarket(state: GameState, excludedPlayerIndex: number): void {
  for (let i = 0; i < state.players.length; i++) {
    if (i !== excludedPlayerIndex) {
      ensureDeckHasCards(state, 1)
      if (state.deck.length > 0) {
        state.players[i].hand.push(state.deck.pop()!)
        if (state.players[i].hand.length > 1) {
          state.players[i].calledLastCard = false
        }
      }
    }
  }
}

/** Resolve a card that has already been removed from its hand and added to discards. */
export function resolveCommittedPlay(state: GameState, play: PendingPlay): Player | null {
  const { playerIndex, card, namedSuit } = play
  const player = state.players[playerIndex]

  player.calledLastCard = false
  state.hasDrawnThisTurn = false
  state.pendingPlay = null
  state.status = 'playing'

  if (player.hand.length === 0) {
    state.status = 'game-over'
    state.winner = player
    state.turnLog.push(`Winner: ${player.name} played their last card and won the match!`)
    return player
  }

  if (card.value === 1) {
    state.activeSuit = null
    state.turnLog.push(`Action: ${player.name} played Hold On (1). Plays again immediately.`)
    return null
  }

  if (card.value === 2) {
    state.activeSuit = null
    state.pendingPenalty += 2
    state.penaltyType = 'two'
    state.turnLog.push(`Action: ${player.name} played Pick Two (2). Pending penalty is ${state.pendingPenalty}.`)
  } else if (card.value === 5) {
    state.activeSuit = null
    state.pendingPenalty += 3
    state.penaltyType = 'three'
    state.turnLog.push(`Action: ${player.name} played Pick Three (5). Pending penalty is ${state.pendingPenalty}.`)
  } else if (card.value === 8) {
    state.activeSuit = null
    const skippedPlayers = card.suit === 'stars' ? 2 : 1
    const nextPlayerIndex = (playerIndex + 1) % state.players.length
    const skippedNames = Array.from({ length: skippedPlayers }, (_, offset) => state.players[(playerIndex + offset + 1) % state.players.length].name)
    state.turnLog.push(`Action: ${player.name} played ${card.suit === 'stars' ? 'Star ' : ''}Suspension (8). ${skippedNames.join(' and ')} ${skippedPlayers === 1 ? 'is' : 'are'} suspended.`)
    state.currentTurnIndex = (playerIndex + skippedPlayers + 1) % state.players.length
    return null
  } else if (card.value === 14) {
    state.activeSuit = null
    drawGeneralMarket(state, playerIndex)
    state.turnLog.push(`Action: ${player.name} played General Market (14). All other players drew 1 card.`)
  } else if (card.value === 20 || card.isWild) {
    if (namedSuit) {
      state.activeSuit = namedSuit
      state.turnLog.push(`Action: ${player.name} played Whot (20) and called shape: ${namedSuit.toUpperCase()}.`)
    }
  } else {
    state.activeSuit = null
  }

  state.currentTurnIndex = (playerIndex + 1) % state.players.length
  return null
}

/** Draw using the bots-mode market and penalty rules. */
export function resolveTurnDraw(state: GameState, playerIndex: number, passAfterSingleDraw = true): number {
  const player = state.players[playerIndex]
  const isPenaltyDraw = state.pendingPenalty > 0
  const drawCount = isPenaltyDraw ? state.pendingPenalty : 1
  ensureDeckHasCards(state, drawCount)
  let drawn = 0

  for (let index = 0; index < drawCount && state.deck.length > 0; index += 1) {
    player.hand.push(state.deck.pop()!)
    drawn += 1
  }
  player.calledLastCard = false

  if (isPenaltyDraw) {
    state.turnLog.push(`${player.name} drew ${drawCount} penalty cards from Market.`)
    state.pendingPenalty = 0
    state.penaltyType = null
    state.hasDrawnThisTurn = false
    state.currentTurnIndex = (playerIndex + 1) % state.players.length
  } else if (passAfterSingleDraw) {
    state.turnLog.push(`${player.name} drew 1 card from Market.`)
    state.hasDrawnThisTurn = false
    state.currentTurnIndex = (playerIndex + 1) % state.players.length
  } else {
    state.turnLog.push(`${player.name} drew 1 card from Market. Play a card or Pass.`)
    state.hasDrawnThisTurn = true
  }

  return drawn
}

/**
 * Calculate card point value according to traditional Nigerian Whot rules:
 * - Circle, Triangle, Cross, Square = Face value.
 * - Star suit = DOUBLE face value (Star 1 = 2 pts, Star 8 = 16 pts).
 * - Whot (20) = 20 points.
 */
export function calculateCardPoints(card: { value: number; suit?: string; isWild?: boolean }): number {
  if (card.isWild || card.value === 20 || String(card.suit).toLowerCase() === 'whot') {
    return 20
  }
  const suit = String(card.suit || '').toLowerCase()
  if (suit === 'stars' || suit === 'star') {
    return card.value * 2
  }
  return card.value
}

export function calculateHandPoints(hand: Array<{ value: number; suit?: string; isWild?: boolean }>): number {
  return hand.reduce((total, card) => total + calculateCardPoints(card), 0)
}

export function resolvePassTurn(state: GameState, playerIndex: number): void {
  state.turnLog.push(`${state.players[playerIndex].name} passed their turn.`)
  state.hasDrawnThisTurn = false
  state.currentTurnIndex = (playerIndex + 1) % state.players.length
}

export function applyLastCardPenalty(state: GameState, playerIndex: number): number {
  const player = state.players[playerIndex]
  if (player.hand.length !== 2 || player.calledLastCard) return 0
  ensureDeckHasCards(state, 2)
  let drawn = 0
  for (let index = 0; index < 2 && state.deck.length > 0; index += 1) {
    player.hand.push(state.deck.pop()!)
    drawn += 1
  }
  if (drawn === 0) return 0
  player.calledLastCard = false
  state.turnLog.push(`Penalty: ${player.name} forgot to call Last Card. Penalized with ${drawn} card${drawn === 1 ? '' : 's'} from Market.`)
  return drawn
}

/** Apply penalty for illegal play in Brutality mode */
export function applyPickupPenalty(
  state: GameState,
  offenderIndex: number,
  illegalCard: Card,
  previousTopDiscard: Card | null
): number {
  const offender = state.players[offenderIndex]
  // Return illegal card to offender
  offender.hand.push(illegalCard)

  // Offender picks up entire discard pile
  const pickedUpCount = state.discardPile.length
  offender.hand.push(...state.discardPile)
  state.discardPile = []

  // If previous top card existed, restore it as discard pile, or draw one from deck
  if (previousTopDiscard) {
    state.discardPile.push(previousTopDiscard)
  } else {
    ensureDeckHasCards(state, 1)
    if (state.deck.length > 0) {
      state.discardPile.push(state.deck.pop()!)
    }
  }

  offender.calledLastCard = false
  return pickedUpCount + 1
}

/** Resolve challenge outcome in Brutality mode */
export function resolveChallenge(
  state: GameState,
  challengerIndex: number
): { wasIllegal: boolean; message: string } {
  if (!state.pendingPlay) {
    return { wasIllegal: false, message: 'No pending play to challenge.' }
  }

  const { playerIndex: offenderIndex, card, wasLegal, previousTopDiscard } = state.pendingPlay
  const offender = state.players[offenderIndex]
  const challenger = state.players[challengerIndex]

  if (!wasLegal) {
    // Illegal play detected!
    const pickedCount = applyPickupPenalty(state, offenderIndex, card, previousTopDiscard)
    const text = `ILLEGAL PLAY — ${offender.name} picked up ${pickedCount} cards!`
    state.bannerMessage = { text, type: 'penalty' }
    state.turnLog.push(`Challenge Succeeded: ${text}`)

    // Turn passes to player after offender
    state.currentTurnIndex = (offenderIndex + 1) % state.players.length
    state.pendingPlay = null
    state.status = 'playing'
    return { wasIllegal: true, message: text }
  } else {
    // False challenge penalty: challenger draws 2 cards
    ensureDeckHasCards(state, 2)
    const drew: Card[] = []
    for (let i = 0; i < 2; i++) {
      if (state.deck.length > 0) drew.push(state.deck.pop()!)
    }
    challenger.hand.push(...drew)
    challenger.calledLastCard = false

    const text = `FALSE CHALLENGE — ${challenger.name} drew 2 cards penalty!`
    state.bannerMessage = { text, type: 'info' }
    state.turnLog.push(`Failed Challenge: ${text}`)

    return { wasIllegal: false, message: text }
  }
}

/** AI card selection based on bot difficulty tiers */
export function selectBotCard(
  bot: Player,
  topDiscard: Card | null,
  activeSuit: Suit | null,
  pendingPenalty: number,
  penaltyType: PenaltyType,
  allPlayers: Player[]
): { card: Card | null; namedSuit: Suit | null } {
  // Find all legal plays
  const legalCards = bot.hand.filter((c) =>
    isValidPlay(c, topDiscard, activeSuit, pendingPenalty, penaltyType)
  )

  if (legalCards.length === 0) {
    return { card: null, namedSuit: null }
  }

  // Stacking / Counter Engine:
  // If bot is under active penalty, counter immediately with matching penalty card
  if (pendingPenalty > 0 && penaltyType) {
    const counter = legalCards.find((c) =>
      ((penaltyType === 'two' || (penaltyType as string) === 'PICK_TWO') && c.value === 2) ||
      ((penaltyType === 'three' || (penaltyType as string) === 'PICK_THREE') && c.value === 5)
    )
    if (counter) {
      return { card: counter, namedSuit: null }
    }
  }

  const opponentLowOnCards = allPlayers.some((p) => p.id !== bot.id && p.hand.length <= 2)

  let chosenCard: Card = legalCards[0]

  const personality = bot.name.trim().toLowerCase()
  if (personality === 'kofi' || bot.botTier === 'chill') {
    // Chill: Pick random valid card
    const buffer = new Uint32Array(1)
    crypto.getRandomValues(buffer)
    const idx = Number(BigInt(buffer[0]) % BigInt(legalCards.length))
    chosenCard = legalCards[idx]
    if (personality === 'kofi') {
      const highCards = legalCards.filter((card) => !card.isAction && card.value >= 7)
      if (highCards.length) chosenCard = highCards.sort((a, b) => b.value - a.value)[0]
    }
  } else if (personality === 'amaka' || bot.botTier === 'sharp') {
    // Sharp:
    // 1. If someone low on cards, play 2s or 5s
    const attackCard = legalCards.find((c) => c.value === 2 || c.value === 5)
    if (opponentLowOnCards && attackCard) {
      chosenCard = attackCard
    } else {
      // Amaka preserves penalty cards; otherwise she prioritizes flexible matching cards.
      const nonWilds = legalCards.filter((c) => !c.isWild && c.value !== 1 && !(personality === 'amaka' && [2, 5, 14].includes(c.value)))
      if (nonWilds.length > 0) {
        nonWilds.sort((a, b) => (b.suit === activeSuit ? 1 : 0) - (a.suit === activeSuit ? 1 : 0) || b.value - a.value)
        chosenCard = nonWilds[0]
      } else if (personality === 'amaka' && legalCards.some((card) => ![2, 5, 14].includes(card.value) && !card.isWild)) {
        chosenCard = legalCards.filter((card) => ![2, 5, 14].includes(card.value) && !card.isWild).sort((a, b) => b.value - a.value)[0]
      } else {
        chosenCard = legalCards[0]
      }
    }
  } else if (personality === 'tunde' || bot.botTier === 'ruthless') {
    const earlyWhot = legalCards.find((card) => card.isWild || card.value === 20)
    if (personality === 'tunde' && bot.hand.length > 3 && earlyWhot) {
      chosenCard = earlyWhot
    } else {
      const winningAction = legalCards.find((card) => card.value === 8 || card.value === 1 || card.isWild)
      if (bot.hand.length <= 2 && winningAction) {
        chosenCard = winningAction
      } else if (opponentLowOnCards) {
        const ambush = legalCards.find((card) => card.value === 2 || card.value === 5 || card.value === 14)
        if (ambush) {
          chosenCard = ambush
        } else {
          legalCards.sort((a, b) => b.value - a.value)
          chosenCard = legalCards[0]
        }
      } else {
        const nonActions = legalCards.filter((card) => !card.isAction)
        if (nonActions.length > 0) {
          nonActions.sort((a, b) => b.value - a.value)
          chosenCard = nonActions[0]
        } else {
          legalCards.sort((a, b) => b.value - a.value)
          chosenCard = legalCards[0]
        }
      }
    }
  }

  // Pick optimal suit if Wild 20 chosen
  let namedSuit: Suit | null = null
  if (chosenCard.isWild || chosenCard.value === 20) {
    const suitCounts: Record<string, number> = {}
    for (const c of bot.hand) {
      if (c.id !== chosenCard.id && c.suit !== 'whot') {
        suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1
      }
    }
    const suits: Suit[] = ['circles', 'crosses', 'squares', 'triangles', 'stars']
    namedSuit = suits.reduce((best, s) =>
      (suitCounts[s] || 0) > (suitCounts[best] || 0) ? s : best
    , 'circles')
  }

  return { card: chosenCard, namedSuit }
}

/** Check if bot should challenge a play in Brutality mode */
export function botShouldChallenge(bot: Player, wasLegal: boolean): boolean {
  const buffer = new Uint32Array(1)
  crypto.getRandomValues(buffer)
  const roll = Number(BigInt(buffer[0]) % 100n) // 0-99

  if (!wasLegal) {
    // If play was illegal, bots detect it with probability based on tier
    if (bot.botTier === 'ruthless') return roll < 95 // 95% catch rate
    if (bot.botTier === 'sharp') return roll < 80    // 80% catch rate
    return roll < 45                                 // 45% catch rate
  } else {
    // If play was legal, bots may make rare false accusations
    if (bot.botTier === 'chill') return roll < 8    // 8% false challenge
    if (bot.botTier === 'sharp') return roll < 3    // 3% false challenge
    return false                                     // 0% false challenge for Ruthless
  }
}
