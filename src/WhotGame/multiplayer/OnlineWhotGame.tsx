import MatchSummaryModal from './MatchSummaryModal';
import EvalBar from './EvalBar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  applyLastCardPenalty,
  createDeck,
  isValidPlay,
  resolveCommittedPlay,
  resolvePassTurn,
  resolveTurnDraw,
  calculateHandPoints,
  type Card,
  type GameState,
  type PendingPlay,
  type Player,
  type Suit,
} from '../whotDeck'
import GameControls from '../GameControls'
import Hand from '../Hand'
import OpponentBar from '../OpponentBar'
import RulesModal from '../RulesModal'
import SuitPicker from '../SuitPicker'
import TableCenter from '../TableCenter'
import ChatDrawer from '../ChatDrawer'
import {
  playCardSlap,
  playCardDraw,
  playTurnChime,
  startHeartbeat,
  stopHeartbeat,
  playPenaltyHit,
  playWhot,
  playWin,
  isMuted,
  toggleMute,
} from '../audio/soundEngine'
import { Volume2, VolumeX } from 'lucide-react'
import PlayerIdentityBadge, { getRankTierFromRating } from '../PlayerIdentityBadge'
import useLiveUserRating from '../useLiveUserRating'
import { isPickableBadgeId } from '../badges/badgeCatalog'
import EmoteWheel, { EmoteGlyph, type EmoteId } from './EmoteWheel'
import { useAuth } from '../../auth/AuthContext'
import { gameSocket, type GameEndedPayload, type GameStatePayload, type MatchFoundPayload, type NetworkCard, type RoomPlayer } from './GameSocket'
import LiquidReveal from '../naija-felt/LiquidReveal'
import '../whot.css'
import './onlineWhot.css'

interface OnlineWhotGameProps {
  matchData: MatchFoundPayload
  localPlayerName: string
  localPlayerUid: string
  localPlayerIsAdmin: boolean
  onLeave: () => void
}

function placeholderCard(id: string, index = 0): Card {
  const card = createDeck()[index % 54]
  return { ...card, id }
}

function fromNetworkCard(card: NetworkCard): Card {
  const value = Number(card.value ?? card.number)
  const suit = String(card.suit ?? card.shape ?? '').toLowerCase()
  const validSuits: Suit[] = ['circles', 'crosses', 'squares', 'triangles', 'stars', 'whot']
  if (!Number.isFinite(value) || !validSuits.includes(suit as Suit)) {
    throw new Error('Received an invalid card from the game server.')
  }
  return {
    id: card.id,
    suit: suit as Suit,
    value,
    label: card.label ?? (value === 20 ? 'WHOT' : String(value)),
    isAction: Boolean(card.isAction),
    isWild: Boolean(card.isWild) || value === 20,
  }
}

