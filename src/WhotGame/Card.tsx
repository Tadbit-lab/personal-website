import React from 'react'
import { motion } from 'framer-motion'
import { Card as CardType, Suit } from './whotDeck'

interface CardProps {
  card: CardType
  onClick?: () => void
  isPlayable?: boolean
  className?: string
  style?: React.CSSProperties
}

export function ShapeIcon({ suit, size = 12 }: { suit: Suit; size?: number }) {
  if (suit === 'circles')   return <span className="shape-pip shape-circle"   style={{ width: size, height: size }} />
  if (suit === 'squares')   return <span className="shape-pip shape-square"   style={{ width: size, height: size }} />
  if (suit === 'triangles') return <span className="shape-pip shape-triangle" style={{ width: size + 2, height: size }} />
  if (suit === 'crosses')   return <span className="shape-pip shape-cross"    style={{ width: size, height: size }} />
  if (suit === 'stars') {
    return (
      <svg className="shape-pip shape-star" style={{ width: size + 2, height: size + 2 }} viewBox="0 0 24 24">
        <polygon points="12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9" />
      </svg>
    )
  }
  return null
}

const springTransition = { type: 'spring' as const, stiffness: 380, damping: 22 }

const Card: React.FC<CardProps> = ({ card, onClick, isPlayable = true, className = '', style }) => {
  const isWild = card.isWild || card.value === 20

  const renderBody = () => {
    if (isWild) {
      return (
        <div className="whot-wild-center">
          <span className="whot-wild-wordmark">20</span>
          <span className="whot-wild-sub">WHOT</span>
        </div>
      )
    }
    if (card.isAction) {
      return (
        <div className="whot-action-center">
          <ShapeIcon suit={card.suit} size={20} />
          <span className="whot-action-title">{card.label}</span>
        </div>
      )
    }
    const pipCount = card.value
    const pips = Array.from({ length: pipCount }).map((_, i) => (
      <ShapeIcon key={i} suit={card.suit} size={11} />
    ))
    return <div className={`whot-pip-grid count-${pipCount}`}>{pips}</div>
  }

  return (
    <motion.div
      className={`whot-card ${isWild ? 'is-wild' : ''} ${className}`}
      onClick={isPlayable ? onClick : undefined}
      style={style}
      whileHover={isPlayable ? { scale: 1.07, y: -6 } : undefined}
      whileTap={isPlayable   ? { scale: 0.97, y: -2 } : undefined}
      transition={springTransition}
    >
      <div className="whot-card-corner top-left">
        <span>{card.value}</span>
        <ShapeIcon suit={card.suit} size={7} />
      </div>
      <div className="whot-card-body">{renderBody()}</div>
      <div className="whot-card-corner bottom-right">
        <span>{card.value}</span>
        <ShapeIcon suit={card.suit} size={7} />
      </div>
    </motion.div>
  )
}

export default Card
