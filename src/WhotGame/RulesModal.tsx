import React from 'react'
import { Link } from 'react-router-dom'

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
          <p>Match the top card by shape or number, or play a Whot 20 and name the next shape. The standard deck has 54 cards; Star cards score double.</p>
          <p><strong>1 Hold On:</strong> play again. <strong>2 Pick Two</strong> and <strong>5 Pick Three:</strong> stack the same number; otherwise draw the full penalty. <strong>8 Suspension:</strong> skip the next player. A Star 8 skips the next two. <strong>14 General Market:</strong> everyone else draws one.</p>
          <p>Call Last Card when you are down to two cards, before playing one. Forgetting it costs two market cards. The first player to empty their hand wins.</p>
        </div>
        <Link to="/whot/rules" className="whot-btn" onClick={onClose} style={{ marginTop: 12, justifyContent: 'center' }}>
          Open interactive rules
        </Link>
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