function stateFromSnapshot(
  snapshot: GameStatePayload | undefined,
  match: MatchFoundPayload,
  localPlayerUid: string,
  localHand: Card[],
  previous?: GameState,
): GameState {
  const roomPlayers = snapshot?.players ?? match.players
  const handCounts = snapshot?.handCounts ?? {}
  const players: Player[] = roomPlayers.map((roomPlayer) => {
    const count = Math.max(0, handCounts[roomPlayer.uid] ?? (roomPlayer.uid === localPlayerUid
      ? localHand.length
      : match.settings?.startingHandSize ?? 0))
    return {
      id: roomPlayer.uid,
      name: roomPlayer.name,
      isHuman: !roomPlayer.isBot,
      photoURL: roomPlayer.photoURL,
      avatarId: roomPlayer.avatarId,
      avatarStyle: roomPlayer.avatarStyle,
      avatarFrameId: roomPlayer.avatarFrameId,
      titleId: roomPlayer.titleId,
      badgeId: roomPlayer.badgeId,
      cardBackId: roomPlayer.cardBackId,
      tableThemeId: roomPlayer.tableThemeId,
      showcaseBadgeIds: roomPlayer.showcaseBadgeIds,
      rating: roomPlayer.rating,
      hand: roomPlayer.uid === localPlayerUid
        ? localHand
        : Array.from({ length: count }, (_, index) => placeholderCard(`hidden-${roomPlayer.uid}-${index}`, index)),
      calledLastCard: Boolean(roomPlayer.calledLastCard),
      botTier: roomPlayer.isBot ? 'sharp' : 'chill',
    }
  })
  const discard = snapshot?.discardPile?.map(fromNetworkCard)
    ?? (snapshot?.discardTop ? [fromNetworkCard(snapshot.discardTop)] : match.discardTop ? [fromNetworkCard(match.discardTop)] : [])
  const discardPile = discard.length ? discard : [placeholderCard('waiting-discard')]
  const marketCount = Math.max(0, snapshot?.marketCount ?? match.marketCount ?? 0)
  const marketCards = createDeck()
  const deck = Array.from({ length: marketCount }, (_, index) => ({
    ...marketCards[index % marketCards.length],
    id: `market-${index}-${marketCards[index % marketCards.length].id}`,
  }))
  const currentTurnUid = snapshot?.currentTurnUid
    ?? match.startingPlayerUid
    ?? players[match.startingPlayerIndex ?? 0]?.id
    ?? ''
  const winner = players.find((player) => player.id === snapshot?.winnerUid) ?? null

  return {
    mode: 'standard',
    deck,
    discardPile,
    players,
    currentTurnIndex: Math.max(0, players.findIndex((player) => player.id === currentTurnUid)),
    activeSuit: snapshot?.activeSuit ? String(snapshot.activeSuit).toLowerCase() as Suit : null,
    pendingPenalty: typeof snapshot?.pendingPenalty === 'object' && snapshot?.pendingPenalty !== null
      ? ((snapshot as any)?.pendingPenaltyChain?.count ?? (snapshot as any)?.pendingPenalty ?? 0)
      : (snapshot?.pendingPenalty ?? 0),
    penaltyType: typeof snapshot?.pendingPenalty === 'object' && snapshot?.pendingPenalty !== null
      ? ((snapshot as any)?.pendingPenaltyChain?.type === 'PICK_TWO' ? 'two' : (snapshot as any)?.pendingPenaltyChain?.type === 'PICK_THREE' ? 'three' : snapshot?.penaltyType ?? null)
      : (snapshot?.penaltyType ?? null),
    hasDrawnThisTurn: Boolean(snapshot?.hasDrawnThisTurn),
    status: snapshot?.status === 'ended' ? 'game-over' : 'playing',
    winner,
    turnLog: previous?.turnLog ?? [`Game started. ${roomPlayers.length} players are seated.`],
    awaitingSuitPickPlayerIndex: null,
    pendingPlay: null,
    bannerMessage: previous?.bannerMessage ?? null,
  }
}

function cloneGameState(state: GameState): GameState {
  return {
    ...state,
    deck: [...state.deck],
    discardPile: [...state.discardPile],
    players: state.players.map((player) => ({ ...player, hand: [...player.hand] })),
    turnLog: [...state.turnLog],
  }
}

function resolveOnlinePlay(state: GameState, playerIndex: number, card: Card, namedSuit: Suit | null): GameState {
  const nextState = cloneGameState(state)
  const player = nextState.players[playerIndex]
  let cardIndex = player.hand.findIndex((handCard) => handCard.id === card.id)
  if (cardIndex < 0) cardIndex = player.hand.findIndex((handCard) => handCard.id.startsWith('hidden-'))
  if (cardIndex < 0) return state
  if (applyLastCardPenalty(nextState, playerIndex) > 0) playPenaltyHit()
  const previousTopDiscard = nextState.discardPile[nextState.discardPile.length - 1] ?? null
  const previousActiveSuit = nextState.activeSuit
  const previousPendingPenalty = nextState.pendingPenalty
  const previousPenaltyType = nextState.penaltyType
  player.hand.splice(cardIndex, 1)
  player.calledLastCard = false
  nextState.discardPile.push(card)
  const play: PendingPlay = {
    playerIndex,
    card,
    namedSuit,
    wasLegal: true,
    timestamp: Date.now(),
    previousTopDiscard,
    previousActiveSuit,
    previousPendingPenalty,
    previousPenaltyType,
  }
  resolveCommittedPlay(nextState, play)
  return nextState
}

interface PendingOnlineMove {
  cardId: string
  rollbackState: GameState
  optimisticState: GameState
}

