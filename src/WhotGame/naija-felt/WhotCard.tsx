import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import type { Suit } from '../whotDeck'

export type WhotCardSuit = Suit | 'circle' | 'triangle' | 'cross' | 'square' | 'star'

export interface WhotCardProps {
  suit: WhotCardSuit
  value: number
  size?: number | 'sm' | 'md' | 'lg' | 'hero'
  gold?: boolean
  callSuitLabel?: string
  isPlayable?: boolean
  isSelected?: boolean
  flat?: boolean
  className?: string
  style?: React.CSSProperties
  onClick?: () => void
}

const SIZE_MAP: Record<'sm' | 'md' | 'lg' | 'hero', number> = {
  sm: 88,
  md: 132,
  lg: 190,
  hero: 240,
}

function normalizeSuit(suit: WhotCardSuit): 'circle' | 'triangle' | 'cross' | 'square' | 'star' | 'whot' {
  if (suit === 'circles' || suit === 'circle') return 'circle'
  if (suit === 'triangles' || suit === 'triangle') return 'triangle'
  if (suit === 'crosses' || suit === 'cross') return 'cross'
  if (suit === 'squares' || suit === 'square') return 'square'
  if (suit === 'stars' || suit === 'star') return 'star'
  return 'whot'
}

export function WhotSuitGlyph({ suit, className }: { suit: WhotCardSuit; className?: string }) {
  const s = normalizeSuit(suit)
  if (s === 'circle') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="7.2" />
      </svg>
    )
  }
  if (s === 'triangle') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M12 3l9.5 17.5H2.5z" />
      </svg>
    )
  }
  if (s === 'cross') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" />
      </svg>
    )
  }
  if (s === 'square') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <rect x="4.6" y="4.6" width="14.8" height="14.8" rx="1.6" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 1.8l2.9 6.4 7 .8-5.2 4.8 1.4 6.9-6.1-3.5-6.1 3.5 1.4-6.9L2.1 9l7-.8z" />
    </svg>
  )
}

/**
 * WhotCard — sleek 3D cream-faced Nigerian Whot card with corner indices,
 * geometric pips (min(value, 14)), glass sheen, and 3D thickness edge.
 */
export default function WhotCard({
  suit,
  value,
  size = 'md',
  gold = false,
  callSuitLabel = 'call suit',
  isPlayable = true,
  isSelected = false,
  flat = false,
  className = '',
  style,
  onClick,
}: WhotCardProps) {
  const reducedMotion = useReducedMotion()
  const cw = typeof size === 'number' ? size : SIZE_MAP[size]
  const isWild = value === 20 || suit === 'whot'
  const pipCount = Math.min(Math.max(value, 1), 14)
  const cols = pipCount >= 10 ? 3 : pipCount >= 5 ? 2 : Math.max(pipCount, 1)
  const rows = Math.ceil(pipCount / cols)

  return (
    <motion.div
      className={`nf-wcard ${gold ? 'is-gold' : ''} ${flat ? 'is-flat' : ''} ${!isPlayable ? 'is-disabled' : ''} ${isSelected ? 'is-selected' : ''} ${className}`.trim()}
      style={{ '--cw': `${cw}px`, ...style } as React.CSSProperties}
      onClick={isPlayable ? onClick : undefined}
      whileHover={
        !reducedMotion && isPlayable
          ? { rotateY: 0, rotateX: 0, y: -12, scale: 1.03 }
          : undefined
      }
      whileTap={!reducedMotion && isPlayable ? { scale: 0.97, y: -4 } : undefined}
      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
    >
      <div className="face">
        {isWild ? (
          <>
            <span className="idx">
              <span>20</span>
            </span>
            <WhotSuitGlyph suit="star" className="bigstar" />
            <div className="wm">WHOT</div>
            <div className="call">{callSuitLabel}</div>
            <span className="idx b">
              <span>20</span>
            </span>
          </>
        ) : (
          <>
            <span className="idx">
              <span>{value}</span>
              <WhotSuitGlyph suit={suit} className="idx-pip" />
            </span>
            <div
              className="pips"
              style={{
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: pipCount }, (_, i) => (
                <WhotSuitGlyph key={i} suit={suit} />
              ))}
            </div>
            <span className="idx b">
              <span>{value}</span>
              <WhotSuitGlyph suit={suit} className="idx-pip" />
            </span>
          </>
        )}
      </div>
      <div className="gloss" />
      <div className="edge3d" />
    </motion.div>
  )
}
