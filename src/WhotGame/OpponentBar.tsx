import React from 'react'
import { Player } from './whotDeck'
import PlayerIdentityBadge from './PlayerIdentityBadge'
import { isPickableBadgeId } from './badges/badgeCatalog'
import { EmoteGlyph, type EmoteId } from './multiplayer/EmoteWheel'
import { getRankTier } from './rankTiers'

interface EmptySeatProps {
  label?: string
  className?: string
}

export const EmptySeat: React.FC<EmptySeatProps> = ({ label = 'OPEN SEAT', className = '' }) => (
  <div className={`whot-empty-seat ${className}`} role="status" aria-label={label}>
    <span className="whot-empty-seat-dot" aria-hidden="true" />
    <span className="whot-empty-seat-label">{label}</span>
  </div>
)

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

  const botRating = tier === 'ruthless' ? 1650 : tier === 'sharp' ? 1350 : 1050
  const rankTier = getRankTier(player.rating || botRating)

  return (
    <div
      className={`whot-opponent-seat glass-panel ${isCurrentTurn ? 'active-turn' : ''} ${eliminated ? 'eliminated' : ''} ${className}`}
      style={{ borderLeft: `4px solid ${rankTier.color}` }}
    >
      {emote && <span className="whot-player-emote" aria-label={`Opponent emote: ${emote}`}><EmoteGlyph id={emote} /></span>}
      {thought && !eliminated && <div className="whot-opponent-thought mm-bot-taunt-bubble">{thought}</div>}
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
        ) : (
          <div className="whot-opponent-info-inline">
            <div className="whot-opponent-avatar-circle" style={{ borderColor: rankTier.color }}>
              {player.photoURL ? (
                <img src={player.photoURL} alt={player.name} className="whot-opponent-avatar-img" />
              ) : (
                <span className="whot-opponent-avatar-initial" style={{ color: rankTier.color }}>
                  {player.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <span className="whot-opponent-name">{player.name}</span>
          </div>
        )}
        <span className={`whot-bot-tier-tag ${tier}`} style={{ borderColor: rankTier.border, color: rankTier.color }}>
          {player.isHuman ? 'PLAYER' : tier}
        </span>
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

      <div
        className={`whot-opponent-status-chip ${eliminated ? 'is-eliminated' : isCurrentTurn ? 'is-turn' : 'is-idle'}`}
        style={{
          borderColor: isCurrentTurn ? rankTier.color : undefined,
          color: isCurrentTurn ? rankTier.color : undefined,
        }}
      >
        <span
          className="whot-status-dot"
          style={{ background: isCurrentTurn ? rankTier.color : undefined }}
        />
        {status}
      </div>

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
  className?: string
}

const OpponentBar: React.FC<OpponentBarProps> = ({
  opponents,
  currentTurnIndex,
  allPlayers,
  botThoughts = {},
  emotes = {},
  className = '',
}) => {
  const isArc = opponents.length >= 4 || allPlayers.length >= 5

  return (
    <div className={`whot-opponents-row-mobile ${isArc ? 'has-arc-layout' : ''} ${className}`}>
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

