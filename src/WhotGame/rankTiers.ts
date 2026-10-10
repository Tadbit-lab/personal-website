export type RankTierKey = 'recruit' | 'operative' | 'captain' | 'chairman' | 'elder'

export interface RankTier {
  key: RankTierKey
  title: string
  color: string
  bg: string
  border: string
  minElo: number
  maxElo: number | null
}

export const RANK_TIERS: Record<RankTierKey, RankTier> = {
  recruit: {
    key: 'recruit',
    title: 'RECRUIT',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.35)',
    minElo: 0,
    maxElo: 999,
  },
  operative: {
    key: 'operative',
    title: 'OPERATIVE',
    color: '#2dd4bf',
    bg: 'rgba(45, 212, 191, 0.12)',
    border: 'rgba(45, 212, 191, 0.35)',
    minElo: 1000,
    maxElo: 1299,
  },
  captain: {
    key: 'captain',
    title: 'CAPTAIN',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.35)',
    minElo: 1300,
    maxElo: 1599,
  },
  chairman: {
    key: 'chairman',
    title: 'CHAIRMAN',
    color: '#d4a017',
    bg: 'rgba(212, 160, 23, 0.12)',
    border: 'rgba(212, 160, 23, 0.35)',
    minElo: 1600,
    maxElo: 1899,
  },
  elder: {
    key: 'elder',
    title: 'ELDER',
    color: '#f5f0e8',
    bg: 'rgba(245, 240, 232, 0.14)',
    border: 'rgba(245, 240, 232, 0.40)',
    minElo: 1900,
    maxElo: null,
  },
}

export function getRankTier(rating: number = 1200): RankTier {
  if (rating >= 1900) return RANK_TIERS.elder
  if (rating >= 1600) return RANK_TIERS.chairman
  if (rating >= 1300) return RANK_TIERS.captain
  if (rating >= 1000) return RANK_TIERS.operative
  return RANK_TIERS.recruit
}

// Backward-compatibility alias
export const getRankTierFromRating = getRankTier
