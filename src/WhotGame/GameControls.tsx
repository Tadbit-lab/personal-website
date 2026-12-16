import React from 'react'
import { Volume2, VolumeX, HelpCircle } from 'lucide-react'
import { playConfirm, toggleMute } from './audio/soundEngine'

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

  const confirm = (action: () => void) => () => {
    playConfirm()
    action()
  }

  return (
    <div className="whot-controls-bar glass-panel">
      <button
        type="button"
        className="whot-btn primary"
        onClick={confirm(onDrawCard)}
        disabled={!isPlayerTurn || hasDrawnThisTurn}
      >
        {pendingPenalty > 0 ? `Draw Penalty (${pendingPenalty})` : 'Pick Card'}
      </button>

      <button
        type="button"
        className="whot-btn"
        onClick={confirm(onPassTurn)}
        disabled={!isPlayerTurn || !hasDrawnThisTurn}
      >
        Pass Turn
      </button>

      {/* Call Last Card Button */}
      <button
        type="button"
        className={`whot-btn alert ${calledLastCard ? 'active-toggle' : ''}`}
        onClick={confirm(onToggleLastCard)}
        title="Must call before playing your second-to-last card (when holding 2 cards)"
        disabled={playerHandCount > 2 || playerHandCount <= 0}
      >
        {calledLastCard ? 'Last Card Called' : 'Call Last Card'}
      </button>

      {/* Rules button */}
      <button
        type="button"
        className="whot-btn"
        onClick={confirm(onOpenRules)}
        title="How to play"
      >
        <HelpCircle size={15} />
        Rules
      </button>

      {/* Sound Toggle Button with Volume Icon */}
      <button
        type="button"
        className={`whot-btn ${muted ? 'alert' : ''}`}
        onClick={handleToggleMute}
        title={muted ? 'Unmute game sounds' : 'Mute game sounds'}
      >
        {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        <span>{muted ? 'Muted' : 'Sound'}</span>
      </button>
    </div>
  )
}

export default GameControls
