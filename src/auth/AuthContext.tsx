import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  type User,
} from 'firebase/auth'
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore'
import { auth, db } from '../firebase'
import { isBadgeUnlocked, isPickableBadgeId, PICKABLE_BADGE_IDS, type BadgeId } from '../WhotGame/badges/badgeCatalog'
import {
  AVATAR_FRAMES,
  CARD_BACKS,
  TABLE_THEMES,
  TITLES,
  type AvatarFrameId,
  type CardBackId,
  type TableThemeId,
  type TitleId,
} from '../WhotGame/profile/cosmeticsCatalog'
import { ACHIEVEMENTS, type AchievementId } from '../WhotGame/profile/cosmeticsCatalog'

type EditableProfile = Pick<UserProfile,
  | 'displayName' | 'photoURL' | 'avatarId' | 'avatarStyle' | 'cardBackId'
  | 'tableThemeId' | 'avatarFrameId' | 'titleId' | 'badgeId' | 'showcaseBadgeIds'
>
interface AuthContextValue {
  currentUser: User | null
  profile: UserProfile | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string, displayName?: string) => Promise<void>
  loginWithGoogle: () => Promise<User>
  logout: () => Promise<void>
  updateGamertag: (name: string) => Promise<void>
  updateUserProfile: (profile: Partial<EditableProfile>) => Promise<void>
  isAdmin: boolean
}

export interface UserProfile {
  rating: number
  uid: string
  email: string
  displayName: string
  avatarId: string
  photoURL: string | null
  avatarStyle: 'preset' | 'dicebear'
  cardBackId: CardBackId
  tableThemeId: TableThemeId
  avatarFrameId: AvatarFrameId
  titleId: TitleId | null
  showcaseBadgeIds: string[]
  achievementsUnlocked: string[]
  xp: number
  wins: number
  losses: number
  winStreak: number
  bestWinStreak: number
  matchesPlayed: number
  badgeId: BadgeId | null
  createdAt?: unknown
  updatedAt?: unknown
}

const defaultProfileCosmetics = {
  avatarId: 'avatar_01',
  avatarStyle: 'preset' as const,
  photoURL: null,
  cardBackId: 'classic' as const,
  tableThemeId: 'lagos_green' as const,
  avatarFrameId: 'none' as const,
  titleId: null,
  badgeId: null,
  showcaseBadgeIds: [] as string[],
  achievementsUnlocked: [] as string[],
  xp: 0,
  rating: 1200,
}

