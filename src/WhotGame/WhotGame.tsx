import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  Card as CardType,
  GameState,
  initGame,
  applyLastCardPenalty,
  isValidPlay,
  resolveCommittedPlay,
  resolveTurnDraw,
  resolvePassTurn,
  calculateHandPoints,
  Suit,
  BotTier,
  GameMode,
  PendingPlay,
    botShouldChallenge,
  resolveChallenge,
} from './whotDeck'
import {
  playCardSlap,
  playCardDraw,
  playTurnChime,
  startHeartbeat,
  stopHeartbeat,
  playPenaltyHit,
  playChallenge,
  playWin,
  playWhot,
  isMuted,
  toggleMute,
} from './audio/soundEngine'
import { Volume2, VolumeX } from 'lucide-react'
import { OpponentSeat, EmptySeat } from './OpponentBar'
import OpponentBar from './OpponentBar'
import ChatDrawer from './ChatDrawer'
import Card from './Card'
import TableCenter from './TableCenter'
import Hand from './Hand'
import GameControls from './GameControls'
import SuitPicker from './SuitPicker'
import SetupScreen from './SetupScreen'
import ChallengeWindow from './ChallengeWindow'
import RulesModal from './RulesModal'
import {
  getBot,
  getRandomMessage,
  getRandomTrashTalk,
  getRandomReaction,
  getCardActionReaction,
  ReactionEvent,
  BotReaction,
} from './botPersonalities'
import { selectBotCard } from './botAI'
import { speechEngine } from './speechEngine'
import './whot.css'
import { useAuth } from '../auth/AuthContext'
import PlayerIdentityBadge from './PlayerIdentityBadge'
import useLiveUserRating from './useLiveUserRating'
import LiquidReveal from './naija-felt/LiquidReveal'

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
  const { profile, isAdmin } = useAuth()
  const userRating = useLiveUserRating(profile)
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

  const prevTurnRef = useRef<number | null>(null)
  useEffect(() => {
    if (gameState.status === 'playing') {
      if (gameState.currentTurnIndex === 0 && prevTurnRef.current !== 0) {
        playTurnChime()
      }
    }
    prevTurnRef.current = gameState.currentTurnIndex
  }, [gameState.currentTurnIndex, gameState.status])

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

  const speakBotEvent = (
    botId: string,
    botName: string,
    event: ReactionEvent,
    namedSuit?: Suit | null,
    reactionOverride?: BotReaction | null
  ) => {
    const speech = speechEngine.speakEvent(botName, event, namedSuit, reactionOverride)
    if (!speech) return null
    showBotThought(botId, speech.subtitle, speech.durationMs)
    holdHumanTurn(speech.durationMs)
    botNextActionAtRef.current = Math.max(
      botNextActionAtRef.current,
      Date.now() + speech.durationMs + BOT_SPEECH_GAP_MS
    )
    return speech
  }

  const reactionEventForCard = (value: number, isDefending: boolean): ReactionEvent => {
    if (isDefending) return 'whenDefends'
    if (value === 2 || value === 5) return 'whenPenalizesPlayer'
    if (value === 8) return 'whenSuspendsPlayer'
    if (value === 14) return 'whenGeneralMarket'
    if (value === 20) return 'whenPlaysWhot'
    return 'whenPlaysCard'
  }

  /* =========================================================
     Commit Pending Play & Advance Turn
     ========================================================= */

  const commitPendingPlay = useCallback(
    (state: GameState, play: PendingPlay): GameState => {
      const nextState = { ...state }
      setCardsPlayedCount((c) => c + 1)
      const winningPlayer = resolveCommittedPlay(nextState, play)

      if (winningPlayer) {
        if (winningPlayer.isHuman) {
          const bot = getBot('ruthless')
          const reaction = getRandomMessage(bot, 'whenPlayerWins')
          nextState.turnLog.push(`Ruthless: ${reaction}`)
          speechEngine.speakEvent(bot.name, 'whenPlayerWins')
        } else {
          const bot = getBot(winningPlayer.botTier)
          const reaction = getRandomMessage(bot, 'whenBotWins')
          nextState.turnLog.push(`${winningPlayer.name}: ${reaction}`)
          speechEngine.speakEvent(winningPlayer.name, 'whenBotWins')
        }

        playWin()
        if (winningPlayer.isHuman) {
          setSessionWins((w) => ({ ...w, user: w.user + 1 }))
        } else {
          setSessionWins((w) => ({ ...w, bots: w.bots + 1 }))
        }
      }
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
      playPenaltyHit()
      if (!outcome.wasIllegal && state.pendingPlay) {
        return commitPendingPlay(state, state.pendingPlay)
      }
      return state
    })
  }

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
          playPenaltyHit()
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
      playCardSlap()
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
        namedSuit: namedSuit ?? null,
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
      const event: ReactionEvent = humanPlayer.hand.length === 3
        ? 'whenPlayerHasTwoCards'
        : 'whenPlayerPlaysCard'
      const speech = speakBotEvent(reactingBot.id, reactingBot.name, event)
      if (!speech) showBotThought(reactingBot.id, getRandomMessage(personality, event))
    }

    if (humanPlayer.hand.length === 2 && !humanPlayer.calledLastCard) {
      setGameState((prev) => {
        const state = {
          ...prev,
          deck: [...prev.deck],
          discardPile: [...prev.discardPile],
          players: prev.players.map((player) => ({ ...player, hand: [...player.hand] })),
          turnLog: [...prev.turnLog],
        }
        if (applyLastCardPenalty(state, 0) > 0) playPenaltyHit()
        return state
      })
    }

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
    playCardDraw()

    setGameState((prev) => {
      const state = {
        ...prev,
        deck: [...prev.deck],
        discardPile: [...prev.discardPile],
        players: prev.players.map((p) => ({ ...p, hand: [...p.hand] })),
        turnLog: [...prev.turnLog],
      }

      const isPenaltyDraw = state.pendingPenalty > 0
      resolveTurnDraw(state, 0)
      if (isPenaltyDraw) playPenaltyHit()
      return state
    })
  }

  const handlePassTurn = () => {
    if (!isHumanTurn || !hasDrawnThisTurn) return
    setGameState((prev) => {
      const state = { ...prev, turnLog: [...prev.turnLog] }
      resolvePassTurn(state, 0)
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
          const botDecision = selectBotCard({
            botName: ai.name,
            botHand: ai.hand,
            topCard: top,
            activeSuit: state.activeSuit,
            opponentHandCount: state.players.find((p) => p.isHuman)?.hand.length || 4,
            pendingPenalty: state.pendingPenalty,
            penaltyType: state.penaltyType,
            playerElo: userRating,
            botDifficulty: ai.botTier,
          })

          if (botDecision && botDecision.card) {
            const { card, namedSuit } = botDecision

            if (card.isWild || card.value === 20) {
              playWhot()
            } else {
              playCardSlap()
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

            // Use getCardActionReaction to pick the EXACT matching voice reaction and suit callout!
            const reaction = getCardActionReaction(ai.name, card, isDefending, namedSuit)
            const event = reactionEventForCard(card.value, isDefending)

            // Ruthless taunt: 15% chance to fire trash-talk BEFORE the card hits the table
            if (ai.botTier === 'ruthless' && Math.random() < 0.15) {
              const taunt = getRandomReaction(ai.name, 'randomTrashTalk') ?? getRandomTrashTalk(personality)
              showBotThought(ai.id, taunt.subtitle, 3500)
              state.turnLog.push(`${ai.name}: ${taunt.subtitle}`)
            } else if (Math.random() < 0.20 && !isDefending && card.value !== 20) {
              const speech = speakBotEvent(ai.id, ai.name, 'randomTrashTalk')
              state.turnLog.push(`${ai.name}: ${speech?.subtitle ?? getRandomTrashTalk(personality)}`)
            } else {
              const speech = speakBotEvent(ai.id, ai.name, event, namedSuit ?? undefined, reaction)
              state.turnLog.push(`${ai.name}: ${speech?.subtitle ?? reaction?.subtitle ?? getRandomMessage(personality, event)}`)
            }

            const previousTopDiscard = state.discardPile[state.discardPile.length - 1] || null
            state.discardPile.push(card)

            const play: PendingPlay = {
              playerIndex: aiPlayerIndex,
              card,
              namedSuit: namedSuit ?? null,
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
            playCardDraw()
            const wasPenaltyDraw = state.pendingPenalty > 0
            resolveTurnDraw(state, aiPlayerIndex, true)
            if (wasPenaltyDraw) playPenaltyHit()
            const speech = speakBotEvent(ai.id, ai.name, 'whenForcedToDraw')
            state.turnLog.push(`${ai.name}: ${speech?.subtitle ?? getRandomMessage(getBot(ai.botTier), 'whenForcedToDraw')}`)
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
  }, [currentTurnIndex, status, currentPlayer, commitPendingPlay, userRating])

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
    <div className="whot-page nf-shell">
      <LiquidReveal />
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
            <button
              type="button"
              className={`whot-btn whot-audio-toggle-btn ${muted ? 'is-muted' : ''}`}
              onClick={() => {
                const next = toggleMute()
                setMutedState(next)
              }}
              aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
              title={muted ? 'Unmute game audio' : 'Mute game audio'}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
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
            <Link to="/whot/menu" className="whot-btn">
              Menu
            </Link>
          </div>
        </header>

        {startingNotice && (
          <div className="whot-banner-alert glass-panel info" role="status">{startingNotice}</div>
        )}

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
                      className={`player-slot panel-opponent ${players.findIndex((p) => p.id === opponent.id) === currentTurnIndex ? 'is-active' : ''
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
                </div>

                <div className="table-center">
                  <div className="pile-group panel-draw-market">
                    <div className={`whot-deck-stack card-back-${profile?.cardBackId ?? 'classic'}`}>
                      {deck.length > 20 && <div className={`whot-deck-layer whot-deck-layer-4 card-back-${profile?.cardBackId ?? 'classic'}`} />}
                      {deck.length > 12 && <div className={`whot-deck-layer whot-deck-layer-3 card-back-${profile?.cardBackId ?? 'classic'}`} />}
                      {deck.length > 6 && <div className={`whot-deck-layer whot-deck-layer-2 card-back-${profile?.cardBackId ?? 'classic'}`} />}
                      {deck.length > 1 && <div className={`whot-deck-layer whot-deck-layer-1 card-back-${profile?.cardBackId ?? 'classic'}`} />}
                      <div className={`whot-deck-top card-back-${profile?.cardBackId ?? 'classic'}`}><span>WHOT</span></div>
                      {pendingPenalty > 0 && <div className="nf-penalty-badge">+{pendingPenalty}</div>}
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

            <div className={`game-table table-theme-${profile?.tableThemeId ?? 'lagos_green'}${players.length >= 5 ? ' has-arc-layout' : ''}${players.some((player) => player.hand.length === 1) ? ' is-last-card-panic' : ''}${pendingPenalty ? ' has-pending-penalty' : ''}`}>
              <div className="nf-table-hud">
                <div className="nf-mono nf-hud-telemetry">
                  Session <b>#{sessionId.toUpperCase()}</b> · Mode <b>{mode}</b> · Played <b>{cardsPlayedCount}</b> ·{' '}
                  <span className={isHumanTurn ? 'mint' : 'gold'}>
                    {isHumanTurn ? 'Your turn' : `${currentPlayer?.name ?? 'Bot'} playing`}
                  </span>
                </div>
                <div className="nf-hud-seats" aria-label="Table seats">
                  {players.map((seat, idx) => (
                    <div key={seat.id} className={`nf-seat-pill ${idx === currentTurnIndex ? 'turn' : ''}`}>
                      <span className="ava">{seat.name.charAt(0).toUpperCase()}</span>
                      <span className="who">{seat.isHuman ? 'You' : seat.name}</span>
                      <span className="cnt">{seat.hand.length}c</span>
                    </div>
                  ))}
                </div>
              </div>

              <OpponentBar
                opponents={opponents}
                currentTurnIndex={currentTurnIndex}
                allPlayers={players}
                botThoughts={botThoughts}
              />

              <div className="zone-opp-left">
                {opponents[0] ? (
                  <OpponentSeat
                    player={opponents[0]}
                    isCurrentTurn={players.findIndex((p) => p.id === opponents[0].id) === currentTurnIndex}
                    thought={botThoughts[opponents[0].id]}
                  />
                ) : (
                  <EmptySeat label="Seat 2 (Open)" />
                )}
              </div>

              <div className="zone-opp-top">
                {opponents[1] ? (
                  <OpponentSeat
                    player={opponents[1]}
                    isCurrentTurn={players.findIndex((p) => p.id === opponents[1].id) === currentTurnIndex}
                    thought={botThoughts[opponents[1].id]}
                  />
                ) : (
                  <EmptySeat label="Seat 3 (Open)" />
                )}
              </div>

              <div className="zone-opp-right">
                {opponents[2] ? (
                  <OpponentSeat
                    player={opponents[2]}
                    isCurrentTurn={players.findIndex((p) => p.id === opponents[2].id) === currentTurnIndex}
                    thought={botThoughts[opponents[2].id]}
                  />
                ) : (
                  <EmptySeat label="Seat 4 (Open)" />
                )}
              </div>

              <div className="whot-seat-row">
                <div className="zone-seat-left">
                  <EmptySeat label="Seat 5 (Open)" />
                </div>

                <div className="zone-seat-right">
                  <EmptySeat label="Seat 6 (Open)" />
                </div>
              </div>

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

              <div className="zone-actionlog">
                {latestMessage && (
                  <div key={latestMessage} className="whot-action-log-strip glass-panel">
                    <span className="whot-action-log-caret">&gt;</span>
                    <span className="whot-action-log-messages">
                      {turnLog.slice(-2).map((message, index) => (
                        <span key={`${message}-${index}`} className={message.includes(': ') ? 'bot-reaction' : ''}>
                          {message}
                        </span>
                      ))}
                    </span>
                  </div>
                )}
                <ChatDrawer messages={turnLog} />
              </div>

              <div className="zone-hand">
                <PlayerIdentityBadge
                  rating={userRating}
                  name={profile?.displayName || 'You'}
                  isAdmin={isAdmin}
                  className="single-player-identity"
                  photoURL={profile?.photoURL}
                  avatarId={profile?.avatarId}
                  avatarType={profile?.avatarStyle}
                  avatarFrameId={profile?.avatarFrameId}
                  titleId={profile?.titleId}
                  badgeId={profile?.badgeId}
                  showcaseBadgeIds={profile?.showcaseBadgeIds}
                />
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

        <SuitPicker isOpen={showSuitPicker} onSelectSuit={handleSelectWildSuit} />
        <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />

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

              <div className="whot-stats-summary" style={{ marginTop: 12 }}>
                <div className="whot-stat-item glass-panel" style={{ width: '100%' }}>
                  <span className="whot-stat-label" style={{ marginBottom: 6, fontWeight: 700 }}>Remaining Hand Points</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: '100%', fontSize: '0.85rem' }}>
                    {players.map((p) => {
                      const pts = calculateHandPoints(p.hand)
                      return (
                        <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                          <span>{p.name} ({p.hand.length} cards)</span>
                          <span style={{ fontWeight: 600, color: pts === 0 ? '#2dd4bf' : '#94a3b8' }}>
                            {pts === 0 ? '0 pts (Winner)' : `${pts} pts`}
                          </span>
                        </div>
                      )
                    })}
                  </div>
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

        <footer className="whot-footer glass-panel">
          <span>SESSION: {sessionId} • {sessionDate}</span>
          <span className="whot-footer-version">WHOT - NAIJA VARIANT - v1.0</span>
        </footer>
      </main>
    </div>
  )
}

export default WhotGame