import { useEffect, useMemo, useRef, useState } from 'react'
import { gameSocket, type GameStatePayload, type MatchFoundPayload, type RoomPlayer } from './GameSocket'
import { createDeck, isValidPlay, type Card, type Suit } from '../whotDeck'
import PlayerIdentityBadge from '../PlayerIdentityBadge'
import './multiplayer.css'

interface OnlineWhotGameProps {
  matchData: MatchFoundPayload
  localPlayerName: string
  localPlayerUid: string
  localPlayerIsAdmin: boolean
  onLeave: () => void
}

const SHAPES: Array<{ suit: Exclude<Suit, 'whot'>; label: string }> = [
  { suit: 'circles', label: 'Circle' },
  { suit: 'triangles', label: 'Triangle' },
  { suit: 'crosses', label: 'Cross' },
  { suit: 'squares', label: 'Square' },
  { suit: 'stars', label: 'Star' },
]

function cardLabel(card?: Card | null) {
  if (!card) return 'Waiting for deal'
  return card.label || `${card.value}`
}

function getInitialGameState(match: MatchFoundPayload): GameStatePayload {
  const players = match.players || []
  const opener = createDeck().find((card) => !card.isAction && !card.isWild)
  return {
    roomId: match.roomId,
    players,
    handCounts: Object.fromEntries(players.map((player) => [player.uid, -1])),
    currentTurnUid: match.startingPlayerUid || players[match.startingPlayerIndex || 0]?.uid || '',
    currentTurnIndex: match.startingPlayerIndex || 0,
    discardTop: (match.discardTop || opener || { id: 'pending', suit: 'circles', value: 3, label: '3', isAction: false, isWild: false }) as Card,
    activeSuit: null,
    pendingPenalty: 0,
    penaltyType: null,
    marketCount: match.marketCount ?? -1,
    status: 'playing',
    playedCount: 0,
  }
}

function applyInitialDeal(
  state: GameStatePayload,
  matchPlayers: RoomPlayer[],
  settings: MatchFoundPayload['settings'],
  localPlayerUid: string,
  handSize: number,
): GameStatePayload {
  const players = state.players.length ? state.players : matchPlayers
  const startingHandSize = settings?.startingHandSize ?? handSize
  const handCounts = { ...state.handCounts }
  for (const player of players) {
    if (handCounts[player.uid] === undefined || handCounts[player.uid] < 0) {
      handCounts[player.uid] = startingHandSize
    }
  }
  handCounts[localPlayerUid] = handSize
  const totalCards = createDeck().length * (settings?.decks ?? 1)
  const marketCount = state.marketCount < 0
    ? Math.max(0, totalCards - players.length * startingHandSize - 1)
    : state.marketCount
  return { ...state, players, handCounts, marketCount }
}

