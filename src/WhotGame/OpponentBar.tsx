import React from 'react'
import { Player } from './whotDeck'
import PlayerIdentityBadge from './PlayerIdentityBadge'
import { isPickableBadgeId } from './badges/badgeCatalog'
import { EmoteGlyph, type EmoteId } from './multiplayer/EmoteWheel'

interface OpponentSeatProps {
  player: Player
  isCurrentTurn: boolean
  className?: string
  thought?: string
  emote?: EmoteId
}

export const OpponentSeat: React.FC<OpponentSeatProps> = ({ player, isCurrentTurn, className = '', thought, emote }) => {
  const cardCount = player.hand.length
  const tier = player.botTier || 'chill'
  const eliminated = cardCount === 0
  const status = eliminated ? 'ELIMINATED' : isCurrentTurn ? 'THINKING...' : 'PLAYING...'
  const stackCount = Math.min(Math.max(cardCount, 3), 6)

  return (
    <div className={`whot-opponent-seat glass-panel ${isCurrentTurn ? 'active-turn' : ''} ${eliminated ? 'eliminated' : ''} ${className}`}>
      {emote && <span className="whot-player-emote" aria-label={`Opponent emote: ${emote}`}><EmoteGlyph id={emote} /></span>}
      {thought && !eliminated && <div className="whot-opponent-thought">{thought}</div>}
      <div className="whot-opponent-header">
        {player.isHuman ? (
          <PlayerIdentityBadge
            rating={player.rating}
            name={player.name}
            isAdmin={player.email?.toLowerCase() === String(import.meta.env.VITE_ADMIN_EMAIL || '').toLowerCase()}
            photoURL={player.photoURL}
            avatarId={player.avatarId}
            avatarType={player.avatarStyle}
            avatarFrameId={player.avatarFrameId}
            titleId={player.titleId}
            badgeId={isPickableBadgeId(player.badgeId) ? player.badgeId : null}
            showcaseBadgeIds={player.showcaseBadgeIds}
            className="whot-opponent-identity"
          />
        ) : <span>{player.name}</span>}
        <span className={`whot-bot-tier-tag ${tier}`}>{player.isHuman ? 'PLAYER' : tier}</span>
      </div>

      <div className="whot-opponent-hand-preview">
        <div className="whot-opponent-stack">
          {Array.from({ length: stackCount }).map((_, i) => (
            <div
              key={i}
              className={`whot-card-mini-back whot-card-mini-back-${i} card-back-${player.cardBackId || 'classic'}`}
            />
          ))}
        </div>
      </div>

      <div className="whot-opponent-badge">
        {cardCount} {cardCount === 1 ? 'card' : 'cards'}
      </div>

      <span className={`whot-opponent-status ${eliminated ? 'eliminated' : isCurrentTurn ? 'thinking' : ''}`}>
        <span className="whot-status-dot" />
        {status}
      </span>

      {eliminated ? (
        <span className="whot-eliminated-badge">ELIMINATED - 1ST PLACE</span>
      ) : cardCount === 1 ? (
        <span className="whot-last-card-flag">LAST CARD!</span>
      ) : null}
    </div>
  )
}

interface OpponentBarProps {
  opponents: Player[]
  currentTurnIndex: number
  allPlayers: Player[]
  botThoughts?: Record<string, string>
  emotes?: Record<string, EmoteId>
}

const OpponentBar: React.FC<OpponentBarProps> = ({ opponents, currentTurnIndex, allPlayers, botThoughts = {}, emotes = {} }) => {
  return (
    <div className="whot-opponents-row-mobile">
      {opponents.map((opponent) => {
        const playerIndex = allPlayers.findIndex((p) => p.id === opponent.id)
        const isCurrentTurn = playerIndex === currentTurnIndex

        return (
          <OpponentSeat
            key={opponent.id}
            player={opponent}
            isCurrentTurn={isCurrentTurn}
            thought={botThoughts[opponent.id]}
            emote={emotes[opponent.id]}
          />
        )
      })}
    </div>
  )
}

export default OpponentBar
