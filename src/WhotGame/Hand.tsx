import React, { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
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

/** Returns true if the viewport is < 768px wide */
function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.innerWidth < 768)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const handler = (e: MediaQueryListEvent) => setMobile(e.matches)
    mq.addEventListener('change', handler)
    setMobile(mq.matches)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return mobile
}

// ── Mobile swipeable bottom sheet ────────────────────────────────────────────
function MobileHandSheet({
  hand,
  topDiscard,
  activeSuit,
  pendingPenalty,
  penaltyType,
  isPlayerTurn,
  onPlayCard,
  selectedCardId,
  onSelectCard,
}: HandProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const prefersReducedMotion = useReducedMotion()

  // Drag-to-scroll touch handler
  const touchStart = useRef<number | null>(null)
  const scrollStart = useRef<number>(0)

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    touchStart.current = e.touches[0].clientX
    scrollStart.current = scrollRef.current?.scrollLeft || 0
  }, [])

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    if (touchStart.current === null || !scrollRef.current) return
    const dx = touchStart.current - e.touches[0].clientX
    scrollRef.current.scrollLeft = scrollStart.current + dx
  }, [])

  const onTouchEnd = useCallback(() => {
    touchStart.current = null
  }, [])

  return (
    <div className="whot-hand-mobile-sheet" role="region" aria-label="Your hand">
      <div
        className="whot-hand-scroll-row"
        ref={scrollRef}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <AnimatePresence initial={false}>
          {hand.map((card, index) => {
            const playable =
              isPlayerTurn &&
              isCardPlayable(card, topDiscard, activeSuit, pendingPenalty, penaltyType)

            return (
              <motion.div
                key={card.id}
                className={`whot-card-wrapper ${playable ? 'playable' : 'not-playable'} ${selectedCardId === card.id ? 'selected' : ''}`}
                style={{ zIndex: index + 1, flexShrink: 0 }}
                initial={{ opacity: 0, y: 24, scale: 0.85 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.8 }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2, ease: 'easeOut' }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (selectedCardId === card.id && playable) {
                    onPlayCard(card)
                    onSelectCard(null)
                  } else {
                    onSelectCard(card.id)
                  }
                }}
              >
                <Card card={card} isPlayable={playable} className={selectedCardId === card.id ? 'selected' : ''} />
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
      <p className="taps-hint">Swipe to browse · tap to select · tap again to play</p>
    </div>
  )
}

// ── Fan geometry helpers ──────────────────────────────────────────────────────
function fanLayout(index: number, total: number) {
  const maxSpread = Math.min(total * 3.5, 28) // degrees total arc
  const half = (total - 1) / 2
  const t = total <= 1 ? 0 : (index - half) / half // -1 to 1
  const rotation = t * (maxSpread / 2)
  // Parabolic lift so edges dip, center stays highest
  const yOffset = t * t * 18
  return { rotation, yOffset }
}

// ── Desktop fanned hand ───────────────────────────────────────────────────────
function DesktopHand({
  hand,
  topDiscard,
  activeSuit,
  pendingPenalty,
  penaltyType,
  isPlayerTurn,
  onPlayCard,
  selectedCardId,
  onSelectCard,
}: HandProps) {
  return (
    <div className="whot-hand-container">
      <div className="whot-hand-fanned">
        <AnimatePresence initial={false}>
          {hand.map((card, index) => {
            const playable =
              isPlayerTurn &&
              isCardPlayable(card, topDiscard, activeSuit, pendingPenalty, penaltyType)
            const { rotation, yOffset } = fanLayout(index, hand.length)
            const isSelected = selectedCardId === card.id

            return (
              <motion.div
                key={card.id}
                className={`whot-card-wrapper ${playable ? 'playable' : 'not-playable'} ${isSelected ? 'selected' : ''}`}
                style={{ zIndex: isSelected ? 999 : index + 1, transformOrigin: 'bottom center' }}
                initial={{ opacity: 0, y: 40, scale: 0.8, rotate: 0 }}
                animate={{
                  opacity: 1,
                  rotate: isSelected ? 0 : rotation,
                  y: isSelected ? -22 : yOffset,
                  scale: isSelected ? 1.08 : 1,
                }}
                exit={{ opacity: 0, y: 50, scale: 0.7, rotate: rotation * 1.5 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                whileHover={playable && !isSelected ? { y: yOffset - 18, scale: 1.06, zIndex: 998 } : undefined}
                whileTap={playable ? { scale: 0.96 } : undefined}
                onClick={(e) => {
                  e.stopPropagation()
                  if (isSelected && playable) {
                    onPlayCard(card)
                    onSelectCard(null)
                  } else {
                    onSelectCard(card.id)
                  }
                }}
              >
                <Card card={card} isPlayable={playable} className={isSelected ? 'selected' : ''} />
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
      <p className="taps-hint">Tap to select · tap again to play</p>
    </div>
  )
}

// ── Exported component: auto-selects layout by viewport ──────────────────────
const Hand: React.FC<HandProps> = (props) => {
  const isMobile = useIsMobile()
  return isMobile ? <MobileHandSheet {...props} /> : <DesktopHand {...props} />
}

export default Hand
