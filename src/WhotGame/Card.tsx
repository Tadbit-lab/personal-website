import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Card as CardType, Suit } from './whotDeck'
import { WhotSuitGlyph } from './naija-felt/WhotCard'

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
  const reducedMotion = useReducedMotion()
  const isWild = card.isWild || card.value === 20
  const pipCount = Math.min(Math.max(card.value, 1), 14)
  const pipColumns = pipCount <= 3 ? 1 : pipCount <= 8 ? 2 : 3
  const pipRows = Math.ceil(pipCount / pipColumns)

  const renderBody = () => {
    if (isWild) {
      return (
        <div className="whot-wild-center">
          <WhotSuitGlyph suit="stars" className="nf-wild-star" />
          <span className="whot-wild-wordmark">WHOT</span>
          <span className="whot-wild-sub">call suit</span>
        </div>
      )
    }
    const pips = Array.from({ length: pipCount }).map((_, i) => (
      <WhotSuitGlyph key={i} suit={card.suit} className="nf-pip-svg" />
    ))
    return (
      <div
        className={`whot-pip-grid count-${pipCount}`}
        style={{
          gridTemplateColumns: `repeat(${pipColumns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${pipRows}, minmax(0, 1fr))`,
        }}
      >
        {pips}
      </div>
    )
  }

  return (
    <motion.div
      className={`whot-card nf-table-card ${isWild ? 'is-wild' : ''} ${className}`}
      onClick={isPlayable ? onClick : undefined}
      style={style}
      whileHover={!reducedMotion && isPlayable ? { scale: 1.07, y: -6 } : undefined}
      whileTap={!reducedMotion && isPlayable ? { scale: 0.97, y: -2 } : undefined}
      transition={springTransition}
    >
      <div className="whot-card-corner top-left">
        <span>{card.value}</span>
        {!isWild && <WhotSuitGlyph suit={card.suit} className="whot-corner-svg" />}
      </div>
      <div className="whot-card-body">{renderBody()}</div>
      <div className="whot-card-corner bottom-right">
        <span>{card.value}</span>
        {!isWild && <WhotSuitGlyph suit={card.suit} className="whot-corner-svg" />}
      </div>
      <div className="nf-card-gloss" aria-hidden="true" />
      <div className="nf-card-edge3d" aria-hidden="true" />
    </motion.div>
  )
}

export default Card
