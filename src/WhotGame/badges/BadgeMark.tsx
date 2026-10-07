import type { BadgeId } from './badgeCatalog'
import { getBadge } from './badgeCatalog'

export default function BadgeMark({ badgeId, className = '' }: { badgeId: BadgeId; className?: string }) {
  const badge = getBadge(badgeId)
  if (!badge) return null

  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }

  return (
    <svg
      className={`whot-badge-mark ${className}`.trim()}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      style={{ color: badge.color }}
    >
      {badgeId === 'crown_admin' && <path {...common} d="m3 8 5 4 4-7 4 7 5-4-2 11H5L3 8Z" fill="currentColor" fillOpacity=".18" />}
      {badgeId === 'chairman' && <path {...common} d="m3 8 5 4 4-7 4 7 5-4-2 11H5L3 8Z" />}
      {badgeId === 'sharp' && <path {...common} d="m12 2 9 10-9 10L3 12 12 2Z M8 12h8 M12 8v8" />}
      {badgeId === 'market' && <path {...common} d="M4 9h16l-1.5 11h-13L4 9Z M8 9l4-6 4 6 M8 13v4 M12 13v4 M16 13v4" />}
      {badgeId === 'clutch' && <path {...common} d="M12 3 20 6v5c0 5-3.3 8.2-8 10-4.7-1.8-8-5-8-10V6l8-3Z M8.5 12l2.2 2.2 4.8-5" />}
      {badgeId === 'streak' && <path {...common} d="M13 2c1 4-2 5-1 8 1-1 2-2 2-3 4 3 6 6 4 10a7 7 0 0 1-13-3c0-3 2-5 4-7 0 3 1 4 2 5 0-4 2-6 2-10Z" />}
      {badgeId === 'table' && <path {...common} d="M4 5h10v14H4z M8 3h10v14 M12 1h8v14" />}
      {badgeId === 'seer' && <path {...common} d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />}
      {badgeId === 'kingpin' && <path {...common} d="M12 2 20 6v6c0 4-3.2 7.3-8 10-4.8-2.7-8-6-8-10V6l8-4Z M8 13l2.5-2.5L12 13l2-3 2 5" />}
      {badgeId === 'regular' && <path {...common} d="M6 6h.01 M12 6h.01 M18 6h.01 M6 12h.01 M12 12h.01 M18 12h.01 M6 18h.01 M12 18h.01 M18 18h.01" strokeWidth="3" />}
      {badgeId === 'chaos' && <path {...common} d="m4 4 16 16M20 4 4 20M12 2v20M2 12h20" />}
      {badgeId === 'patient' && <path {...common} d="M12 3a9 9 0 1 0 9 9M12 7v5l4 2M16 3h5v5" />}
      {badgeId === 'bully' && <path {...common} d="M4 7h16M6 7l1 13h10l1-13M9 7V4h6v3M10 11v5M14 11v5" />}
      {badgeId === 'diplomat' && <path {...common} d="M3 12h18M12 3v18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" />}
    </svg>
  )
}
