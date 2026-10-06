import type { CSSProperties } from 'react'
import type { BadgeId } from './badges/badgeCatalog'
import { getBadge } from './badges/badgeCatalog'
import BadgeMark from './badges/BadgeMark'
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
}: PlayerIdentityBadgeProps) {
  const systemBadge = systemBadgeId ? getBadge(systemBadgeId) : undefined
  const selectedBadge = badgeId ? getBadge(badgeId) : undefined

  return (
    <div className={`player-identity ${isAdmin ? 'is-admin' : ''} ${className}`.trim()}>
      <span className="player-identity-avatar" style={avatarStyle} aria-hidden="true">
        {name.charAt(0).toUpperCase()}
      </span>
      <span className="player-identity-details">
        <span className="player-identity-name-row">
          {isAdmin && <AdminMark />}
          <span className="player-identity-name">{name}</span>
          {suffix && <span className="player-identity-suffix">{suffix}</span>}
          {isAdmin && <span className="player-admin-badge">ADMIN</span>}
          {title && <span className={`player-title-badge is-${titleTone}`}>{title}</span>}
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
