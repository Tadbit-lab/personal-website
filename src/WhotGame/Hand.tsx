import React from 'react'
import Card from './Card'
import { Card as CardType, isCardPlayable, PenaltyType, Suit } from './whotDeck'

interface HandProps {
  hand: CardType[]
  topDiscard: CardType | null
  activeSuit: Suit | null
  pendingPenalty: number
  penaltyType: PenaltyType
  isPlayerTurn: boolean
  onPlayCard: (card: CardType) => void
  selectedCardId: string | null
  onSelectCard: (cardId: string | null) => void
}

const Hand: React.FC<HandProps> = ({
  hand,
  topDiscard,
  activeSuit,
  pendingPenalty,
  penaltyType,
  isPlayerTurn,
  onPlayCard,
  selectedCardId,
  onSelectCard,
}) => {
  return (
    <div className="whot-hand-container">
      <div className="whot-hand-fanned">
        {hand.map((card, index) => {
          const playable =
            isPlayerTurn &&
            isCardPlayable(card, topDiscard, activeSuit, pendingPenalty, penaltyType)

          return (
            <div
              key={card.id}
              className={`whot-card-wrapper ${playable ? 'playable' : 'not-playable'} ${selectedCardId === card.id ? 'selected' : ''}`}
              style={{ zIndex: index + 1 }}
              onClick={() => {
                if (selectedCardId === card.id && playable) {
                  onPlayCard(card)
                  onSelectCard(null)
                } else {
                  onSelectCard(card.id)
                }
              }}
              onTouchStart={(event) => {
                event.preventDefault()
                if (selectedCardId === card.id && playable) {
                  onPlayCard(card)
                  onSelectCard(null)
                } else {
                  onSelectCard(card.id)
                }
              }}
            >
              <Card
                card={card}
                isPlayable={playable}
                className={selectedCardId === card.id ? 'selected' : ''}
              />
            </div>
          )
        })}
      </div>
      <span className="taps-hint">Tap a card to select, then tap it again to play</span>
    </div>
  )
}

export default Hand
