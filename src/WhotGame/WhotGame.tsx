import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  Card as CardType,
  GameState,
  initGame,
  isValidPlay,
  ensureDeckHasCards,
  drawGeneralMarket,
  Suit,
  BotTier,
  GameMode,
  PendingPlay,
  selectBotCard,
  botShouldChallenge,
  resolveChallenge,
} from './whotDeck'
import {
  playCardDrop,
  playDrawCard,
  playChallenge,
  playPenalty,
  playWin,
  playWhot,
  isMuted,
} from './soundEngine'
import { OpponentSeat } from './OpponentBar'
import OpponentBar from './OpponentBar'
import Card from './Card'
import TableCenter from './TableCenter'
import Hand from './Hand'
import GameControls from './GameControls'
import SuitPicker from './SuitPicker'
import SetupScreen from './SetupScreen'
import ChallengeWindow from './ChallengeWindow'
import RulesModal from './RulesModal'
import { getBot, getRandomMessage, getRandomTrashTalk } from './botPersonalities'
import { speechEngine } from './speechEngine'
import './whot.css'

const AI_TURN_DELAY_MS = 750
const BOT_SPEECH_GAP_MS = 300
const BOT_TURN_DELAYS = { chill: 600, sharp: 800, ruthless: 1000 } as const

function createRandomizedGame(mode: GameMode, botTiers: Record<string, BotTier>): GameState {
  const startIndex = Math.floor(Math.random() * 4)
  const state = initGame(mode, botTiers, startIndex)
  const firstPlayer = state.players[state.currentTurnIndex]
  if (!firstPlayer.isHuman) state.turnLog.unshift(`${firstPlayer.name} plays first!`)
  return state
}

function generateSessionId(): string {
  const chars = '0123456789abcdef'
  let id = ''
  for (let i = 0; i < 4; i++) {
    id += chars[Math.floor(Math.random() * chars.length)]
  }
  return id
}

