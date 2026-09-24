import React, { useEffect, useState } from 'react'
import { PendingPlay } from './whotDeck'

interface ChallengeWindowProps {
  pendingPlay: PendingPlay
  onChallenge: () => void
  onTimeout: () => void
  playerName: string
}

const CHALLENGE_DURATION_SECONDS = 5

const ChallengeWindow: React.FC<ChallengeWindowProps> = ({
  pendingPlay,
  onChallenge,
  onTimeout,
  playerName,
}) => {
  const [secondsRemaining, setSecondsRemaining] = useState(CHALLENGE_DURATION_SECONDS)

  useEffect(() => {
    setSecondsRemaining(CHALLENGE_DURATION_SECONDS)
    const startTime = Date.now()

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000)
      const remaining = Math.max(0, CHALLENGE_DURATION_SECONDS - elapsed)
      setSecondsRemaining(remaining)

      if (remaining <= 0) {
        clearInterval(interval)
        onTimeout()
      }
    }, 200)

    return () => clearInterval(interval)
  }, [pendingPlay.timestamp, onTimeout])

  return (
    <div className="whot-challenge-bar">
      <div className="whot-challenge-countdown">
        <div className="whot-countdown-ring">
          <span>{secondsRemaining}</span>
        </div>
        <span>Reviewing {playerName}&apos;s play: {pendingPlay.card.value} of {pendingPlay.card.suit.toUpperCase()}</span>
      </div>

      <button type="button" className="whot-challenge-btn" onClick={onChallenge}>
        Challenge Play
      </button>
    </div>
  )
}

export default ChallengeWindow
