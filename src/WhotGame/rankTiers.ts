export type RankTierKey = 'fish' | 'rookie' | 'sharp_guy' | 'boss' | 'chairman' | 'grandmaster'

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
  fish: {
    key: 'fish',
    title: 'FISH',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.35)',
    minElo: 0,
    maxElo: 999,
  },
  rookie: {
    key: 'rookie',
    title: 'ROOKIE',
    color: '#2dd4bf',
    bg: 'rgba(45, 212, 191, 0.12)',
    border: 'rgba(45, 212, 191, 0.35)',
    minElo: 1000,
    maxElo: 1199,
  },
  sharp_guy: {
    key: 'sharp_guy',
    title: 'SHARP GUY',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.35)',
    minElo: 1200,
    maxElo: 1399,
  },
  boss: {
    key: 'boss',
    title: 'BOSS',
    color: '#d97706',
    bg: 'rgba(217, 119, 6, 0.12)',
    border: 'rgba(217, 119, 6, 0.35)',
    minElo: 1400,
    maxElo: 1599,
  },
  chairman: {
    key: 'chairman',
    title: 'CHAIRMAN',
    color: '#d4a017',
    bg: 'rgba(212, 160, 23, 0.12)',
    border: 'rgba(212, 160, 23, 0.35)',
    minElo: 1600,
    maxElo: 1799,
  },
  grandmaster: {
    key: 'grandmaster',
    title: 'GRANDMASTER',
    color: '#f5f0e8',
    bg: 'rgba(245, 240, 232, 0.14)',
    border: 'rgba(245, 240, 232, 0.40)',
    minElo: 1800,
    maxElo: null,
  },
}

export function getRankTier(rating: number = 1200): RankTier {
  if (rating >= 1800) return RANK_TIERS.grandmaster
  if (rating >= 1600) return RANK_TIERS.chairman
  if (rating >= 1400) return RANK_TIERS.boss
  if (rating >= 1200) return RANK_TIERS.sharp_guy
  if (rating >= 1000) return RANK_TIERS.rookie
  return RANK_TIERS.fish
}

// Backward-compatibility alias
export const getRankTierFromRating = getRankTier
