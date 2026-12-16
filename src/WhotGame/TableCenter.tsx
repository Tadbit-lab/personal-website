import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Card, { ShapeIcon } from './Card'
import { Card as CardType, PenaltyType, Suit } from './whotDeck'

interface TableCenterProps {
  deckCount: number
  cardBackId?: string
  discardPile: CardType[]
  activeSuit: Suit | null
  pendingPenalty: number
  penaltyType: PenaltyType
  isPlayerTurn: boolean
  onDrawDeck: () => void
  children?: React.ReactNode
}

const TableCenter: React.FC<TableCenterProps> = ({
  deckCount,
  cardBackId = 'classic',
  discardPile,
  activeSuit,
  pendingPenalty,
  penaltyType,
  isPlayerTurn,
  onDrawDeck,
  children,
}) => {
  const topDiscard = discardPile[discardPile.length - 1] || null
  const underDiscard1 = discardPile.length > 1 ? discardPile[discardPile.length - 2] : null
  const underDiscard2 = discardPile.length > 2 ? discardPile[discardPile.length - 3] : null
  const underDiscard3 = discardPile.length > 3 ? discardPile[discardPile.length - 4] : null

  const effectiveSuit = activeSuit || (topDiscard ? topDiscard.suit : null)

  return (
    <div className="whot-center-arena">
      {/* Draw Market Pile with 4 visible deck thickness slivers */}
      <motion.div
        className="whot-deck-area"
        onClick={isPlayerTurn ? onDrawDeck : undefined}
        title={isPlayerTurn ? 'Click to draw card from Market' : 'Draw Market pile'}
        whileHover={isPlayerTurn ? { scale: 1.05, y: -4 } : undefined}
        whileTap={isPlayerTurn ? { scale: 0.94, y: 1 } : undefined}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
      >
        <div className={`whot-deck-stack card-back-${cardBackId}`}>
          {deckCount > 20 && <div className={`whot-deck-layer whot-deck-layer-4 card-back-${cardBackId}`} />}
          {deckCount > 12 && <div className={`whot-deck-layer whot-deck-layer-3 card-back-${cardBackId}`} />}
          {deckCount > 6 && <div className={`whot-deck-layer whot-deck-layer-2 card-back-${cardBackId}`} />}
          {deckCount > 1 && <div className={`whot-deck-layer whot-deck-layer-1 card-back-${cardBackId}`} />}
          <div className={`whot-deck-top card-back-${cardBackId}`}>
            <span>WHOT</span>
          </div>
          {pendingPenalty > 0 && (
            <div className="nf-penalty-badge" aria-label={`Pending penalty: plus ${pendingPenalty}`}>
              +{pendingPenalty}
            </div>
          )}
        </div>
        <span className="whot-deck-label">{deckCount} in Market</span>
      </motion.div>

      {/* Discard Pile with Faint Felt Play Zone Outline */}
      <div className="whot-discard-felt-zone">
        <div className="whot-discard-stack">
          {underDiscard3 && (
            <div className="whot-discard-offset-3">
              <Card card={underDiscard3} isPlayable={false} />
            </div>
          )}
          {underDiscard2 && (
            <div className="whot-discard-offset-2">
              <Card card={underDiscard2} isPlayable={false} />
            </div>
          )}
          {underDiscard1 && (
            <div className="whot-discard-offset-1">
              <Card card={underDiscard1} isPlayable={false} />
            </div>
          )}
          <AnimatePresence mode="popLayout">
            {topDiscard && (
              <motion.div
                key={topDiscard.id}
                className="whot-discard-top whot-discard-card whot-discard-hero"
                initial={{ opacity: 0, scale: 0.85, y: -28, rotate: -3 }}
                animate={{ opacity: 1, scale: 1.15, y: 0, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              >
                <Card card={topDiscard} isPlayable={false} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <span className="whot-deck-label">Played Card</span>
      </div>

      {/* Status Bar */}
      <div className="whot-status-column">
        <div className="whot-status-strip glass-panel">
          <div className="whot-active-suit-badge">
            <span>Active Suit:</span>
            {effectiveSuit && effectiveSuit !== 'whot' ? (
              <span className="whot-suit-symbol">
                <ShapeIcon suit={effectiveSuit} size={14} />
                <span style={{ textTransform: 'capitalize', marginLeft: 4 }}>{effectiveSuit}</span>
              </span>
            ) : (
              <span>Any Suit</span>
            )}
          </div>

          {pendingPenalty > 0 && (
            <div className="whot-penalty-alert">
              Draw {pendingPenalty} ({penaltyType === 'two' ? '2s' : '5s'})
            </div>
          )}
        </div>
      </div>

      {/* Challenge Window Slot */}
      {children}
    </div>
  )
}

export default TableCenter
