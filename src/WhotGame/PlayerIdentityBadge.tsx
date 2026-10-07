import type { CSSProperties } from 'react'
import type { BadgeId } from './badges/badgeCatalog'
import { getBadge } from './badges/badgeCatalog'
import BadgeMark from './badges/BadgeMark'
import Avatar from '../components/Avatar'
import { ACHIEVEMENTS, type AvatarFrameId, type TitleId } from './profile/cosmeticsCatalog'
import { AchievementBadgeMark } from './profile/CosmeticIcon'
import './playerIdentity.css'

interface PlayerIdentityBadgeProps {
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

export default function PlayerIdentityBadge({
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
          {isAdmin && <span className="player-admin-badge">ADMIN</span>}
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