export default function OnlineWhotGame({ matchData, localPlayerName, localPlayerUid, localPlayerIsAdmin, onLeave }: OnlineWhotGameProps) {
  const [gameState, setGameState] = useState<GameStatePayload>(() => {
    const initialState = matchData.gameState || getInitialGameState(matchData)
    return matchData.hand
      ? applyInitialDeal(initialState, matchData.players, matchData.settings, localPlayerUid, matchData.hand.length)
      : initialState
  })
  const [hand, setHand] = useState<Card[]>((matchData.hand || []) as Card[])
  const [shapePickerOpen, setShapePickerOpen] = useState(false)
  const [invalidCardId, setInvalidCardId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [winnerUid, setWinnerUid] = useState<string | null>(null)
  const [startedAt] = useState(() => Date.now())
  const [durationSeconds, setDurationSeconds] = useState(0)
  const gameEndedSent = useRef(false)
  const pendingWildCard = useRef<Card | null>(null)

  const players = gameState.players.length ? gameState.players : matchData.players
  const localPlayer = players.find((player) => player.uid === localPlayerUid) || ({ uid: localPlayerUid, name: localPlayerName, isHost: false } as RoomPlayer)
  const isLocalTurn = gameState.currentTurnUid === localPlayerUid && gameState.status === 'playing'
  const topCard = gameState.discardTop as Card
  const activeSuit = gameState.activeSuit as Suit | null
  const penaltyType = gameState.penaltyType
  const canPlay = (card: Card) => isValidPlay(card, topCard, activeSuit, gameState.pendingPenalty, penaltyType)
  const opponents = useMemo(() => players
    .map((player, index) => ({ player, index }))
    .filter(({ player }) => player.uid !== localPlayerUid), [players, localPlayerUid])

  useEffect(() => {
    const offGameState = gameSocket.onGameState((snapshot) => {
      if (snapshot.roomId !== matchData.roomId) return
      setGameState(snapshot)
      if (snapshot.status === 'ended' && snapshot.winnerUid) setWinnerUid(snapshot.winnerUid)
    })
    const offHand = gameSocket.onHandUpdate((payload) => {
      if (payload.roomId === matchData.roomId) {
        const cards = payload.hand as Card[]
        setHand(cards)
        setGameState((state) => applyInitialDeal(state, matchData.players, matchData.settings, localPlayerUid, cards.length))
      }
    })
    const offInitialHand = gameSocket.onInitialHand((payload) => {
      if (payload.roomId === matchData.roomId) {
        const cards = payload.hand as Card[]
        setHand(cards)
        setGameState((state) => applyInitialDeal(state, matchData.players, matchData.settings, localPlayerUid, cards.length))
      }
    })
    const offEnded = gameSocket.onGameEnded((payload) => {
      if (payload.roomId !== matchData.roomId) return
      setWinnerUid(payload.winnerUid)
      setGameState((state) => ({ ...state, status: 'ended', winnerUid: payload.winnerUid }))
      if (!gameEndedSent.current) {
        gameEndedSent.current = true
        gameSocket.gameOver({ roomId: matchData.roomId, winnerId: payload.winnerUid })
      }
    })
    const offError = gameSocket.onGameError((error) => {
      const message = typeof error === 'string' ? error : (error as { error?: string; message?: string })?.error || (error as { message?: string })?.message
      if (message) setNotice(message)
    })
    return () => { offGameState(); offHand(); offInitialHand(); offEnded(); offError() }
  }, [localPlayerUid, matchData.players, matchData.roomId, matchData.settings])

  useEffect(() => {
    const timer = window.setInterval(() => setDurationSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [startedAt])

  useEffect(() => {
    if (!invalidCardId) return
    const timer = window.setTimeout(() => setInvalidCardId(null), 450)
    return () => window.clearTimeout(timer)
  }, [invalidCardId])

  const sendPlay = (card: Card, requestedShape?: Suit) => {
    if (requestedShape) gameSocket.callWhot({ roomId: matchData.roomId, playerId: localPlayerUid, cardId: card.id, namedSuit: requestedShape })
    gameSocket.playCard({ roomId: matchData.roomId, cardId: card.id, card, playerId: localPlayerUid, requestedShape: requestedShape || null })
    pendingWildCard.current = null
    setShapePickerOpen(false)
  }

  const handlePlayCard = (card: Card) => {
    if (!isLocalTurn || !canPlay(card)) {
      setInvalidCardId(card.id)
      if (isLocalTurn && !canPlay(card)) setNotice('That card does not match the active shape or number.')
      return
    }
    setNotice('')
    if (card.isWild || card.value === 20) {
      pendingWildCard.current = card
      setShapePickerOpen(true)
      return
    }
    sendPlay(card)
  }

  const handleDraw = () => {
    if (!isLocalTurn) return
    setNotice('')
    gameSocket.drawCard({ roomId: matchData.roomId, playerId: localPlayerUid, count: gameState.pendingPenalty || 1 })
  }

  const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  const winner = players.find((player) => player.uid === winnerUid)
  const activeShapeName = SHAPES.find((shape) => shape.suit === activeSuit)?.label

  return (
    <main className="online-game-page">
      <header className="online-game-header">
        <div><span className="online-game-eyebrow">WHOT MULTIPLAYER</span><h1>Room {matchData.roomId}</h1></div>
        <div className="online-game-header-meta"><span>{players.length} players</span><button type="button" className="mm-btn-cancel" onClick={onLeave}>Leave Match</button></div>
      </header>

      <section className="online-table" aria-label="Whot game table">
        <div className="online-opponents">
          {opponents.map(({ player, index }) => {
            const isTurn = gameState.currentTurnUid === player.uid
            return (
              <article key={player.uid} className={`online-seat ${isTurn ? 'is-turn' : ''}`}>
                <PlayerIdentityBadge name={player.name} isAdmin={Boolean(player.isAdmin)} className="online-player-identity" suffix={player.isHost ? 'HOST' : undefined} />
                <span className="online-card-count">{gameState.handCounts[player.uid] === undefined || gameState.handCounts[player.uid] < 0 ? 'Waiting for deal' : `${gameState.handCounts[player.uid]} cards`}</span>
                <div className="online-opponent-cards" aria-label={`${gameState.handCounts[player.uid] ?? 0} cards in hand`}>
                  {Array.from({ length: Math.min(Math.max(gameState.handCounts[player.uid] ?? 0, 0), 6) }, (_, cardIndex) => <span key={`${player.uid}-${cardIndex}`} className="online-card-back" />)}
                </div>
                {isTurn && <span className="online-turn-label">ACTIVE TURN</span>}
                <span className="online-seat-index">Seat {index + 1}</span>
              </article>
            )
          })}
        </div>

        <div className="online-center-table">
          <div className="online-game-status">
            <span>{isLocalTurn ? 'Your turn' : `${players.find((player) => player.uid === gameState.currentTurnUid)?.name || 'Opponent'} is playing`}</span>
            {gameState.pendingPenalty > 0 && <strong>Draw {gameState.pendingPenalty} or defend with a {gameState.penaltyType === 'two' ? '2' : '5'}</strong>}
          </div>
          <div className="online-piles">
            <button type="button" className="online-market-pile" disabled={!isLocalTurn} onClick={handleDraw} aria-label="Draw from market">
              <span>MARKET</span><strong>{gameState.marketCount < 0 ? '—' : gameState.marketCount}</strong><small>{gameState.pendingPenalty ? `Draw ${gameState.pendingPenalty}` : 'Draw card'}</small>
            </button>
            <div className="online-discard-card" aria-label={`Discard ${cardLabel(topCard)}`}>
              <span>{topCard.suit}</span><strong>{cardLabel(topCard)}</strong><small>{topCard.value}</small>
            </div>
          </div>
          <div className="online-active-shape" aria-live="polite">{activeShapeName ? `Active shape: ${activeShapeName}` : `Active shape: ${SHAPES.find((shape) => shape.suit === topCard.suit)?.label || 'Choose with Whot'}`}</div>
          {notice && <p className="online-game-notice" role="status">{notice}</p>}
          <div className="online-play-stats"><span>Cards played {gameState.playedCount}</span><span>Time {formatTime(durationSeconds)}</span></div>
        </div>

        <section className={`online-local-seat ${isLocalTurn ? 'is-turn' : ''}`} aria-label="Your hand">
          <div className="online-local-identity">
            <PlayerIdentityBadge name={localPlayer.name || localPlayerName} isAdmin={localPlayerIsAdmin} className="online-player-identity" suffix="YOU" />
            <span>{hand.length} cards</span>
          </div>
          {isLocalTurn && <span className="online-turn-label">YOUR TURN</span>}
          <div className="online-card-hand">
            {hand.map((card, index) => (
              <button key={card.id} type="button" className={`online-hand-card ${canPlay(card) && isLocalTurn ? 'is-playable' : ''} ${invalidCardId === card.id ? 'is-invalid' : ''}`} style={{ '--card-index': index, '--hand-size': hand.length } as React.CSSProperties} disabled={!isLocalTurn} onClick={() => handlePlayCard(card)} aria-label={`Play ${cardLabel(card)} of ${card.suit}`}>
                <span>{card.suit}</span><strong>{cardLabel(card)}</strong><small>{card.value}</small>
              </button>
            ))}
            {hand.length === 0 && <p className="online-empty-hand">Waiting for your cards…</p>}
          </div>
        </section>
      </section>

      {shapePickerOpen && <div className="online-modal-backdrop" role="presentation"><section className="online-shape-modal" role="dialog" aria-modal="true" aria-labelledby="shape-picker-title"><h2 id="shape-picker-title">Choose a shape</h2><p>Whot lets you name the next active shape.</p><div className="online-shape-options">{SHAPES.map(({ suit, label }) => <button key={suit} type="button" onClick={() => pendingWildCard.current && sendPlay(pendingWildCard.current, suit)}>{label}</button>)}</div><button className="online-modal-cancel" type="button" onClick={() => { pendingWildCard.current = null; setShapePickerOpen(false) }}>Cancel</button></section></div>}

      {winnerUid && <div className="online-modal-backdrop"><section className="online-winner-modal" role="dialog" aria-modal="true" aria-labelledby="winner-title"><span className="online-game-eyebrow">MATCH COMPLETE</span><h2 id="winner-title">{winnerUid === localPlayerUid ? 'Victory' : 'Match complete'}</h2><PlayerIdentityBadge name={winner?.name || 'Winner'} isAdmin={Boolean(winner?.isAdmin)} className="online-player-identity" suffix="WINNER" /><p>{winner?.name || 'A player'} won in {formatTime(durationSeconds)} with {gameState.playedCount} cards played.</p><button type="button" className="mm-btn-primary" onClick={onLeave}>Return to Lobby</button></section></div>}

    </main>
  )
}
