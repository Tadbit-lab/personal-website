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
}

const Hand: React.FC<HandProps> = ({
  hand,
  topDiscard,
  activeSuit,
  pendingPenalty,
  penaltyType,
  isPlayerTurn,
  onPlayCard,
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
              className={`whot-card-wrapper ${playable ? 'playable' : 'not-playable'}`}
              style={{ zIndex: index + 1 }}
            >
              <Card
                card={card}
                isPlayable={playable}
                onClick={() => {
                  if (playable) onPlayCard(card)
                }}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default Hand
