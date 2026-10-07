import type { AchievementId, PersonalityBadgeId } from './cosmeticsCatalog'

const personalityPaths: Record<PersonalityBadgeId, string> = {
  sharp: 'M12 2 21 12 12 22 3 12 12 2ZM8 12h8M12 8v8',
  clutch: 'M12 3 20 6v5c0 5-3.3 8.2-8 10-4.7-1.8-8-5-8-10V6l8-3ZM8.5 12l2.2 2.2 4.8-5',
  seer: 'M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6ZM9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z',
  market: 'M4 9h16l-1.5 11h-13L4 9ZM8 9l4-6 4 6M8 13v4M12 13v4M16 13v4',
  chaos: 'm4 4 16 16M20 4 4 20M12 2v20M2 12h20',
  patient: 'M12 3a9 9 0 1 0 9 9M12 7v5l4 2M16 3h5v5',
  bully: 'M4 7h16M6 7l1 13h10l1-13M9 7V4h6v3M10 11v5M14 11v5',
  diplomat: 'M3 12h18M12 3v18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4',
}

const achievementPaths: Record<AchievementId, string> = {
  first_win: 'M12 2 15 8l7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z',
  wins_10: 'M5 3h14v4a7 7 0 0 1-14 0V3ZM8 21h8M12 14v7M5 5H2v2a5 5 0 0 0 4 5M19 5h3v2a5 5 0 0 1-4 5',
  wins_25: 'M12 2 19 6v8l-7 8-7-8V6l7-4ZM9 12l2 2 4-5',
  comeback_king: 'M4 12a8 8 0 1 0 2.3-5.7L4 9M4 4v5h5M12 7v5l4 2',
  pick2_sniper: 'M4 4h16v16H4zM8 9h8M8 13h5M8 17h8',
  pick5_punisher: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h3',
  whot_caller: 'M4 6h16v12H4zM8 10h8M8 14h5M7 3h10M7 21h10',
  general_market_survivor: 'M3 12h18M12 3v18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4',
  undefeated_3: 'M12 2 20 6v6c0 4-3.2 7.3-8 10-4.8-2.7-8-6-8-10V6l8-4ZM8 12l2.5 2.5L16 9',
  host_veteran: 'M12 3 14.8 9l6.2.8-4.5 4.3 1.1 6.1-5.6-3-5.6 3 1.1-6.1L3 9.8 9.2 9 12 3Z',
  card_counter: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  table_regular: 'M4 4h16v16H4zM9 9h.01M15 9h.01M9 15h.01M15 15h.01',
}

function Mark({ path, className = '' }: { path: string; className?: string }) {
  return (
    <svg className={`cosmetic-mark ${className}`.trim()} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={path} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function PersonalityBadgeMark({ badgeId }: { badgeId: PersonalityBadgeId }) {
  return <Mark path={personalityPaths[badgeId]} />
}

export function AchievementBadgeMark({ achievementId }: { achievementId: AchievementId }) {
  return <Mark path={achievementPaths[achievementId]} />
}
