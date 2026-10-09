import { useEffect, useMemo, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'

export interface RatingProfile {
  uid?: string
  rating?: unknown
  elo?: unknown
  wins?: unknown
  losses?: unknown
  matchesPlayed?: unknown
}

const INITIAL_RATING = 1200
const asCount = (value: unknown): number => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0

export function resolveUserRating(profile?: RatingProfile | null): number {
  const saved = profile?.rating ?? profile?.elo
  if (typeof saved === 'number' && Number.isFinite(saved) && saved !== INITIAL_RATING) return Math.round(saved)
  const wins = asCount(profile?.wins)
  const matches = Math.max(wins, asCount(profile?.matchesPlayed), wins + asCount(profile?.losses))
  const losses = Math.max(0, matches - wins)
  if (wins === 0 && losses === 0) return INITIAL_RATING
  const winRate = wins / Math.max(1, matches)
  return Math.max(800, Math.min(2400, Math.round(INITIAL_RATING + wins * 15 - losses * 10 + (winRate - 0.5) * 200)))
}

export default function useLiveUserRating(profile?: RatingProfile | null): number {
  const uid = profile?.uid
  const [liveProfile, setLiveProfile] = useState<RatingProfile | null>(null)

  useEffect(() => {
    if (!uid) {
      setLiveProfile(null)
      return
    }
    return onSnapshot(doc(db, 'users', uid), (snapshot) => {
      setLiveProfile(snapshot.exists() ? { uid, ...snapshot.data() } : null)
    }, () => setLiveProfile(null))
  }, [uid])

  return useMemo(() => resolveUserRating(liveProfile ?? profile), [liveProfile, profile])
}
