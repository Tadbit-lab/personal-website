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
}

export function AdminMark() {
  return (
    <svg className="player-admin-mark" viewBox="0 0 12 14" aria-hidden="true" focusable="false">
      <path d="M3 1h2v12H3zM7 1h2v12H7z" fill="currentColor" />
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
