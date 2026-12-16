import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { BotTier, GameMode } from './whotDeck'

interface SetupScreenProps {
  initialMode: GameMode
  initialBotTiers: Record<string, BotTier>
  onBack: () => void
  onStartGame: (mode: GameMode, botTiers: Record<string, BotTier>) => void
}

const SetupScreen: React.FC<SetupScreenProps> = ({
  initialMode,
  initialBotTiers,
  onBack,
  onStartGame,
}) => {
  const [mode, setMode] = useState<GameMode>(initialMode)
  const [botTiers, setBotTiers] = useState<Record<string, BotTier>>(initialBotTiers)

  // Listen for Escape key to go back
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onBack()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onBack])

  const handleTierChange = (botName: string, tier: BotTier) => {
    setBotTiers((prev) => ({ ...prev, [botName]: tier }))
  }

  return (
    <div className="whot-setup-card glass-panel">
      <div className="whot-setup-header">
        <div className="whot-setup-top-bar">
          <button
            type="button"
            className="whot-btn whot-back-btn"
            onClick={onBack}
            title="Return without starting a new game (Esc)"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>Back</span>
          </button>
          <h2>Whot Setup & Rules</h2>
        </div>
        <p className="whot-tagline">
          54 cards. No mercy. Whot!
          <Link to="/whot/rules" style={{ color: '#63D6AD', marginLeft: 10, textUnderlineOffset: 3 }}>Interactive rules →</Link>
        </p>
      </div>

      {/* Mode Selection */}
      <div className="whot-setup-section">
        <h3>Game Mode</h3>
        <div className="whot-mode-toggle-group">
          <button
            type="button"
            className={`whot-mode-choice-btn glass-panel ${mode === 'standard' ? 'selected glass-panel--pressed' : ''}`}
            onClick={() => setMode('standard')}
          >
            <span className="whot-mode-choice-title">Standard Mode</span>
            <span className="whot-mode-choice-desc">
              Classic Whot rules. Automatic play validation. Casual play.
            </span>
          </button>

          <button
            type="button"
            className={`whot-mode-choice-btn glass-panel ${mode === 'brutality' ? 'selected brutality glass-panel--pressed' : ''}`}
            onClick={() => setMode('brutality')}
          >
            <span className="whot-mode-choice-title" style={{ color: mode === 'brutality' ? 'var(--red)' : undefined }}>
              Brutality Mode
            </span>
            <span className="whot-mode-choice-desc">
              Five-second challenge window per play. Catch illegal plays to force pickup of entire discard pile, or draw 2 on false challenge.
            </span>
          </button>
        </div>
      </div>

      {/* Bot Tiers */}
      <div className="whot-setup-section">
        <h3>Opponent Intelligence</h3>
        <div className="whot-bot-tiers-list">
          {Object.entries(botTiers).map(([name, tier]) => (
            <div key={name} className="whot-bot-tier-row glass-panel">
              <span className="whot-bot-name">{name}</span>
              <select
                className="whot-tier-select"
                value={tier}
                onChange={(e) => handleTierChange(name, e.target.value as BotTier)}
              >
                <option value="chill">Chill (Casual)</option>
                <option value="sharp">Sharp (Tactical)</option>
                <option value="ruthless">Ruthless (Aggressive)</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="whot-setup-actions">
        <button
          type="button"
          className="whot-btn"
          onClick={onBack}
          style={{ flex: 1, justifyContent: 'center' }}
        >
          Cancel
        </button>
        <button
          type="button"
          className="whot-btn primary"
          onClick={() => onStartGame(mode, botTiers)}
          style={{ flex: 2, padding: '12px 24px', fontSize: '0.9375rem', justifyContent: 'center' }}
        >
          Deal Cards & Start Game
        </button>
      </div>
    </div>
  )
}

export default SetupScreen