export default function OnlineWhotGame({
  matchData,
  localPlayerName,
  localPlayerUid,
  localPlayerIsAdmin,
  onLeave,
}: OnlineWhotGameProps) {
  const { profile } = useAuth()
  const userRating = useLiveUserRating(profile)
  const [gameState, setGameState] = useState<GameState>(() =>
    stateFromSnapshot(matchData.gameState, matchData, localPlayerUid, (matchData.hand ?? []).map(fromNetworkCard)),
  )
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const [pendingWildCard, setPendingWildCard] = useState<Card | null>(null)
  const [showRules, setShowRules] = useState(false)
  const [muted, setMuted] = useState(() => isMuted())
  const [notice, setNotice] = useState('')
  const [playedCount, setPlayedCount] = useState(matchData.gameState?.playedCount ?? 0)
  const [winnerUid, setWinnerUid] = useState<string | null>(matchData.gameState?.winnerUid ?? null)
  const [liveWinProbabilities, setLiveWinProbabilities] = useState<Record<string, number>>(
    () => matchData.gameState?.winProbabilities ?? {},
  )
  const [gameEndedData, setGameEndedData] = useState<GameEndedPayload | null>(null)
  const [emotes, setEmotes] = useState<Record<string, EmoteId>>({})
  const confirmedState = useRef(gameState)
  const pendingMoveRef = useRef<PendingOnlineMove | null>(null)
  const moveLockRef = useRef(false)
  const moveLockTimerRef = useRef<number | null>(null)
  const moveAckTimerRef = useRef<number | null>(null)
  const noticeTimerRef = useRef<number | null>(null)
  const emoteTimersRef = useRef(new Map<string, number>())
  const gameEndedSent = useRef(false)
  const gameSetup = useMemo<MatchFoundPayload>(() => ({
    roomId: matchData.roomId,
    players: matchData.players,
    startsFirst: matchData.startsFirst,
    startingPlayerUid: matchData.startingPlayerUid,
    startingPlayerIndex: matchData.startingPlayerIndex,
    settings: matchData.settings,
    discardTop: matchData.discardTop,
    marketCount: matchData.marketCount,
  }), [
    matchData.discardTop,
    matchData.marketCount,
    matchData.players,
    matchData.roomId,
    matchData.settings,
    matchData.startsFirst,
    matchData.startingPlayerIndex,
    matchData.startingPlayerUid,
  ])

  const localPlayerIndex = gameState.players.findIndex((player) => player.id === localPlayerUid)
  const localPlayer = gameState.players[localPlayerIndex]
  const localHand = localPlayer?.hand ?? []
  const wonMatch = gameState.status === 'game-over' && (winnerUid === localPlayerUid || localHand.length === 0)
  const isLocalTurn = gameState.status === 'playing'
    && gameState.players[gameState.currentTurnIndex]?.id === localPlayerUid
  const opponents = useMemo(
    () => gameState.players.filter((player) => player.id !== localPlayerUid),
    [gameState.players, localPlayerUid],
  )
  const topDiscard = gameState.discardPile[gameState.discardPile.length - 1] ?? null
  const currentTurnPlayer = gameState.players[gameState.currentTurnIndex]

  const prevLocalTurnRef = useRef<boolean>(false)
  useEffect(() => {
    if (isLocalTurn && !prevLocalTurnRef.current) {
      playTurnChime()
    }
    prevLocalTurnRef.current = isLocalTurn
  }, [isLocalTurn])

  useEffect(() => {
    if (gameState.status === 'playing') {
      const hasOneCard = gameState.players.some((p) => p.hand.length === 1)
      if (hasOneCard) {
        startHeartbeat()
      } else {
        stopHeartbeat()
      }
    } else {
      stopHeartbeat()
    }

    return () => {
      stopHeartbeat()
    }
  }, [gameState.players, gameState.status])

  useEffect(() => {
    const emoteTimers = emoteTimersRef.current
    return () => {
      if (moveLockTimerRef.current !== null) window.clearTimeout(moveLockTimerRef.current)
      if (moveAckTimerRef.current !== null) window.clearTimeout(moveAckTimerRef.current)
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current)
      emoteTimers.forEach((timer) => window.clearTimeout(timer))
      emoteTimers.clear()
    }
  }, [])

  const showNotice = useCallback((message: string) => {
    setNotice(message)
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 3000)
  }, [])

  const showPlayerEmote = useCallback((uid: string, emote: EmoteId) => {
    setEmotes((current) => ({ ...current, [uid]: emote }))
    const existing = emoteTimersRef.current.get(uid)
    if (existing !== undefined) window.clearTimeout(existing)
    const timer = window.setTimeout(() => {
      setEmotes((current) => {
        const next = { ...current }
        delete next[uid]
        return next
      })
      emoteTimersRef.current.delete(uid)
    }, 2400)
    emoteTimersRef.current.set(uid, timer)
  }, [])

  const sendEmote = (emote: EmoteId) => {
    showPlayerEmote(localPlayerUid, emote)
    gameSocket.sendEmote({ roomId: matchData.roomId, uid: localPlayerUid, emote })
  }

  useEffect(() => gameSocket.onOpponentEmote((payload) => {
    if (payload.roomId === matchData.roomId) showPlayerEmote(payload.uid, payload.emote)
  }), [matchData.roomId, showPlayerEmote])

  useEffect(() => {
    const applyHand = (cards: NetworkCard[]) => {
      const hand = cards.map(fromNetworkCard)
      const next = cloneGameState(confirmedState.current)
      const playerIndex = next.players.findIndex((player) => player.id === localPlayerUid)
      if (playerIndex < 0) return
      if (hand.length === 0 && next.players[playerIndex].hand.length > 0) return
      next.players[playerIndex].hand = hand
      confirmedState.current = next
      setGameState(next)
    }
    const offGameState = gameSocket.onGameState((snapshot) => {
      if (snapshot.roomId !== gameSetup.roomId) return
      setPlayedCount(snapshot.playedCount)
      if (snapshot.winProbabilities) {
        setLiveWinProbabilities(snapshot.winProbabilities)
      }
      if (snapshot.status === 'ended') {
        // Server marked the match ended. If it omitted a winner (e.g. the
        // WHOT-20 last-card flow), trust our own hand state: empty hand = we won.
        const localHasNoCards = confirmedState.current.players
          .find((player) => player.id === localPlayerUid)?.hand.length === 0
        const resolvedWinnerUid = snapshot.winnerUid || (localHasNoCards ? localPlayerUid : '')
        if (resolvedWinnerUid) setWinnerUid(resolvedWinnerUid)
        // Make sure the result reaches the server so the match is recorded
        // in history and ELO/stats are updated (dedup with gameEndedSent).
        if (!gameEndedSent.current && resolvedWinnerUid) {
          gameEndedSent.current = true
          gameSocket.gameOver({ roomId: gameSetup.roomId, winnerId: resolvedWinnerUid })
        }
      }
      const pendingMove = pendingMoveRef.current
      const acknowledgedMove = pendingMove && snapshot.discardTop?.id === pendingMove.cardId
        ? pendingMove
        : null
      const localHand = acknowledgedMove
        ? acknowledgedMove.optimisticState.players.find((player) => player.id === localPlayerUid)?.hand ?? []
        : confirmedState.current.players.find((player) => player.id === localPlayerUid)?.hand ?? []
      const next = stateFromSnapshot(snapshot, gameSetup, localPlayerUid, localHand, confirmedState.current)
      if (acknowledgedMove) {
        pendingMoveRef.current = null
        if (moveAckTimerRef.current !== null) window.clearTimeout(moveAckTimerRef.current)
        moveAckTimerRef.current = null
      }
      confirmedState.current = next
      setGameState(next)
    })
    const offInitialHand = gameSocket.onInitialHand((payload) => {
      if (payload.roomId === gameSetup.roomId) applyHand(payload.hand)
    })
    const offHandUpdate = gameSocket.onHandUpdate((payload) => {
      if (payload.roomId === gameSetup.roomId) applyHand(payload.hand)
    })
    const offPlayed = gameSocket.onOpponentPlayedCard((payload) => {
      if (payload.roomId !== gameSetup.roomId || !payload.card) return
      const card = fromNetworkCard(payload.card)
      setGameState((previous) => {
        const playerIndex = previous.players.findIndex((player) => player.id === payload.playerId)
        if (playerIndex < 0) return previous
        const next = resolveOnlinePlay(previous, playerIndex, card, (payload.requestedShape ?? payload.namedSuit ?? null) as Suit | null)
        if (Number.isInteger(payload.nextTurnIndex) && payload.nextTurnIndex! >= 0 && payload.nextTurnIndex! < next.players.length) {
          next.currentTurnIndex = payload.nextTurnIndex!
        }
        return next
      })
      setPlayedCount((count) => count + 1)
      if (card.isWild || card.value === 20) playWhot()
      else playCardSlap()
      showNotice(`${gameSetup.players.find((player) => player.uid === payload.playerId)?.name ?? 'Opponent'} played ${card.label}.`)
    })
    const offDrew = gameSocket.onOpponentDrewCard((payload) => {
      if (payload.roomId !== gameSetup.roomId) return
      playCardDraw()
      setGameState((previous) => {
        const playerIndex = previous.players.findIndex((player) => player.id === payload.playerId)
        if (playerIndex < 0) return previous
        const next = cloneGameState(previous)
        resolveTurnDraw(next, playerIndex, next.pendingPenalty === 0)
        return next
      })
    })
    const offCalledWhot = gameSocket.onOpponentCalledWhot((payload) => {
      if (payload.roomId !== gameSetup.roomId) return
      const player = gameSetup.players.find((seat) => seat.uid === payload.playerId)
      showNotice(`${player?.name ?? 'Opponent'} named ${payload.namedSuit}.`)
    })
    const offEnded = gameSocket.onGameEnded((payload) => {
      if (payload.roomId !== gameSetup.roomId) return
      setGameEndedData(payload)
      if (payload.winnerUid) setWinnerUid(payload.winnerUid)
      setGameState((previous) => ({
        ...previous,
        status: 'game-over',
        winner: previous.players.find((player) => player.id === payload.winnerUid) ?? null,
      }))
      if (!gameEndedSent.current && payload.winnerUid) {
        gameEndedSent.current = true
        gameSocket.gameOver({ roomId: gameSetup.roomId, winnerId: payload.winnerUid })
      }
    })
    const offError = gameSocket.onGameError((error) => {
      const message = typeof error === 'string'
        ? error
        : (error as { error?: string; message?: string })?.error
          || (error as { message?: string })?.message
      if (!message) return
      const pendingMove = pendingMoveRef.current
      if (pendingMove) {
        confirmedState.current = pendingMove.rollbackState
        pendingMoveRef.current = null
        if (moveAckTimerRef.current !== null) window.clearTimeout(moveAckTimerRef.current)
        moveAckTimerRef.current = null
      }
      showNotice(/not your turn/i.test(message) ? 'Not your turn!' : message)
      setPendingWildCard(null)
      setGameState(confirmedState.current)
    })
    return () => {
      offGameState()
      offInitialHand()
      offHandUpdate()
      offPlayed()
      offDrew()
      offCalledWhot()
      offEnded()
      offError()
    }
  }, [gameSetup, localPlayerUid, showNotice])

  const handlePlayCard = (card: Card) => {
    if (moveLockRef.current || pendingMoveRef.current) return
    if (!isLocalTurn || !isValidPlay(card, topDiscard, gameState.activeSuit, gameState.pendingPenalty, gameState.penaltyType)) {
      showNotice('Invalid card move.')
      return
    }
    setNotice('')
    if (card.isWild || card.value === 20) {
      setPendingWildCard(card)
      return
    }
    sendPlay(card)
  }

  const sendPlay = (card: Card, namedSuit: Suit | null = null) => {
    if (moveLockRef.current || pendingMoveRef.current) return
    const playerIndex = gameState.players.findIndex((player) => player.id === localPlayerUid)
    if (playerIndex < 0) return
    moveLockRef.current = true
    moveLockTimerRef.current = window.setTimeout(() => {
      moveLockRef.current = false
      moveLockTimerRef.current = null
    }, 300)
    if (namedSuit) gameSocket.callWhot({ roomId: matchData.roomId, playerId: localPlayerUid, cardId: card.id, namedSuit })
    const rollbackState = confirmedState.current
    const optimisticState = resolveOnlinePlay(gameState, playerIndex, card, namedSuit)
    if (optimisticState === gameState) {
      moveLockRef.current = false
      if (moveLockTimerRef.current !== null) window.clearTimeout(moveLockTimerRef.current)
      moveLockTimerRef.current = null
      showNotice('That card is no longer in your hand.')
      return
    }
    pendingMoveRef.current = { cardId: card.id, rollbackState, optimisticState }
    moveAckTimerRef.current = window.setTimeout(() => {
      if (pendingMoveRef.current?.cardId !== card.id) return
      confirmedState.current = pendingMoveRef.current.rollbackState
      pendingMoveRef.current = null
      moveAckTimerRef.current = null
      setGameState(confirmedState.current)
      showNotice('Move was not confirmed. Please try again.')
    }, 5000)
    setGameState(optimisticState)
    if (card.isWild || card.value === 20) playWhot()
    else playCardSlap()
    if (localHand.length === 1) playWin()
    gameSocket.playCard({
      roomId: gameSetup.roomId,
      cardId: card.id,
      card,
      playerId: localPlayerUid,
      requestedShape: namedSuit,
      senderUid: localPlayerUid,
      nextTurnIndex: optimisticState.currentTurnIndex,
    })
    setSelectedCardId(null)
    setPendingWildCard(null)
  }

  const handleSelectWildSuit = (suit: Suit) => {
    if (pendingWildCard) sendPlay(pendingWildCard, suit)
  }

  const handleDraw = () => {
    if (!isLocalTurn || (gameState.hasDrawnThisTurn && gameState.pendingPenalty === 0)) return
    const wasPenalty = gameState.pendingPenalty > 0
    setGameState((previous) => {
      const next = cloneGameState(previous)
      resolveTurnDraw(next, localPlayerIndex)
      return next
    })
    playCardDraw()
    if (wasPenalty) playPenaltyHit()
    gameSocket.drawCard({ roomId: gameSetup.roomId, playerId: localPlayerUid, count: wasPenalty ? gameState.pendingPenalty : 1 })
  }

  const handlePassTurn = () => {
    if (!isLocalTurn || !gameState.hasDrawnThisTurn) return
    setGameState((previous) => {
      const next = cloneGameState(previous)
      resolvePassTurn(next, localPlayerIndex)
      return next
    })
    gameSocket.passTurn({ roomId: gameSetup.roomId })
  }

  const handleToggleLastCard = () => {
    if (!localPlayer || localHand.length < 1 || localHand.length > 2) return
    const calledLastCard = !localPlayer.calledLastCard
    setGameState((previous) => {
      const next = cloneGameState(previous)
      next.players[localPlayerIndex].calledLastCard = calledLastCard
      return next
    })
    gameSocket.callLastCard({ roomId: gameSetup.roomId })
  }

  const handleOpenRules = () => setShowRules(true)
  const localPlayerIdentity: RoomPlayer = {
    uid: localPlayerUid,
    name: localPlayer?.name ?? localPlayerName,
    isHost: matchData.players.find((player) => player.uid === localPlayerUid)?.isHost ?? false,
    photoURL: matchData.players.find((player) => player.uid === localPlayerUid)?.photoURL,
    isAdmin: localPlayerIsAdmin,
    avatarId: matchData.players.find((player) => player.uid === localPlayerUid)?.avatarId,
    avatarStyle: matchData.players.find((player) => player.uid === localPlayerUid)?.avatarStyle,
    avatarFrameId: matchData.players.find((player) => player.uid === localPlayerUid)?.avatarFrameId,
    titleId: matchData.players.find((player) => player.uid === localPlayerUid)?.titleId,
    badgeId: matchData.players.find((player) => player.uid === localPlayerUid)?.badgeId,
    cardBackId: matchData.players.find((player) => player.uid === localPlayerUid)?.cardBackId,
    tableThemeId: matchData.players.find((player) => player.uid === localPlayerUid)?.tableThemeId,
    showcaseBadgeIds: matchData.players.find((player) => player.uid === localPlayerUid)?.showcaseBadgeIds,
  }
  

  return (
    <div className="whot-page online-whot-page nf-shell">
      <LiquidReveal />
      <main className="whot-wrapper online-whot-wrapper">
        <header className="whot-header glass-panel">
          <div className="whot-header-left">
            <h1>Whot Card Game <span className="whot-mode-badge standard">ONLINE</span></h1>
            <p>Room {matchData.roomId} · {gameState.players.length} players</p>
          </div>
          <div className="whot-header-actions">
            <button
              type="button"
              className={`whot-btn whot-audio-toggle-btn ${muted ? 'is-muted' : ''}`}
              onClick={() => {
                const next = toggleMute()
                setMuted(next)
              }}
              aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
              title={muted ? 'Unmute game audio' : 'Mute game audio'}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button type="button" className="whot-btn" onClick={handleOpenRules}>Rules</button>
            <button type="button" className="whot-btn alert" onClick={onLeave}>Leave Match</button>
          </div>
        </header>

        {notice && <div className="whot-banner-alert glass-panel info" role="status">{notice}</div>}
        <div className="whot-banner-alert glass-panel online-turn-banner" role="status">
          {isLocalTurn ? 'Your turn' : `${currentTurnPlayer?.name ?? 'Opponent'} is playing`}
          {gameState.pendingPenalty > 0 && ` · Draw ${gameState.pendingPenalty} or defend with a ${gameState.penaltyType === 'two' ? '2' : '5'}`}
        </div>
        <EvalBar
          probabilities={liveWinProbabilities}
          players={gameState.players.map((p) => ({ uid: p.id, name: p.name }))}
          turnNumber={playedCount}
        />

        <div className={`game-table online-bots-table table-theme-${profile?.tableThemeId ?? 'lagos_green'}${gameState.players.length >= 5 ? ' has-arc-layout' : ''}${gameState.players.some((player) => player.hand.length === 1) ? ' is-last-card-panic' : ''}${gameState.pendingPenalty ? ' has-pending-penalty' : ''}`}>
          <div className="nf-table-hud">
            <div className="nf-mono nf-hud-telemetry">
              Room <b>#{matchData.roomId}</b> · Played <b>{playedCount}</b> ·{' '}
              <span className={isLocalTurn ? 'mint' : 'gold'}>
                {isLocalTurn ? 'Your turn' : `${currentTurnPlayer?.name ?? 'Opponent'} playing`}
              </span>
            </div>
            <div className="nf-hud-seats" aria-label="Table seats">
              {gameState.players.map((seat, idx) => (
                <div key={seat.id} className={`nf-seat-pill ${idx === gameState.currentTurnIndex ? 'turn' : ''}`}>
                  <span className="ava">{seat.name.charAt(0).toUpperCase()}</span>
                  <span className="who">{seat.id === localPlayerUid ? 'You' : seat.name}</span>
                  <span className="cnt">{seat.hand.length}c</span>
                </div>
              ))}
            </div>
          </div>
          <div className="zone-opp-top">
            <OpponentBar
              opponents={opponents}
              currentTurnIndex={gameState.currentTurnIndex}
              allPlayers={gameState.players}
              emotes={emotes}
            />
          </div>
          <div className="zone-center">
            <TableCenter
              deckCount={gameState.deck.length}
              cardBackId={profile?.cardBackId}
              discardPile={gameState.discardPile}
              activeSuit={gameState.activeSuit}
              pendingPenalty={gameState.pendingPenalty}
              penaltyType={gameState.penaltyType}
              isPlayerTurn={isLocalTurn && (!gameState.hasDrawnThisTurn || gameState.pendingPenalty > 0)}
              onDrawDeck={handleDraw}
            />
          </div>
          <div className="zone-actionlog">
            <div className="whot-action-log-strip glass-panel">
              <span className="whot-action-log-caret">&gt;</span>
              <span className="whot-action-log-messages">
                <span>{localPlayerIdentity.name} · {localHand.length} cards · {playedCount} played</span>
                <span>{gameState.turnLog[gameState.turnLog.length - 1]}</span>
              </span>
            </div>
            <ChatDrawer messages={gameState.turnLog} />
          </div>
          <div className="zone-hand">
            <div className="online-local-player glass-panel">
              {emotes[localPlayerUid] && <span className="whot-player-emote is-local" aria-label={`Your emote: ${emotes[localPlayerUid]}`}><EmoteGlyph id={emotes[localPlayerUid]} /></span>}
              <PlayerIdentityBadge
                rating={userRating}
                name={localPlayerIdentity.name}
                isAdmin={localPlayerIsAdmin}
                className="online-player-identity"
                suffix={localPlayerIdentity.isHost ? 'HOST · YOU' : 'YOU'}
                photoURL={localPlayerIdentity.photoURL}
                avatarId={localPlayerIdentity.avatarId}
                avatarType={localPlayerIdentity.avatarStyle}
                avatarFrameId={localPlayerIdentity.avatarFrameId}
                titleId={localPlayerIdentity.titleId}
                badgeId={isPickableBadgeId(localPlayerIdentity.badgeId) ? localPlayerIdentity.badgeId : null}
                showcaseBadgeIds={localPlayerIdentity.showcaseBadgeIds}
              />
              <span>{localHand.length} cards</span>
              <EmoteWheel onSelect={sendEmote} />
            </div>
            {localHand.length > 0 ? (
              <Hand
                hand={localHand}
                topDiscard={topDiscard}
                activeSuit={gameState.activeSuit}
                pendingPenalty={gameState.pendingPenalty}
                penaltyType={gameState.penaltyType}
                isPlayerTurn={isLocalTurn && gameState.status === 'playing'}
                onPlayCard={handlePlayCard}
                selectedCardId={selectedCardId}
                onSelectCard={setSelectedCardId}
              />
            ) : (
              <p className="online-hand-wait">{gameState.status === 'playing' ? 'Waiting for your cards...' : 'No cards in hand.'}</p>
            )}
            <div className="whot-docked-controls glass-panel">
              <GameControls
                isPlayerTurn={isLocalTurn && gameState.status === 'playing'}
                hasDrawnThisTurn={gameState.hasDrawnThisTurn}
                pendingPenalty={gameState.pendingPenalty}
                playerHandCount={localHand.length}
                calledLastCard={Boolean(localPlayer?.calledLastCard)}
                muted={muted}
                onDrawCard={handleDraw}
                onPassTurn={handlePassTurn}
                onToggleLastCard={handleToggleLastCard}
                onMuteChange={setMuted}
                onOpenRules={handleOpenRules}
              />
            </div>
          </div>
        </div>

        <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
        <SuitPicker isOpen={Boolean(pendingWildCard)} onSelectSuit={handleSelectWildSuit} />
        {gameState.status === 'game-over' && (() => {
          const localAnalysis = gameEndedData?.matchAnalysis?.players?.[localPlayerUid]
          const delta = gameEndedData?.eloDeltas?.[localPlayerUid] ?? (wonMatch ? 20 : -12)
          const nextRating = gameEndedData?.newRatings?.[localPlayerUid] ?? Math.max(800, userRating + delta)
          const oldRating = Math.max(800, nextRating - delta)
          const tier = getRankTierFromRating(nextRating)
          return (
            <MatchSummaryModal
              summary={{
                matchId: gameEndedData?.matchId ?? matchData.matchId,
                oldRating,
                newRating: nextRating,
                ratingDelta: delta,
                rankTierTitle: tier.title,
                rankTierColor: tier.color,
                accuracy: localAnalysis?.accuracy,
                breakdown: localAnalysis?.breakdown,
                turningPoints: gameEndedData?.matchAnalysis?.turningPoints ?? [],
                playstyleTags: localAnalysis?.tags?.length ? localAnalysis.tags : ['Balanced'],
                coachTip: localAnalysis?.coachTip || (wonMatch
                  ? 'Strong checkout discipline! Managing penalty cards kept pressure on opponents.'
                  : `Hand valuation: ${calculateHandPoints(localHand)} pts remaining. Saving a Whot 20 wildcard for late-game control boosts checkout odds.`),
                unlockedAchievements: wonMatch ? ['first_win'] : [],
                isWinner: wonMatch,
                isAdmin: localPlayerIsAdmin,
              }}
              onNextMatch={onLeave}
              onClose={onLeave}
            />
          )
        })()}
      </main>
    </div>
  )
}
