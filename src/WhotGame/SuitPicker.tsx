import React from 'react'
import { ShapeIcon } from './Card'
import { Suit } from './whotDeck'

interface SuitPickerProps {
  isOpen: boolean
  onSelectSuit: (suit: Suit) => void
}

const SUITS: Suit[] = ['circles', 'crosses', 'squares', 'triangles', 'stars']

const SuitPicker: React.FC<SuitPickerProps> = ({ isOpen, onSelectSuit }) => {
  if (!isOpen) return null

  return (
    <div className="whot-modal-backdrop">
      <div className="whot-modal-card glass-panel">
        <h2>WHOT! Choose Next Suit</h2>
        <p>You played a 20. Select the required suit for the next player:</p>

        <div className="whot-suit-picker-grid">
          {SUITS.map((suit) => (
            <button
              key={suit}
              type="button"
              className="whot-suit-choice-btn glass-panel"
              onClick={() => onSelectSuit(suit)}
            >
              <ShapeIcon suit={suit} size={24} />
              <span>{suit}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default SuitPicker
