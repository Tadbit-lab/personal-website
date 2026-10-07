export type BadgeId =
  | 'crown_admin'
  | 'sharp'
  | 'market'
  | 'clutch'
  | 'streak'
  | 'table'
  | 'seer'
  | 'kingpin'
  | 'regular'
  | 'chairman'
  | 'chaos'
  | 'patient'
  | 'bully'
  | 'diplomat'

export type BadgeRarity = 'system' | 'pickable' | 'admin-only' | 'streak-unlock' | 'games-unlock'

export interface BadgeDefinition {
  id: BadgeId
  label: string
  description: string
  color: string
  rarity: BadgeRarity
  lockedReason?: string
}

export const BADGES: BadgeDefinition[] = [
  { id: 'crown_admin', label: 'ADMIN', description: 'Reserved for the table administrator.', color: '#D4AF37', rarity: 'admin-only', lockedReason: 'Admin only' },
  { id: 'chairman', label: 'CHAIRMAN', description: 'Current leader by competitive standings.', color: '#D4AF37', rarity: 'system', lockedReason: 'Reach Rank 1' },
  { id: 'sharp', label: 'Sharp', description: 'A precise player who reads the table well.', color: '#9BB6E8', rarity: 'pickable' },
  { id: 'market', label: 'Market', description: 'Always watching the draw pile.', color: '#8BC6B2', rarity: 'pickable' },
  { id: 'clutch', label: 'Clutch', description: 'Keeps composure when the table gets tight.', color: '#D2A47B', rarity: 'pickable' },
  { id: 'streak', label: 'On Fire', description: 'Unlocked with a current win streak of 3.', color: '#E8A34B', rarity: 'streak-unlock', lockedReason: 'Win streak 3+' },
  { id: 'table', label: 'Table', description: 'A familiar face at every table.', color: '#B4C4C0', rarity: 'pickable' },
  { id: 'seer', label: 'Seer', description: 'Sees the next move before it lands.', color: '#8BAFC4', rarity: 'pickable' },
  { id: 'kingpin', label: 'TABLE KINGPIN', description: 'A system title for the player ranked third.', color: '#C68B65', rarity: 'system', lockedReason: 'Reach Rank 3' },
  { id: 'regular', label: 'Table Regular', description: 'Unlocked after 10 completed games.', color: '#83B9AC', rarity: 'games-unlock', lockedReason: 'Play 10 games' },
  { id: 'chaos', label: 'Chaos', description: 'Never plays the expected move.', color: '#B19BE8', rarity: 'pickable' },
  { id: 'patient', label: 'Patient', description: 'Waits for the right opening.', color: '#8BC6B2', rarity: 'pickable' },
  { id: 'bully', label: 'Bully', description: 'Keeps pressure on every turn.', color: '#D28A78', rarity: 'pickable' },
  { id: 'diplomat', label: 'Diplomat', description: 'Knows when to keep the table calm.', color: '#8BAFC4', rarity: 'pickable' },
]

export const PICKABLE_BADGE_IDS: BadgeId[] = BADGES
  .filter((badge) => badge.rarity === 'pickable' || badge.rarity === 'streak-unlock' || badge.rarity === 'games-unlock')
  .map((badge) => badge.id)

export function isPickableBadgeId(value: unknown): value is BadgeId {
  return typeof value === 'string' && PICKABLE_BADGE_IDS.includes(value as BadgeId)
}

export function isBadgeUnlocked(
  badgeId: BadgeId,
  stats: { winStreak: number; matchesPlayed: number },
): boolean {
  const badge = BADGES.find((entry) => entry.id === badgeId)
  if (!badge) return false
  if (badge.rarity === 'pickable') return true
  if (badge.rarity === 'streak-unlock') return stats.winStreak >= 3
  if (badge.rarity === 'games-unlock') return stats.matchesPlayed >= 10
  return false
}

export function getBadge(badgeId: string | null | undefined): BadgeDefinition | undefined {
  return BADGES.find((badge) => badge.id === badgeId)
}
