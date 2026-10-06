import type { CSSProperties } from 'react'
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
}

export function AdminMark() {
  return (
    <svg className="player-admin-mark" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <path d="M1.5 4 4.7 7 7 2l2.3 5 3.2-3-.9 7H2.4l-.9-7Z" fill="currentColor" />
      <path d="M3 13h8" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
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
}: PlayerIdentityBadgeProps) {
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