const WhotGame: React.FC = () => {
  const [configuredMode, setConfiguredMode] = useState<GameMode>('standard')
  const [configuredBotTiers, setConfiguredBotTiers] = useState<Record<string, BotTier>>({
    Kofi: 'chill',
    Amaka: 'sharp',
    Tunde: 'ruthless',
  })

  const [gameState, setGameState] = useState<GameState>(() =>
    createRandomizedGame(configuredMode, configuredBotTiers)
  )
  const [showSetup, setShowSetup] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const [showSuitPicker, setShowSuitPicker] = useState(false)
  const [muted, setMutedState] = useState<boolean>(() => isMuted())
  const [botThoughts, setBotThoughts] = useState<Record<string, string>>({})
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const [startingNotice, setStartingNotice] = useState(() =>
    gameState.turnLog.find((line) => line.endsWith('plays first!')) ?? ''
  )
  const [dialogueLock, setDialogueLock] = useState(false)

  // Session & Match tracking
  const [sessionId] = useState(() => generateSessionId())
  const [sessionDate] = useState(() => new Date().toISOString().split('T')[0])
  const [sessionWins, setSessionWins] = useState({ user: 0, bots: 0 })
  const [cardsPlayedCount, setCardsPlayedCount] = useState(0)

  const isProcessingAi = useRef(false)
  const botNextActionAtRef = useRef(0)
  const botThoughtTimeouts = useRef(new Map<string, number>())
  const dialogueUnlockTimer = useRef<number | null>(null)
  const deferredTurnAdvanceRef = useRef<{ from: number; to: number; at: number } | null>(null)
  const botChallengeTimeoutRef = useRef<number | null>(null)

  const {
    mode,
    deck,
    discardPile,
    players,
    currentTurnIndex,
    activeSuit,
    pendingPenalty,
    penaltyType,
    hasDrawnThisTurn,
    status,
    winner,
    turnLog,
    pendingPlay,
    bannerMessage,
  } = gameState

  const currentPlayer = players[currentTurnIndex]
  const isHumanTurn = currentPlayer?.isHuman && status === 'playing' && !dialogueLock
  const humanPlayer = players[0]
  const opponents = players.slice(1)
  const topDiscard = discardPile[discardPile.length - 1] || null
  const latestMessage = turnLog[turnLog.length - 1] || ''
  const mobileSystemMessage = [...turnLog].reverse().find((message) => !/^(Kofi|Amaka|Tunde): /.test(message)) || latestMessage
  const mobileBotMessage = [...turnLog].reverse().find((message) => /^(Kofi|Amaka|Tunde): /.test(message)) || ''

  useEffect(() => {
    void speechEngine.preload()
    const unlockAudio = () => speechEngine.resume()
    window.addEventListener('pointerdown', unlockAudio, { once: true })
    window.addEventListener('keydown', unlockAudio, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
  }, [])

  useEffect(() => {
    if (!startingNotice) return
    const timer = window.setTimeout(() => setStartingNotice(''), 2400)
    return () => window.clearTimeout(timer)
  }, [startingNotice])

  useEffect(() => {
    const deferred = deferredTurnAdvanceRef.current
    if (!deferred) return
    const delay = Math.max(0, deferred.at - Date.now())
    const timer = window.setTimeout(() => {
      setGameState((previous) => {
        if (
          previous.status !== 'playing' ||
          previous.currentTurnIndex !== deferred.from ||
          deferredTurnAdvanceRef.current !== deferred
        ) return previous
        deferredTurnAdvanceRef.current = null
        return { ...previous, currentTurnIndex: deferred.to }
      })
    }, delay)
    return () => window.clearTimeout(timer)
  }, [gameState])

  useEffect(() => {
    setSelectedCardId(null)
  }, [currentTurnIndex])

  const showBotThought = (botId: string, message: string, durationMs = 3000) => {
    const previousTimer = botThoughtTimeouts.current.get(botId)
    if (previousTimer !== undefined) window.clearTimeout(previousTimer)
    setBotThoughts((current) => ({ ...current, [botId]: message }))
    const timer = window.setTimeout(() => {
      botThoughtTimeouts.current.delete(botId)
      setBotThoughts((current) => {
        const next = { ...current }
        delete next[botId]
        return next
      })
    }, durationMs)
    botThoughtTimeouts.current.set(botId, timer)
  }

  const holdHumanTurn = (durationMs: number) => {
    if (dialogueUnlockTimer.current !== null) window.clearTimeout(dialogueUnlockTimer.current)
    setDialogueLock(true)
    dialogueUnlockTimer.current = window.setTimeout(() => {
      dialogueUnlockTimer.current = null
      setDialogueLock(false)
    }, durationMs + BOT_SPEECH_GAP_MS + 50)
  }

  const deferTurnAdvanceUntilDialogueEnds = (state: GameState, actingIndex: number): GameState => {
    if (state.status !== 'playing' || state.currentTurnIndex === actingIndex) return state
    const deferred = {
      from: actingIndex,
      to: state.currentTurnIndex,
      at: Math.max(Date.now(), botNextActionAtRef.current),
    }
    deferredTurnAdvanceRef.current = deferred
    return { ...state, currentTurnIndex: actingIndex }
  }

  const speakBotEvent = (botId: string, botName: string, event: string) => {
    const speech = speechEngine.speakEvent(botName, event)
    if (!speech) return null
    showBotThought(botId, speech.subtitle, speech.durationMs)
    holdHumanTurn(speech.durationMs)
    botNextActionAtRef.current = Math.max(
      botNextActionAtRef.current,
      Date.now() + speech.durationMs + BOT_SPEECH_GAP_MS
    )
    return speech
  }


  const reactionEventForCard = (value: number, isDefending: boolean) => {
    if (isDefending) return 'whenDefends' as const
    if (value === 2 || value === 5) return 'whenPenalizesPlayer' as const
    if (value === 8) return 'whenSuspendsPlayer' as const
    if (value === 14) return 'whenGeneralMarket' as const
    if (value === 20) return 'whenPlaysWhot' as const
    return 'whenPlaysCard' as const
  }

  /* =========================================================
     Commit Pending Play & Advance Turn
     ========================================================= */

  const commitPendingPlay = useCallback(
    (state: GameState, play: PendingPlay): GameState => {
      const nextState = { ...state }
      const { playerIndex, card, namedSuit } = play
      const player = nextState.players[playerIndex]

      setCardsPlayedCount((c) => c + 1)

      // Check win condition
      if (player.hand.length === 0) {
        nextState.status = 'game-over'
        nextState.winner = player
        nextState.pendingPlay = null
        nextState.turnLog.push(`Winner: ${player.name} played their last card and won the match!`)
        if (player.isHuman) {
          const bot = getBot('ruthless')
          const reaction = getRandomMessage(bot, 'whenPlayerWins')
          nextState.turnLog.push(`Ruthless: ${reaction}`)
          speechEngine.speakEvent(bot.name, 'whenPlayerWins')
        } else {
          const bot = getBot(player.botTier)
          const reaction = getRandomMessage(bot, 'whenBotWins')
          nextState.turnLog.push(`${player.name}: ${reaction}`)
          speechEngine.speakEvent(player.name, 'whenBotWins')
        }

        playWin()
        if (player.isHuman) {
          setSessionWins((w) => ({ ...w, user: w.user + 1 }))
        } else {
          setSessionWins((w) => ({ ...w, bots: w.bots + 1 }))
        }
        return nextState
      }

      nextState.hasDrawnThisTurn = false
      nextState.pendingPlay = null
      nextState.status = 'playing'

      // Handle Action Cards
      if (card.value === 1) {
        nextState.turnLog.push(`Action: ${player.name} played Hold On (1). Plays again immediately.`)
        return nextState
      }

      if (card.value === 2) {
        nextState.pendingPenalty += 2
        nextState.penaltyType = 'two'
        nextState.turnLog.push(
          `Action: ${player.name} played Pick Two (2). Pending penalty is ${nextState.pendingPenalty}.`
        )
      } else if (card.value === 5) {
        nextState.pendingPenalty += 3
        nextState.penaltyType = 'three'
        nextState.turnLog.push(
          `Action: ${player.name} played Pick Three (5). Pending penalty is ${nextState.pendingPenalty}.`
        )
      } else if (card.value === 8) {
        const skip = card.suit === 'stars' ? 2 : 1
        const suspendedNames = Array.from({ length: skip })
          .map((_, i) => nextState.players[(playerIndex + 1 + i) % nextState.players.length].name)
          .join(', ')

        nextState.turnLog.push(
          `Action: ${player.name} played Suspension (8). Suspended: ${suspendedNames}.`
        )
        nextState.currentTurnIndex = (playerIndex + 1 + skip) % nextState.players.length
        return nextState
      } else if (card.value === 14) {
        drawGeneralMarket(nextState, playerIndex)
        nextState.turnLog.push(
          `Action: ${player.name} played General Market (14). All other players drew 1 card.`
        )
      } else if (card.value === 20 || card.isWild) {
        if (namedSuit) {
          nextState.activeSuit = namedSuit
          nextState.turnLog.push(
            `Action: ${player.name} played Whot (20) and called suit: ${namedSuit.toUpperCase()}.`
          )
        }
      } else {
        nextState.activeSuit = null
      }

      nextState.currentTurnIndex = (playerIndex + 1) % nextState.players.length
      return nextState
    },
    []
  )

  /* =========================================================
     Brutality Mode Challenge Mechanics
     ========================================================= */

  const handleChallengeTimeout = useCallback(() => {
    setGameState((prev) => {
      if (prev.status !== 'challenge-window' || !prev.pendingPlay) return prev
      return commitPendingPlay(prev, prev.pendingPlay)
    })
  }, [commitPendingPlay])

  const handleHumanChallenge = () => {
    if (status !== 'challenge-window' || !pendingPlay) return

    setGameState((prev) => {
      const state = {
        ...prev,
        deck: [...prev.deck],
        discardPile: [...prev.discardPile],
        players: prev.players.map((p) => ({ ...p, hand: [...p.hand] })),
        turnLog: [...prev.turnLog],
      }

      const outcome = resolveChallenge(state, 0)
      playPenalty()
      if (!outcome.wasIllegal && state.pendingPlay) {
        return commitPendingPlay(state, state.pendingPlay)
      }
      return state
    })
  }

  // Handle Bot Automated Challenges during Challenge Window
  useEffect(() => {
    if (mode !== 'brutality' || status !== 'challenge-window' || !pendingPlay) return

    const potentialChallenger = opponents.find((bot) => {
      const botIndex = players.findIndex((p) => p.id === bot.id)
      if (botIndex === pendingPlay.playerIndex) return false
      return botShouldChallenge(bot, pendingPlay.wasLegal)
    })

    if (potentialChallenger) {
      const botIdx = players.findIndex((p) => p.id === potentialChallenger.id)
      botChallengeTimeoutRef.current = window.setTimeout(() => {
        setGameState((prev) => {
          if (prev.status !== 'challenge-window' || !prev.pendingPlay) return prev
          const state = {
            ...prev,
            deck: [...prev.deck],
            discardPile: [...prev.discardPile],
            players: prev.players.map((p) => ({ ...p, hand: [...p.hand] })),
            turnLog: [...prev.turnLog],
          }
          const outcome = resolveChallenge(state, botIdx)
          playPenalty()
          if (!outcome.wasIllegal && state.pendingPlay) {
            return commitPendingPlay(state, state.pendingPlay)
          }
          return state
        })
      }, 1800)
    }

    return () => {
      if (botChallengeTimeoutRef.current) {
        clearTimeout(botChallengeTimeoutRef.current)
      }
    }
  }, [mode, status, pendingPlay, opponents, players, commitPendingPlay])

  /* =========================================================
     Human Turn Actions
     ========================================================= */

  const initiatePlay = (
    card: CardType,
    namedSuit: Suit | null,
    playerIndex: number,
    wasLegal: boolean
  ) => {
    if (card.isWild || card.value === 20) {
      playWhot()
    } else {
      playCardDrop()
    }

    setGameState((prev) => {
      const state = {
        ...prev,
        deck: [...prev.deck],
        discardPile: [...prev.discardPile],
        players: prev.players.map((p) => ({ ...p, hand: [...p.hand] })),
        turnLog: [...prev.turnLog],
      }

      const player = state.players[playerIndex]
      const cardIdx = player.hand.findIndex((c) => c.id === card.id)
      if (cardIdx !== -1) player.hand.splice(cardIdx, 1)

      const previousTopDiscard = state.discardPile[state.discardPile.length - 1] || null
      state.discardPile.push(card)

      const play: PendingPlay = {
        playerIndex,
        card,
        namedSuit,
        wasLegal,
        timestamp: Date.now(),
        previousTopDiscard,
        previousActiveSuit: state.activeSuit,
        previousPendingPenalty: state.pendingPenalty,
        previousPenaltyType: state.penaltyType,
      }

      if (state.mode === 'brutality') {
        playChallenge()
        state.status = 'challenge-window'
        state.pendingPlay = play
        return state
      } else {
        return commitPendingPlay(state, play)
      }
    })
  }

  const handlePlayCard = (card: CardType) => {
    setSelectedCardId(null)
    if (!isHumanTurn) return

    const wasLegal = isValidPlay(card, topDiscard, activeSuit, pendingPenalty, penaltyType)

    const reactingBot = opponents.find((bot) => bot.hand.length > 0)
    if (reactingBot) {
      const personality = getBot(reactingBot.botTier)
      const event = humanPlayer.hand.length === 3
        ? 'whenPlayerHasTwoCards'
        : 'whenPlayerPlaysCard'
      const reaction = getRandomMessage(personality, event)
      const speech = speechEngine.speakEvent(reactingBot.name, event)
      if (speech) {
        showBotThought(reactingBot.id, speech.subtitle, speech.durationMs)
        holdHumanTurn(speech.durationMs)
        botNextActionAtRef.current = Math.max(botNextActionAtRef.current, Date.now() + speech.durationMs + BOT_SPEECH_GAP_MS)
      } else showBotThought(reactingBot.id, reaction)
    }

    // Check Last Card rule
    if (humanPlayer.hand.length === 2 && !humanPlayer.calledLastCard) {
      setGameState((prev) => {
        const state = { ...prev, deck: [...prev.deck], turnLog: [...prev.turnLog] }
        ensureDeckHasCards(state, 1)
        if (state.deck.length > 0) {
          humanPlayer.hand.push(state.deck.pop()!)
          state.turnLog.push(`Penalty: You forgot to call Last Card. Penalized with 1 card from Market.`)
          playPenalty()
        }
        return state
      })
    }

    humanPlayer.calledLastCard = false

    if (card.isWild || card.value === 20) {
      setShowSuitPicker(true)
      setGameState((prev) => ({
        ...prev,
        status: 'suit-picking',
        awaitingSuitPickPlayerIndex: 0,
      }))
      return
    }

    initiatePlay(card, null, 0, wasLegal)
  }

  const handleSelectWildSuit = (suit: Suit) => {
    setShowSuitPicker(false)
    const card = humanPlayer.hand.find((c) => c.isWild || c.value === 20)
    if (!card) return
    initiatePlay(card, suit, 0, true)
  }

  const handleDrawCard = () => {
    if (!isHumanTurn || hasDrawnThisTurn) return
    playDrawCard()

    setGameState((prev) => {
      const state = {
        ...prev,
        deck: [...prev.deck],
        discardPile: [...prev.discardPile],
        players: prev.players.map((p) => ({ ...p, hand: [...p.hand] })),
        turnLog: [...prev.turnLog],
      }

      const player = state.players[0]
      const drawCount = state.pendingPenalty > 0 ? state.pendingPenalty : 1

      ensureDeckHasCards(state, drawCount)
      const drawnCards: CardType[] = []

      for (let i = 0; i < drawCount; i++) {
        if (state.deck.length > 0) drawnCards.push(state.deck.pop()!)
      }

      player.hand.push(...drawnCards)
      player.calledLastCard = false

      if (state.pendingPenalty > 0) {
        state.turnLog.push(`You drew ${drawCount} penalty cards from Market.`)
        state.pendingPenalty = 0
        state.penaltyType = null
        state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length
        state.hasDrawnThisTurn = false
        playPenalty()
        return state
      } else {
        state.hasDrawnThisTurn = true
        state.turnLog.push(`You drew 1 card from Market. Play a card or Pass.`)
        return state
      }
    })
  }

  const handlePassTurn = () => {
    if (!isHumanTurn || !hasDrawnThisTurn) return
    setGameState((prev) => {
      const state = { ...prev, turnLog: [...prev.turnLog] }
      state.turnLog.push(`You passed your turn.`)
      state.hasDrawnThisTurn = false
      state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length
      return state
    })
  }

  const handleToggleLastCard = () => {
    setGameState((prev) => {
      const state = {
        ...prev,
        players: prev.players.map((p, idx) =>
          idx === 0 ? { ...p, calledLastCard: !p.calledLastCard } : p
        ),
        turnLog: [...prev.turnLog],
      }
      if (!prev.players[0].calledLastCard) {
        state.turnLog.push(`Notice: You called "Last Card"`)
      }
      return state
    })
  }

  /* =========================================================
     AI Automated Turn Loop (Chill / Sharp / Ruthless)
     ========================================================= */

  useEffect(() => {
    if (status !== 'playing') return
    if (currentPlayer?.isHuman) return
    if (deferredTurnAdvanceRef.current) return
    if (isProcessingAi.current) return

    isProcessingAi.current = true
    const aiPlayerIndex = currentTurnIndex
    let timer: number | null = null
    let cancelled = false

    void speechEngine.preload().then(() => {
      if (cancelled) return
      const aiDelay = BOT_TURN_DELAYS[currentPlayer.botTier] || AI_TURN_DELAY_MS
      const pacingDelay = Math.max(aiDelay, botNextActionAtRef.current - Date.now())
      timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (prev.currentTurnIndex !== aiPlayerIndex || prev.status !== 'playing') {
          isProcessingAi.current = false
          return prev
        }

        const state = {
          ...prev,
          deck: [...prev.deck],
          discardPile: [...prev.discardPile],
          players: prev.players.map((p) => ({ ...p, hand: [...p.hand] })),
          turnLog: [...prev.turnLog],
        }

        const ai = state.players[aiPlayerIndex]
        const top = state.discardPile[state.discardPile.length - 1] || null

        // Bot card selection
        const { card, namedSuit } = selectBotCard(
          ai,
          top,
          state.activeSuit,
          state.pendingPenalty,
          state.penaltyType,
          state.players
        )

        if (card) {
          if (card.isWild || card.value === 20) {
            playWhot()
          } else {
            playCardDrop()
          }

          if (ai.hand.length === 2) {
            ai.calledLastCard = true
            state.turnLog.push(`Notice: ${ai.name} called "Last Card"`)
          }

          const cardIdx = ai.hand.findIndex((c) => c.id === card.id)
          ai.hand.splice(cardIdx, 1)

          const personality = getBot(ai.botTier)
          const isDefending = state.pendingPenalty > 0 &&
            ((state.penaltyType === 'two' && card.value === 2) ||
              (state.penaltyType === 'three' && card.value === 5))
          if (Math.random() < 0.25) {
            const speech = speakBotEvent(ai.id, ai.name, 'randomTrashTalk')
            state.turnLog.push(`${ai.name}: ${speech?.subtitle ?? getRandomTrashTalk(personality)}`)
          } else {
            const event = reactionEventForCard(card.value, isDefending)
            const speech = speakBotEvent(ai.id, ai.name, event)
            state.turnLog.push(`${ai.name}: ${speech?.subtitle ?? getRandomMessage(personality, event)}`)
          }

          const previousTopDiscard = state.discardPile[state.discardPile.length - 1] || null
          state.discardPile.push(card)

          const play: PendingPlay = {
            playerIndex: aiPlayerIndex,
            card,
            namedSuit,
            wasLegal: true,
            timestamp: Date.now(),
            previousTopDiscard,
            previousActiveSuit: state.activeSuit,
            previousPendingPenalty: state.pendingPenalty,
            previousPenaltyType: state.penaltyType,
          }

          if (state.mode === 'brutality') {
            playChallenge()
            state.status = 'challenge-window'
            state.pendingPlay = play
            return state
          } else {
            return deferTurnAdvanceUntilDialogueEnds(
              commitPendingPlay(state, play),
              aiPlayerIndex
            )
          }
        } else {
          // Draw from Market
          playDrawCard()
          const drawCount = state.pendingPenalty > 0 ? state.pendingPenalty : 1
          ensureDeckHasCards(state, drawCount)

          for (let i = 0; i < drawCount; i++) {
            if (state.deck.length > 0) ai.hand.push(state.deck.pop()!)
          }
          ai.calledLastCard = false

          if (state.pendingPenalty > 0) {
            state.turnLog.push(`${ai.name} drew ${drawCount} penalty cards from Market.`)
            const speech = speakBotEvent(ai.id, ai.name, 'whenForcedToDraw')
            state.turnLog.push(`${ai.name}: ${speech?.subtitle ?? getRandomMessage(getBot(ai.botTier), 'whenForcedToDraw')}`)
            state.pendingPenalty = 0
            state.penaltyType = null
            playPenalty()
          } else {
            state.turnLog.push(`${ai.name} drew 1 card from Market and passed.`)
            const speech = speakBotEvent(ai.id, ai.name, 'whenForcedToDraw')
            state.turnLog.push(`${ai.name}: ${speech?.subtitle ?? getRandomMessage(getBot(ai.botTier), 'whenForcedToDraw')}`)
          }

          state.currentTurnIndex = (aiPlayerIndex + 1) % state.players.length
          return deferTurnAdvanceUntilDialogueEnds(state, aiPlayerIndex)
        }
      })

        isProcessingAi.current = false
      }, pacingDelay)
    })

    return () => {
      cancelled = true
      if (timer !== null) window.clearTimeout(timer)
      if (timer === null) isProcessingAi.current = false
    }
  }, [currentTurnIndex, status, currentPlayer, commitPendingPlay])

  const handleStartCustomGame = (newMode: GameMode, botTiers: Record<string, BotTier>) => {
    setConfiguredMode(newMode)
    setConfiguredBotTiers(botTiers)
    const nextGame = createRandomizedGame(newMode, botTiers)
    deferredTurnAdvanceRef.current = null
    setGameState(nextGame)
    setStartingNotice(nextGame.turnLog.find((line) => line.endsWith('plays first!')) ?? '')
    setShowSetup(false)
    setShowSuitPicker(false)
    setCardsPlayedCount(0)
    isProcessingAi.current = false
  }

  return (
    <div className="whot-page">
      <main className="whot-wrapper">
      {/* Header */}
      <header className="whot-header glass-panel">
        <div className="whot-header-left">
          <h1>
            Whot Card Game
            <span className={`whot-mode-badge ${mode}`}>{mode}</span>
          </h1>
          <p>54-card deck · General Market · Hold On · Pick 2/3 · Suspension · Wild 20</p>
        </div>
        <div className="whot-header-actions">
          <button type="button" className="whot-btn" onClick={() => setShowSetup(true)}>
            Setup
          </button>
          <button
            type="button"
            className="whot-btn"
            onClick={() => handleStartCustomGame(configuredMode, configuredBotTiers)}
          >
            Restart
          </button>
          <Link to="/" className="whot-btn">
            Hub
          </Link>
        </div>
      </header>

      {startingNotice && (
        <div className="whot-banner-alert glass-panel info" role="status">{startingNotice}</div>
      )}

      {/* Banner Notifications */}
      {bannerMessage && (
        <div className={`whot-banner-alert glass-panel ${bannerMessage.type}`}>
          <span>{bannerMessage.text}</span>
        </div>
      )}

      {showSetup ? (
        <SetupScreen
          initialMode={configuredMode}
          initialBotTiers={configuredBotTiers}
          onBack={() => setShowSetup(false)}
          onStartGame={handleStartCustomGame}
        />
      ) : (
        <>
        <div className="whot-mobile-layout">
          <div className="whot-game-panel">
            <div className="player-rail">
              {opponents.map((opponent) => (
                <div
                  className={`player-slot panel-opponent ${
                    players.findIndex((p) => p.id === opponent.id) === currentTurnIndex ? 'is-active' : ''
                  } ${opponent.hand.length === 0 ? 'is-eliminated' : ''}`}
                  key={`mobile-${opponent.id}`}
                >
                  <OpponentSeat
                    player={opponent}
                    isCurrentTurn={players.findIndex((p) => p.id === opponent.id) === currentTurnIndex}
                    thought={botThoughts[opponent.id]}
                  />
                </div>
              ))}
              {Array.from({ length: 2 }).map((_, index) => (
                <div className="player-slot is-open" key={`mobile-open-seat-${index}`}>
                  Seat {index + 4} - Open
                </div>
              ))}
            </div>

            <div className="table-center">
              <div className="pile-group panel-draw-market">
                <div className="whot-deck-stack">
                  {deck.length > 20 && <div className="whot-deck-layer whot-deck-layer-4" />}
                  {deck.length > 12 && <div className="whot-deck-layer whot-deck-layer-3" />}
                  {deck.length > 6 && <div className="whot-deck-layer whot-deck-layer-2" />}
                  {deck.length > 1 && <div className="whot-deck-layer whot-deck-layer-1" />}
                  <div className="whot-deck-top"><span>WHOT</span></div>
                </div>
                <div className="panel-center-label">{deck.length} in Market</div>
              </div>
              <div className="pile-group panel-discard-pile">
                {topDiscard && <Card card={topDiscard} isPlayable={false} />}
                <div className="panel-center-label">Played Card</div>
              </div>
              <div className="suit-info">
                <div className="active-suit-pill">
                  <span>Active Suit:</span>
                  <span>{activeSuit && activeSuit !== 'whot' ? activeSuit : (topDiscard?.suit || 'Any')}</span>
                </div>
                {pendingPenalty > 0 && (
                  <div className="penalty-pill">Draw {pendingPenalty}</div>
                )}
              </div>
            </div>

            <div className="action-log panel-action-log">
              <div className="system-msg">{mobileSystemMessage}</div>
              {mobileBotMessage && <div className="bot-msg">{mobileBotMessage}</div>}
            </div>

            <div className="panel-hand">
              <Hand
                hand={humanPlayer.hand}
                topDiscard={topDiscard}
                activeSuit={activeSuit}
                pendingPenalty={pendingPenalty}
                penaltyType={penaltyType}
                isPlayerTurn={isHumanTurn}
                onPlayCard={handlePlayCard}
                selectedCardId={selectedCardId}
                onSelectCard={setSelectedCardId}
              />
            </div>
          </div>

          <div className="whot-control-bar glass-panel">
            <GameControls
              isPlayerTurn={isHumanTurn}
              hasDrawnThisTurn={hasDrawnThisTurn}
              pendingPenalty={pendingPenalty}
              playerHandCount={humanPlayer.hand.length}
              calledLastCard={humanPlayer.calledLastCard}
              muted={muted}
              onDrawCard={handleDrawCard}
              onPassTurn={handlePassTurn}
              onToggleLastCard={handleToggleLastCard}
              onMuteChange={setMutedState}
              onOpenRules={() => setShowRules(true)}
            />
          </div>
        </div>

        {/* Actual Felt Card Table Grid Layout */}
        <div className="game-table">
          <OpponentBar
            opponents={opponents}
            currentTurnIndex={currentTurnIndex}
            allPlayers={players}
            botThoughts={botThoughts}
          />

          {/* Opponent Left Seat */}
          <div className="zone-opp-left">
            {opponents[0] ? (
              <OpponentSeat
                player={opponents[0]}
                isCurrentTurn={players.findIndex((p) => p.id === opponents[0].id) === currentTurnIndex}
                thought={botThoughts[opponents[0].id]}
              />
            ) : (
              <div className="reserved-seat-chip">Waiting for player...</div>
            )}
          </div>

          {/* Opponent Top Seat */}
          <div className="zone-opp-top">
            {opponents[1] ? (
              <OpponentSeat
                player={opponents[1]}
                isCurrentTurn={players.findIndex((p) => p.id === opponents[1].id) === currentTurnIndex}
                thought={botThoughts[opponents[1].id]}
              />
            ) : (
              <div className="reserved-seat-chip">Waiting for player...</div>
            )}
          </div>

          {/* Opponent Right Seat */}
          <div className="zone-opp-right">
            {opponents[2] ? (
              <OpponentSeat
                player={opponents[2]}
                isCurrentTurn={players.findIndex((p) => p.id === opponents[2].id) === currentTurnIndex}
                thought={botThoughts[opponents[2].id]}
              />
            ) : (
              <div className="reserved-seat-chip">Waiting for player...</div>
            )}
          </div>

          {/* Reserved Side Seat Placeholders */}
          <div className="whot-seat-row">
            <div className="zone-seat-left">
              <div className="reserved-seat-chip">Seat 4 (Open)</div>
            </div>

            <div className="zone-seat-right">
              <div className="reserved-seat-chip">Seat 5 (Open)</div>
            </div>
          </div>

          {/* Table Center (Draw Market, Discard Felt Zone, Status & Challenge) */}
          <div className="zone-center">
            <TableCenter
              deckCount={deck.length}
              discardPile={discardPile}
              activeSuit={activeSuit}
              pendingPenalty={pendingPenalty}
              penaltyType={penaltyType}
              isPlayerTurn={isHumanTurn}
              onDrawDeck={handleDrawCard}
            >
              {status === 'challenge-window' && pendingPlay && (
                <ChallengeWindow
                  pendingPlay={pendingPlay}
                  playerName={players[pendingPlay.playerIndex].name}
                  onChallenge={handleHumanChallenge}
                  onTimeout={handleChallengeTimeout}
                />
              )}
            </TableCenter>
          </div>

          {latestMessage && (
            <div className="zone-actionlog">
              <div key={latestMessage} className="whot-action-log-strip glass-panel">
                <span className="whot-action-log-caret">&gt;</span>
                <span className="whot-action-log-messages">
                  {turnLog.slice(-3).map((message, index) => (
                    <span key={`${message}-${index}`} className={message.includes(': ') ? 'bot-reaction' : ''}>
                      {message}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          )}

          {/* Player Hand & Docked Control Bar */}
          <div className="zone-hand">
            <Hand
              hand={humanPlayer.hand}
              topDiscard={topDiscard}
              activeSuit={activeSuit}
              pendingPenalty={pendingPenalty}
              penaltyType={penaltyType}
              isPlayerTurn={isHumanTurn}
              onPlayCard={handlePlayCard}
              selectedCardId={selectedCardId}
              onSelectCard={setSelectedCardId}
            />

            <div className="whot-docked-controls glass-panel">
              <GameControls
                isPlayerTurn={isHumanTurn}
                hasDrawnThisTurn={hasDrawnThisTurn}
                pendingPenalty={pendingPenalty}
                playerHandCount={humanPlayer.hand.length}
                calledLastCard={humanPlayer.calledLastCard}
                muted={muted}
                onDrawCard={handleDrawCard}
                onPassTurn={handlePassTurn}
                onToggleLastCard={handleToggleLastCard}
                onMuteChange={setMutedState}
                onOpenRules={() => setShowRules(true)}
              />
            </div>
          </div>
        </div>
        </>
      )}

      {/* Wild Suit Picker Modal */}
      <SuitPicker isOpen={showSuitPicker} onSelectSuit={handleSelectWildSuit} />

      {/* Rules Modal */}
      <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />

      {/* Winner Overlay Modal */}
      {status === 'game-over' && (
        <div className="whot-modal-backdrop">
          <div className="whot-modal-card glass-panel">
            <h2 className="whot-winner-banner">WHOT!</h2>
            <p>
              {winner?.isHuman
                ? `Congratulations! You cleared your hand and won the match.`
                : `${winner?.name} has cleared their hand and won the match.`}
            </p>

            <div className="whot-stats-summary">
              <div className="whot-stat-item glass-panel">
                <span className="whot-stat-number">{cardsPlayedCount}</span>
                <span className="whot-stat-label">Cards Played</span>
              </div>
              <div className="whot-stat-item glass-panel">
                <span className="whot-stat-number">{sessionWins.user} - {sessionWins.bots}</span>
                <span className="whot-stat-label">Session Score (You - Bots)</span>
              </div>
            </div>

            <button
              type="button"
              className="whot-btn primary"
              onClick={() => handleStartCustomGame(configuredMode, configuredBotTiers)}
              style={{ marginTop: 16, justifyContent: 'center' }}
            >
              Play Again
            </button>
          </div>
        </div>
      )}

      {/* Footer & Session Meta */}
      <footer className="whot-footer glass-panel">
        <span>SESSION: {sessionId} • {sessionDate}</span>
        <span className="whot-footer-version">WHOT - NAIJA VARIANT - v1.0</span>
      </footer>
      </main>
    </div>
  )
}

export default WhotGame
