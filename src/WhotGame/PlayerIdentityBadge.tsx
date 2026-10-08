
export function getRankTierFromRating(rating: number = 1200) {
  if (rating >= 1800) return { title: 'Elder', color: '#34d399', bg: 'rgba(52, 211, 153, 0.15)', border: 'rgba(52, 211, 153, 0.35)' };
  if (rating >= 1600) return { title: 'Legend', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.15)', border: 'rgba(192, 132, 252, 0.35)' };
  if (rating >= 1400) return { title: 'Captain', color: '#D4AF37', bg: 'rgba(212, 175, 55, 0.15)', border: 'rgba(212, 175, 55, 0.35)' };
  if (rating >= 1200) return { title: 'Hustle', color: '#f3bd61', bg: 'rgba(243, 189, 97, 0.15)', border: 'rgba(243, 189, 97, 0.35)' };
  if (rating >= 1000) return { title: 'Area', color: '#52cdb0', bg: 'rgba(82, 205, 176, 0.15)', border: 'rgba(82, 205, 176, 0.35)' };
  return { title: 'Street', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.15)', border: 'rgba(148, 163, 184, 0.35)' };
}

import type { CSSProperties } from 'react'
import type { BadgeId } from './badges/badgeCatalog'
import { getBadge } from './badges/badgeCatalog'
import BadgeMark from './badges/BadgeMark'
import Avatar from '../components/Avatar'
import { ACHIEVEMENTS, type AvatarFrameId, type TitleId } from './profile/cosmeticsCatalog'
import { AchievementBadgeMark } from './profile/CosmeticIcon'
import './playerIdentity.css'

interface PlayerIdentityBadgeProps {
  rating?: number;
  name: string
  isAdmin: boolean
  className?: string
  status?: string
  statusDot?: boolean
  avatarStyle?: CSSProperties
  suffix?: string
  title?: string
  titleTone?: 'gold' | 'silver' | 'bronze' | 'amber' | 'teal' | 'cyan'
  badgeId?: BadgeId | null
  systemBadgeId?: BadgeId | null
  avatarId?: string
  avatarType?: 'preset' | 'dicebear'
  photoURL?: string | null
  avatarFrameId?: AvatarFrameId | string | null
  titleId?: TitleId | string | null
  showcaseBadgeIds?: string[]
}

export function AdminMark() {
  return <BadgeMark badgeId="crown_admin" className="player-admin-mark" />
}

export default function PlayerIdentityBadge({ rating, 
  name,
  isAdmin,
  className = '',
  status,
  statusDot = false,
  avatarStyle,
  suffix,
  title,
  titleTone = 'teal',
  badgeId,
  systemBadgeId,
  avatarId = 'avatar_01',
  photoURL,
  avatarFrameId = 'none',
  titleId,
  showcaseBadgeIds = [],
}: PlayerIdentityBadgeProps) {
  const systemBadge = systemBadgeId ? getBadge(systemBadgeId) : undefined
  const selectedBadge = badgeId ? getBadge(badgeId) : undefined

  return (
    <div className={`player-identity ${isAdmin ? 'is-admin' : ''} ${className}`.trim()}>
      <span className="player-identity-avatar" style={avatarStyle && typeof avatarStyle === 'object' ? avatarStyle : undefined}>
        <Avatar name={name} avatarId={avatarId} photoURL={photoURL} frameId={avatarFrameId} />
      </span>
      <span className="player-identity-details">
        <span className="player-identity-name-row">
          {isAdmin && <AdminMark />}
          <span className="player-identity-name">{name}</span>
          {suffix && <span className="player-identity-suffix">{suffix}</span>}
          {isAdmin && <span className="player-admin-badge">ADMIN</span>

      {(() => {
        const r = typeof rating === 'number' ? rating : 1200;
        const tier = getRankTierFromRating(r);
        return (
          <span 
            className="player-admin-badge player-tier-badge-pill" 
            style={{ color: tier.color, background: tier.bg, borderColor: tier.border }}
            title={`${tier.title} Tier · ${r} Elo`}
          >
            {tier.title.toUpperCase()} · {r}
          </span>
        );
      })()}
}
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
                <AchievementBadgeMark achievementId={achievement.id} />
              </span>
            ) : null
          })}
        </span>
        {status && (
          <span className="player-identity-status">
            {statusDot && <span className="player-identity-status-dot" aria-hidden="true" />}
            {status}
          </span>
        )}
      </span>
    </div>
  )
}