async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid)
  const snapshot = await getDoc(userRef)
  const existing = snapshot.exists() ? snapshot.data() : {}
  const defaults: UserProfile = {
    uid: user.uid,
    email: user.email ?? '',
    displayName: user.displayName || user.email?.split('@')[0] || 'Player',
    ...defaultProfileCosmetics,
    wins: 0,
    losses: 0,
    winStreak: 0,
    bestWinStreak: 0,
    matchesPlayed: 0,
    rating: 1200,
  }

  if (!snapshot.exists()) {
    await setDoc(userRef, {
      uid: defaults.uid,
      email: defaults.email,
      displayName: defaults.displayName,
      avatarId: defaults.avatarId,
      avatarStyle: defaults.avatarStyle,
      photoURL: defaults.photoURL,
      cardBackId: defaults.cardBackId,
      tableThemeId: defaults.tableThemeId,
      avatarFrameId: defaults.avatarFrameId,
      titleId: defaults.titleId,
      badgeId: defaults.badgeId,
      showcaseBadgeIds: defaults.showcaseBadgeIds,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return defaults
  }

  const missingFields: Record<string, unknown> = {}
  const profileDefaults = [
    'displayName', 'avatarId', 'avatarStyle', 'photoURL', 'cardBackId',
    'tableThemeId', 'avatarFrameId', 'titleId', 'badgeId', 'showcaseBadgeIds',
  ] as const
  for (const key of profileDefaults) {
    const value = defaults[key]
    if (existing[key] === undefined || (existing[key] === null && key !== 'titleId' && key !== 'badgeId')) missingFields[key] = value
  }
  if (Object.keys(missingFields).length > 0) {
    await setDoc(userRef, { ...missingFields, updatedAt: serverTimestamp() }, { merge: true })
  }
  const mergedProfile = { ...defaults, ...existing, ...missingFields } as UserProfile
  const userRating = typeof mergedProfile.rating === "number" ? mergedProfile.rating : (typeof (mergedProfile as any).elo === "number" ? (mergedProfile as any).elo : 1200);
  mergedProfile.rating = userRating;
  const stats = {
    wins: typeof mergedProfile.wins === 'number' ? mergedProfile.wins : 0,
    matchesPlayed: typeof mergedProfile.matchesPlayed === 'number' ? mergedProfile.matchesPlayed : 0,
    winStreak: typeof mergedProfile.winStreak === 'number' ? mergedProfile.winStreak : 0,
  }
  const thresholdAchievements: AchievementId[] = []
  if (stats.wins >= 1) thresholdAchievements.push('first_win')
  if (stats.wins >= 10) thresholdAchievements.push('wins_10')
  if (stats.wins >= 25) thresholdAchievements.push('wins_25')
  if (stats.winStreak >= 3) thresholdAchievements.push('undefeated_3')
  if (stats.matchesPlayed >= 10) thresholdAchievements.push('table_regular')
  const achievementIds = new Set<string>([
    ...(Array.isArray(mergedProfile.achievementsUnlocked) ? mergedProfile.achievementsUnlocked : []),
    ...thresholdAchievements,
  ])
  mergedProfile.achievementsUnlocked = ACHIEVEMENTS.filter((entry) => achievementIds.has(entry.id)).map((entry) => entry.id)
  const badgeId = isPickableBadgeId(mergedProfile.badgeId)
    && isBadgeUnlocked(mergedProfile.badgeId, {
      winStreak: typeof mergedProfile.winStreak === 'number' ? mergedProfile.winStreak : 0,
      matchesPlayed: typeof mergedProfile.matchesPlayed === 'number' ? mergedProfile.matchesPlayed : 0,
    })
    ? mergedProfile.badgeId
    : null
  return { ...mergedProfile, badgeId }
}

// eslint-disable-next-line react-refresh/only-export-components
export function getGamertag(user: User | null): string {
  return user?.displayName || user?.email?.split('@')[0] || 'Player'
}

// eslint-disable-next-line react-refresh/only-export-components
export async function checkGamertagAvailable(tag: string): Promise<boolean> {
  const clean = tag.trim().toLowerCase()
  if (!clean) return false
  try {
    const snap = await getDoc(doc(db, 'gamertags', clean))
    if (!snap.exists()) return true
    return snap.data()?.uid === auth.currentUser?.uid
  } catch {
    return true
  }
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [userVersion, setUserVersion] = useState(0)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user)
      setProfile(null)
      if (!user) {
        setLoading(false)
        return
      }

      setLoading(true)
      void ensureUserProfile(user)
        .then((userProfile) => {
          if (auth.currentUser?.uid === user.uid) setProfile(userProfile)
        })
        .catch((error: unknown) => {
          console.error('Could not load player profile:', error)
        })
        .finally(() => {
          if (auth.currentUser?.uid === user.uid) setLoading(false)
        })
    })
    return unsubscribe
  }, [])

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password)
  }

  const signup = async (email: string, password: string, displayName?: string) => {
    const cleanName = (displayName || email.split('@')[0]).trim()
    if (!cleanName) {
      throw new Error('Please choose a valid gamertag.')
    }
    const tagKey = cleanName.toLowerCase()

    // 1. Verify uniqueness against Firestore gamertags
    try {
      const tagSnap = await getDoc(doc(db, 'gamertags', tagKey))
      if (tagSnap.exists()) {
        const existingData = tagSnap.data()
        if (existingData?.uid && existingData.uid !== auth.currentUser?.uid) {
          throw new Error(`Gamertag "${cleanName}" is already taken. Please choose another.`)
        }
      }
    } catch (checkErr) {
      if (checkErr instanceof Error && checkErr.message.includes('already taken')) {
        throw checkErr
      }
    }

    // 2. Create Auth user and sync native Firebase displayName immediately
    const res = await createUserWithEmailAndPassword(auth, email, password)
    if (res.user) {
      await updateProfile(res.user, { displayName: cleanName })

      // 3. Claim the gamertag document
      try {
        await setDoc(doc(db, 'gamertags', tagKey), {
          uid: res.user.uid,
          displayName: cleanName,
          email: res.user.email,
          createdAt: serverTimestamp(),
        })
      } catch (saveErr) {
        console.warn('Could not record gamertag document:', saveErr)
      }

      const userProfile = await ensureUserProfile(res.user)
      if (userProfile.displayName !== cleanName) {
        await updateDoc(doc(db, 'users', res.user.uid), {
          displayName: cleanName,
          updatedAt: serverTimestamp(),
        })
      }
      setProfile({ ...userProfile, displayName: cleanName })
      setCurrentUser(auth.currentUser ?? res.user)
      setUserVersion((v) => v + 1)
    }
  }

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider()
    const result = await signInWithPopup(auth, provider)
    const user = result.user

    const initialName = user.displayName || user.email?.split('@')[0] || 'Player'
    const tagKey = initialName.toLowerCase()
    try {
      const snap = await getDoc(doc(db, 'gamertags', tagKey))
      if (!snap.exists()) {
        await setDoc(doc(db, 'gamertags', tagKey), {
          uid: user.uid,
          displayName: initialName,
          email: user.email,
          createdAt: serverTimestamp(),
        })
      }
    } catch (fsErr) {
      console.warn('Gamertag registration notice on Google login:', fsErr)
    }

    return user
  }

  const logout = async () => {
    await signOut(auth)
  }

  const updateUserProfile = async (updates: Partial<EditableProfile>) => {
    const user = auth.currentUser
    if (!user) return
    const cleanName = updates.displayName?.trim()
    if (cleanName && (cleanName.length < 3 || cleanName.length > 16)) {
      throw new Error('Gamertag must be between 3 and 16 characters.')
    }

    const safeUpdates: Partial<EditableProfile> = {}
    if (cleanName) safeUpdates.displayName = cleanName
    if (updates.avatarId !== undefined) {
      if (!/^avatar_(0[1-9]|1[0-2])$/.test(updates.avatarId)) throw new Error('Choose a valid avatar.')
      safeUpdates.avatarId = updates.avatarId
    }
    if (updates.photoURL !== undefined) safeUpdates.photoURL = updates.photoURL
    if (updates.avatarStyle !== undefined) {
      if (updates.avatarStyle !== 'preset' && updates.avatarStyle !== 'dicebear') throw new Error('Choose a valid avatar style.')
      safeUpdates.avatarStyle = updates.avatarStyle
    }
    if (updates.cardBackId !== undefined) {
      if (!CARD_BACKS.some((entry) => entry.id === updates.cardBackId)) throw new Error('Choose a valid card back.')
      safeUpdates.cardBackId = updates.cardBackId
    }
    if (updates.tableThemeId !== undefined) {
      if (!TABLE_THEMES.some((entry) => entry.id === updates.tableThemeId)) throw new Error('Choose a valid table theme.')
      safeUpdates.tableThemeId = updates.tableThemeId
    }
    if (updates.avatarFrameId !== undefined) {
      if (!AVATAR_FRAMES.some((entry) => entry.id === updates.avatarFrameId)) throw new Error('Choose a valid avatar frame.')
      safeUpdates.avatarFrameId = updates.avatarFrameId
    }
    if (updates.titleId !== undefined) {
      if (updates.titleId !== null && !TITLES.some((entry) => entry.id === updates.titleId)) throw new Error('Choose a valid title.')
      const wins = profile?.wins ?? 0
      const matchesPlayed = profile?.matchesPlayed ?? 0
      const winStreak = profile?.winStreak ?? 0
      const titleRequirements: Partial<Record<TitleId, boolean>> = {
        the_seer: winStreak >= 3,
        market_boss: matchesPlayed >= 10,
        last_card: wins >= 1,
        sharp_player: wins >= 10,
        senior_man: wins >= 25,
        table_kingpin: false,
      }
      if (updates.titleId && !titleRequirements[updates.titleId]) throw new Error('That title is not unlocked yet.')
      safeUpdates.titleId = updates.titleId
    }
    if (updates.showcaseBadgeIds !== undefined) {
      if (updates.showcaseBadgeIds.length > 3 || new Set(updates.showcaseBadgeIds).size !== updates.showcaseBadgeIds.length) {
        throw new Error('Pin up to three different achievements.')
      }
      const unlocked = new Set(profile?.achievementsUnlocked ?? [])
      if (updates.showcaseBadgeIds.some((id) => !unlocked.has(id))) throw new Error('Only unlocked achievements can be showcased.')
      safeUpdates.showcaseBadgeIds = updates.showcaseBadgeIds
    }
    if (updates.photoURL !== undefined && updates.photoURL !== null) {
      const isCloudinaryURL = /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/image\/upload\//.test(updates.photoURL)
      if (isCloudinaryURL) {
        if (updates.photoURL.length > 1000) throw new Error('Choose a valid uploaded avatar URL.')
      } else if (updates.avatarStyle === 'dicebear' || profile?.avatarStyle === 'dicebear') {
        const allowed = /^https:\/\/api\.dicebear\.com\/7\.x\/(bottts|identicon)\/svg\?seed=/.test(updates.photoURL)
        if (!allowed || updates.photoURL.length > 1000) throw new Error('Choose a valid generated avatar URL.')
      } else throw new Error('Choose a recognized avatar image URL.')
    }
    if (updates.badgeId !== undefined) {
      if (updates.badgeId !== null) {
        if (!PICKABLE_BADGE_IDS.includes(updates.badgeId)) {
          throw new Error('Choose a badge that can be equipped.')
        }
        if (!isBadgeUnlocked(updates.badgeId, {
          winStreak: profile?.winStreak ?? 0,
          matchesPlayed: profile?.matchesPlayed ?? 0,
        })) {
          throw new Error('You have not unlocked that badge yet.')
        }
      }
      safeUpdates.badgeId = updates.badgeId
    }

    const previousName = user.displayName?.trim() ?? ''
    const previousTag = previousName.toLowerCase()
    const nextTag = cleanName?.toLowerCase()
    if (cleanName && nextTag && nextTag !== previousTag) {
      const tagSnapshot = await getDoc(doc(db, 'gamertags', nextTag))
      if (tagSnapshot.exists() && tagSnapshot.data()?.uid !== user.uid) {
        throw new Error(`Gamertag "${cleanName}" is already taken. Please choose another.`)
      }
      await setDoc(doc(db, 'gamertags', nextTag), {
        uid: user.uid,
        displayName: cleanName,
        email: user.email,
        updatedAt: serverTimestamp(),
      })
      if (previousTag) await deleteDoc(doc(db, 'gamertags', previousTag)).catch(() => {})
    }

    const authUpdates: { displayName?: string; photoURL?: string | null } = {}
    if (safeUpdates.displayName) authUpdates.displayName = safeUpdates.displayName
    if (safeUpdates.photoURL !== undefined) authUpdates.photoURL = safeUpdates.photoURL ?? ''
    await updateDoc(doc(db, 'users', user.uid), { ...safeUpdates, updatedAt: serverTimestamp() })
    try {
      if (Object.keys(authUpdates).length > 0) await updateProfile(user, authUpdates)
    } catch (profileError) {
      if (safeUpdates.photoURL !== undefined) {
        await updateDoc(doc(db, 'users', user.uid), { photoURL: profile?.photoURL ?? null, updatedAt: serverTimestamp() }).catch(() => {})
      }
      throw profileError
    }
    setCurrentUser(auth.currentUser ?? user)
    setUserVersion((v) => v + 1)
    setProfile((previous) => previous ? { ...previous, ...safeUpdates } : previous)
  }

  const updateGamertag = async (name: string) => {
    await updateUserProfile({ displayName: name })
  }

  const adminEmailList = String(import.meta.env.VITE_ADMIN_EMAIL || '')
    .toLowerCase()
    .split(',')
    .map(e => e.trim())
    .filter(Boolean);
  if (!adminEmailList.includes('vironrazia01@gmail.com')) {
    adminEmailList.push('vironrazia01@gmail.com');
  }
  const userEmail = String(currentUser?.email || '').trim().toLowerCase()
  const isAdmin = Boolean(userEmail && adminEmailList.includes(userEmail.toLowerCase()))

  // Keep userVersion referenced so React re-renders consumers immediately when Firebase User mutates in-place.
  void userVersion

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        profile,
        loading,
        login,
        signup,
        loginWithGoogle,
        logout,
        updateGamertag,
        updateUserProfile,
        isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
