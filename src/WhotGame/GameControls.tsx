import React from 'react'
import { toggleMute } from './soundEngine'

interface GameControlsProps {
  isPlayerTurn: boolean
  hasDrawnThisTurn: boolean
  pendingPenalty: number
  playerHandCount: number
  calledLastCard: boolean
  muted: boolean
  onDrawCard: () => void
  onPassTurn: () => void
  onToggleLastCard: () => void
  onMuteChange: (muted: boolean) => void
  onOpenRules: () => void
}

const GameControls: React.FC<GameControlsProps> = ({
  isPlayerTurn,
  hasDrawnThisTurn,
  pendingPenalty,
  playerHandCount,
  calledLastCard,
  muted,
  onDrawCard,
  onPassTurn,
  onToggleLastCard,
  onMuteChange,
  onOpenRules,
}) => {
  const handleToggleMute = () => {
    const next = toggleMute()
    onMuteChange(next)
  }

  return (
    <div className="whot-controls-bar glass-panel">
      <button
        type="button"
        className="whot-btn primary"
        onClick={onDrawCard}
        disabled={!isPlayerTurn || hasDrawnThisTurn}
      >
        {pendingPenalty > 0 ? `Draw Penalty (${pendingPenalty})` : 'Pick Card'}
      </button>

      <button
        type="button"
        className="whot-btn"
        onClick={onPassTurn}
        disabled={!isPlayerTurn || !hasDrawnThisTurn}
      >
        Pass Turn
      </button>

      {/* Call Last Card Button */}
      <button
        type="button"
        className={`whot-btn alert ${calledLastCard ? 'active-toggle' : ''}`}
        onClick={onToggleLastCard}
        title="Must call before playing your second-to-last card (when holding 2 cards)"
        disabled={playerHandCount > 2 || playerHandCount <= 0}
      >
        {calledLastCard ? 'Last Card Called' : 'Call Last Card'}
      </button>

      {/* Rules button */}
      <button
        type="button"
        className="whot-btn"
        onClick={onOpenRules}
        title="How to play"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        Rules
      </button>

      {/* Sound Toggle Button with SVG Speaker */}
      <button
        type="button"
        className={`whot-btn ${muted ? 'alert' : ''}`}
        onClick={handleToggleMute}
        title={muted ? 'Unmute game sounds' : 'Mute game sounds'}
      >
        {muted ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <line x1="23" y1="9" x2="17" y2="15" />
            <line x1="17" y1="9" x2="23" y2="15" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
        )}
        <span>{muted ? 'Muted' : 'Sound'}</span>
      </button>
    </div>
  )
}

export default GameControls
