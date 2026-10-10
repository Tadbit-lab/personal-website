import React, { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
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
                transition={{ type: 'spring', stiffness: 340, damping: 26 }}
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
        {hand.map((card, index) => {
          const playable =
            isPlayerTurn &&
            isCardPlayable(card, topDiscard, activeSuit, pendingPenalty, penaltyType)

          return (
            <div
              key={card.id}
              className={`whot-card-wrapper ${playable ? 'playable' : 'not-playable'} ${selectedCardId === card.id ? 'selected' : ''}`}
              style={{ zIndex: index + 1 }}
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
            </div>
          )
        })}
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
