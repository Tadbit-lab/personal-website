import React from 'react'

interface RulesModalProps {
  isOpen: boolean
  onClose: () => void
}

const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null

  return (
    <div className="whot-modal-backdrop" onClick={onClose}>
      <div className="whot-modal-card glass-panel" onClick={(e) => e.stopPropagation()}>
        <h2>How to Play Whot</h2>
        <div className="whot-rules-text glass-panel">
          <p>
            Match the active card on the table by suit (Circle, Triangle, Cross, Square, Star) or by number.
          </p>
          <p>
            Action cards trigger special effects: 1 (Hold On), 2 (Pick Two), 5 (Pick Three), 8 (Suspension), 14 (General Market), and 20 (Wild Whot to choose any suit).
          </p>
          <p>
            When holding two cards, you must call &ldquo;Last Card&rdquo; before making your play to avoid a market draw penalty.
          </p>
          <p>
            First player to empty their hand wins the game (Check Up).
          </p>
        </div>
        <button
          type="button"
          className="whot-btn primary"
          onClick={onClose}
          style={{ marginTop: 12, justifyContent: 'center' }}
        >
          Got It
        </button>
      </div>
    </div>
  )
}

export default RulesModal
