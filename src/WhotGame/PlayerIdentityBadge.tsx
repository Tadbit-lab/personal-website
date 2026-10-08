import React from 'react'
import Avatar from '../components/Avatar'
import { getBadge, type BadgeId } from './badges/badgeCatalog'
import BadgeMark from './badges/BadgeMark'
import { ACHIEVEMENTS } from './profile/cosmeticsCatalog'
import './playerIdentity.css'

export function getRankTierFromRating(rating: number = 1200) {
  if (rating >= 1800) return { title: 'Elder', color: '#34d399', bg: 'rgba(52, 211, 153, 0.15)', border: 'rgba(52, 211, 153, 0.35)' }
  if (rating >= 1600) return { title: 'Legend', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.15)', border: 'rgba(192, 132, 252, 0.35)' }
  if (rating >= 1400) return { title: 'Captain', color: '#D4AF37', bg: 'rgba(212, 175, 55, 0.15)', border: 'rgba(212, 175, 55, 0.35)' }
  if (rating >= 1200) return { title: 'Hustle', color: '#f3bd61', bg: 'rgba(243, 189, 97, 0.15)', border: 'rgba(243, 189, 97, 0.35)' }
  if (rating >= 1000) return { title: 'Area', color: '#52cdb0', bg: 'rgba(82, 205, 176, 0.15)', border: 'rgba(82, 205, 176, 0.35)' }
  return { title: 'Street', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.15)', border: 'rgba(148, 163, 184, 0.35)' }
}

export function AdminMark() {
  return (
    <svg className="player-admin-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  )
}

export interface PlayerIdentityProps {
  name: string
  email?: string
  photoURL?: string | null
  avatarId?: string | null
  avatarFrameId?: string | null
  avatarStyle?: React.CSSProperties
  avatarType?: string | null
  status?: string | null
  statusDot?: boolean
  isAdmin?: boolean
  suffix?: string
  title?: string
  titleId?: string | null
  titleTone?: 'gold' | 'silver' | 'bronze' | 'amber' | 'teal' | 'cyan'
  systemBadgeId?: string | null
  badgeId?: string | null
  showcaseBadgeIds?: string[]
  className?: string
  compact?: boolean
  rating?: number
}

export function PlayerIdentity({
  name,
  photoURL,
  avatarId,
  avatarFrameId,
  avatarStyle,
  isAdmin,
  suffix,
  title,
  titleId,
  titleTone = 'teal',
  systemBadgeId,
  badgeId,
  showcaseBadgeIds = [],
  className = '',
  compact = false,
  rating = 1200,
}: PlayerIdentityProps) {
  const systemBadge = systemBadgeId ? getBadge(systemBadgeId as BadgeId) : undefined
  const selectedBadge = badgeId ? getBadge(badgeId as BadgeId) : undefined
  const tier = getRankTierFromRating(rating)

  return (
    <div className={`player-identity ${isAdmin ? 'is-admin' : ''} ${compact ? 'player-identity--compact' : ''} ${className}`.trim()}>
      <span className="player-identity-avatar" style={avatarStyle && typeof avatarStyle === 'object' ? avatarStyle : undefined}>
        <Avatar name={name} avatarId={avatarId || undefined} photoURL={photoURL || undefined} frameId={avatarFrameId || undefined} />
      </span>
      <span className="player-identity-details">
        <span className="player-identity-name-row">
          {isAdmin && <AdminMark />}
          <span className="player-identity-name">{name}</span>
          {suffix && <span className="player-identity-suffix">{suffix}</span>}
          {isAdmin && <span className="player-admin-badge">ADMIN</span>}
          <span className="player-admin-badge" style={{ color: tier.color, background: tier.bg, borderColor: tier.border }}>
            {tier.title.toUpperCase()} · {rating}
          </span>
          {title && <span className={`player-title-badge is-${titleTone}`}>{title}</span>}
          {!title && titleId && <span className="player-title-badge is-teal">{titleId.replaceAll('_', ' ').toUpperCase()}</span>}
          {systemBadge && (
            <span className="player-badge-tooltip" title={systemBadge.description} aria-label={systemBadge.label}>
              <BadgeMark badgeId={systemBadge.id} />
            </span>
          )}
          {selectedBadge && (
            <span className="player-badge-tooltip" title={selectedBadge.description} aria-label={`${selectedBadge.label} badge`}>
              <BadgeMark badgeId={selectedBadge.id} />
            </span>
          )}
          {showcaseBadgeIds.slice(0, 3).map((id) => {
            const achievement = ACHIEVEMENTS.find((entry) => entry.id === id)
            return achievement ? (
              <span key={id} className="player-showcase-mark" title={achievement.label} aria-label={`Achievement: ${achievement.label}`}>
                <BadgeMark badgeId={achievement.id as BadgeId} />
              </span>
            ) : null
          })}
        </span>
      </span>
    </div>
  )
}

export interface PlayerIdentityBadgeProps extends PlayerIdentityProps {}

export default function PlayerIdentityBadge(props: PlayerIdentityBadgeProps) {
  return <PlayerIdentity {...props} />
}
