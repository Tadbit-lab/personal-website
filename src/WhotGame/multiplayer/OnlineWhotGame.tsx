import { useEffect, useMemo, useRef, useState } from 'react'
import {
  applyLastCardPenalty,
  createDeck,
  isValidPlay,
  resolveCommittedPlay,
  resolvePassTurn,
  resolveTurnDraw,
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
import { isMuted, playCardDrop, playDrawCard, playPenalty, playWhot, playWin } from '../soundEngine'
import PlayerIdentityBadge from '../PlayerIdentityBadge'
import { gameSocket, type GameStatePayload, type MatchFoundPayload, type NetworkCard, type RoomPlayer } from './GameSocket'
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
  return card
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
      isHuman: true,
      hand: roomPlayer.uid === localPlayerUid
        ? localHand
        : Array.from({ length: count }, (_, index) => placeholderCard(`hidden-${roomPlayer.uid}-${index}`, index)),
      calledLastCard: Boolean(roomPlayer.calledLastCard),
      botTier: 'chill',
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
    activeSuit: (snapshot?.activeSuit as Suit | null) ?? null,
    pendingPenalty: snapshot?.pendingPenalty ?? 0,
    penaltyType: snapshot?.penaltyType ?? null,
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
  if (applyLastCardPenalty(nextState, playerIndex) > 0) playPenalty()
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

export default function OnlineWhotGame({
  matchData,
  localPlayerName,
  localPlayerUid,
  localPlayerIsAdmin,
  onLeave,
}: OnlineWhotGameProps) {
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
  const confirmedState = useRef(gameState)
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
  const isLocalTurn = gameState.status === 'playing'
    && gameState.players[gameState.currentTurnIndex]?.id === localPlayerUid
  const opponents = useMemo(
    () => gameState.players.filter((player) => player.id !== localPlayerUid),
    [gameState.players, localPlayerUid],
  )
  const topDiscard = gameState.discardPile[gameState.discardPile.length - 1] ?? null
  const winner = gameState.players.find((player) => player.id === winnerUid)
  const currentTurnPlayer = gameState.players[gameState.currentTurnIndex]

  useEffect(() => {
    const applyHand = (cards: NetworkCard[]) => {
      const hand = cards.map(fromNetworkCard)
      const next = cloneGameState(confirmedState.current)
      const playerIndex = next.players.findIndex((player) => player.id === localPlayerUid)
      if (playerIndex >= 0) next.players[playerIndex].hand = hand
      confirmedState.current = next
      setGameState(next)
    }
    const offGameState = gameSocket.onGameState((snapshot) => {
      if (snapshot.roomId !== gameSetup.roomId) return
      setPlayedCount(snapshot.playedCount)
      if (snapshot.status === 'ended' && snapshot.winnerUid) setWinnerUid(snapshot.winnerUid)
      const localHand = confirmedState.current.players.find((player) => player.id === localPlayerUid)?.hand ?? []
      const next = stateFromSnapshot(snapshot, gameSetup, localPlayerUid, localHand, confirmedState.current)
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
        return resolveOnlinePlay(previous, playerIndex, card, (payload.requestedShape ?? payload.namedSuit ?? null) as Suit | null)
      })
      setPlayedCount((count) => count + 1)
      setNotice(`${gameSetup.players.find((player) => player.uid === payload.playerId)?.name ?? 'Opponent'} played ${card.label}.`)
    })
    const offDrew = gameSocket.onOpponentDrewCard((payload) => {
      if (payload.roomId !== gameSetup.roomId) return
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
      setNotice(`${player?.name ?? 'Opponent'} named ${payload.namedSuit}.`)
    })
    const offEnded = gameSocket.onGameEnded((payload) => {
      if (payload.roomId !== gameSetup.roomId) return
      setWinnerUid(payload.winnerUid)
      setGameState((previous) => ({
        ...previous,
        status: 'game-over',
        winner: previous.players.find((player) => player.id === payload.winnerUid) ?? null,
      }))
      if (!gameEndedSent.current) {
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
      setNotice(message)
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
  }, [gameSetup, localPlayerUid])

  const handlePlayCard = (card: Card) => {
    if (!isLocalTurn || !isValidPlay(card, topDiscard, gameState.activeSuit, gameState.pendingPenalty, gameState.penaltyType)) {
      setNotice('That card does not match the active shape or number.')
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
    const playerIndex = gameState.players.findIndex((player) => player.id === localPlayerUid)
    if (playerIndex < 0) return
    if (namedSuit) gameSocket.callWhot({ roomId: matchData.roomId, playerId: localPlayerUid, cardId: card.id, namedSuit })
    setGameState((previous) => resolveOnlinePlay(previous, playerIndex, card, namedSuit))
    if (card.isWild || card.value === 20) playWhot()
    else playCardDrop()
    if (localHand.length === 1) playWin()
    gameSocket.playCard({
      roomId: gameSetup.roomId,
      cardId: card.id,
      card,
      playerId: localPlayerUid,
      requestedShape: namedSuit,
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
    playDrawCard()
    if (wasPenalty) playPenalty()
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
    if (!localPlayer || localHand.length !== 2) return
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
  }
  const winnerName = winner?.name ?? matchData.players.find((player) => player.uid === winnerUid)?.name ?? 'A player'

  return (
    <div className="whot-page online-whot-page">
      <main className="whot-wrapper online-whot-wrapper">
        <header className="whot-header glass-panel">
          <div className="whot-header-left">
            <h1>Whot Card Game <span className="whot-mode-badge standard">ONLINE</span></h1>
            <p>Room {matchData.roomId} · {gameState.players.length} players</p>
          </div>
          <div className="whot-header-actions">
            <button type="button" className="whot-btn" onClick={handleOpenRules}>Rules</button>
            <button type="button" className="whot-btn alert" onClick={onLeave}>Leave Match</button>
          </div>
        </header>

        {notice && <div className="whot-banner-alert glass-panel info" role="status">{notice}</div>}
        <div className="whot-banner-alert glass-panel online-turn-banner" role="status">
          {isLocalTurn ? 'Your turn' : `${currentTurnPlayer?.name ?? 'Opponent'} is playing`}
          {gameState.pendingPenalty > 0 && ` · Draw ${gameState.pendingPenalty} or defend with a ${gameState.penaltyType === 'two' ? '2' : '5'}`}
        </div>

        <div className="game-table online-bots-table">
          <div className="zone-opp-top">
            <OpponentBar
              opponents={opponents}
              currentTurnIndex={gameState.currentTurnIndex}
              allPlayers={gameState.players}
            />
          </div>
          <div className="zone-center">
            <TableCenter
              deckCount={gameState.deck.length}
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
          </div>
          <div className="zone-hand">
            <div className="online-local-player glass-panel">
              <PlayerIdentityBadge
                name={localPlayerIdentity.name}
                isAdmin={localPlayerIsAdmin}
                className="online-player-identity"
                suffix={localPlayerIdentity.isHost ? 'HOST · YOU' : 'YOU'}
              />
              <span>{localHand.length} cards</span>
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
        {gameState.status === 'game-over' && (
          <div className="whot-modal-backdrop">
            <div className="whot-modal-card glass-panel">
              <h2 className="whot-winner-banner">WHOT!</h2>
              <p>{winnerUid === localPlayerUid ? 'Congratulations! You cleared your hand and won the match.' : `${winnerName} cleared their hand and won the match.`}</p>
              <div className="whot-stats-summary">
                <div className="whot-stat-item glass-panel">
                  <span className="whot-stat-number">{playedCount}</span>
                  <span className="whot-stat-label">Cards Played</span>
                </div>
                <div className="whot-stat-item glass-panel">
                  <span className="whot-stat-number">{gameState.players.length}</span>
                  <span className="whot-stat-label">Players</span>
                </div>
              </div>
              <button type="button" className="whot-btn primary" onClick={onLeave}>Return to Lobby</button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
