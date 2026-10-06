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

interface AuthContextValue {
  currentUser: User | null
  profile: UserProfile | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string, displayName?: string) => Promise<void>
  loginWithGoogle: () => Promise<User>
  logout: () => Promise<void>
  updateGamertag: (name: string) => Promise<void>
  updateUserProfile: (profile: Partial<Pick<UserProfile, 'displayName' | 'avatarId' | 'photoURL' | 'badgeId'>>) => Promise<void>
  isAdmin: boolean
}

export interface UserProfile {
  uid: string
  email: string
  displayName: string
  avatarId: string
  photoURL: string
  wins: number
  losses: number
  winStreak: number
  bestWinStreak: number
  matchesPlayed: number
  badgeId: BadgeId | null
  createdAt?: unknown
  updatedAt?: unknown
}

const defaultAvatarURL = '/images/avatars/avatar_01.png'

async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid)
  const snapshot = await getDoc(userRef)
  const existing = snapshot.exists() ? snapshot.data() : {}
  const defaults: UserProfile = {
    uid: user.uid,
    email: user.email ?? '',
    displayName: user.displayName || user.email?.split('@')[0] || 'Player',
    avatarId: 'avatar_01',
    photoURL: user.photoURL || defaultAvatarURL,
    wins: 0,
    losses: 0,
    winStreak: 0,
    bestWinStreak: 0,
    matchesPlayed: 0,
    badgeId: null,
  }

  if (!snapshot.exists()) {
    await setDoc(userRef, {
      uid: defaults.uid,
      email: defaults.email,
      displayName: defaults.displayName,
      avatarId: defaults.avatarId,
      photoURL: defaults.photoURL,
      badgeId: defaults.badgeId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return defaults
  }

  const missingFields: Record<string, unknown> = {}
  const profileDefaults = ['displayName', 'avatarId', 'photoURL', 'badgeId'] as const
  for (const key of profileDefaults) {
    const value = defaults[key]
    if (existing[key] === undefined || existing[key] === null) missingFields[key] = value
  }
  if (Object.keys(missingFields).length > 0) {
    await setDoc(userRef, { ...missingFields, updatedAt: serverTimestamp() }, { merge: true })
  }
  const mergedProfile = { ...defaults, ...existing, ...missingFields } as UserProfile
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

    // 2. Create Auth user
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
      await updateDoc(doc(db, 'users', res.user.uid), {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      })
      setProfile({ ...userProfile, displayName: cleanName })
      setCurrentUser({ ...res.user, displayName: cleanName } as User)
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

  const updateUserProfile = async (updates: Partial<Pick<UserProfile, 'displayName' | 'avatarId' | 'photoURL' | 'badgeId'>>) => {
    const user = auth.currentUser
    if (!user) return
    const cleanName = updates.displayName?.trim()
    if (cleanName && (cleanName.length < 3 || cleanName.length > 16)) {
      throw new Error('Gamertag must be between 3 and 16 characters.')
    }

    const safeUpdates: Partial<Pick<UserProfile, 'displayName' | 'avatarId' | 'photoURL' | 'badgeId'>> = {}
    if (cleanName) safeUpdates.displayName = cleanName
    if (updates.avatarId !== undefined) {
      if (!/^avatar_(0[1-9]|1[0-2])$/.test(updates.avatarId)) throw new Error('Choose a valid avatar.')
      safeUpdates.avatarId = updates.avatarId
    }
    if (updates.photoURL !== undefined) safeUpdates.photoURL = updates.photoURL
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

    const authUpdates: { displayName?: string; photoURL?: string } = {}
    if (safeUpdates.displayName) authUpdates.displayName = safeUpdates.displayName
    if (safeUpdates.photoURL) authUpdates.photoURL = safeUpdates.photoURL
    if (Object.keys(authUpdates).length > 0) await updateProfile(user, authUpdates)
    await updateDoc(doc(db, 'users', user.uid), { ...safeUpdates, updatedAt: serverTimestamp() })
    setCurrentUser({ ...user, ...authUpdates } as User)
    setProfile((previous) => previous ? { ...previous, ...safeUpdates } : previous)
  }

  const updateGamertag = async (name: string) => {
    await updateUserProfile({ displayName: name })
  }

  const adminEmail = String(import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase()
  const userEmail = String(currentUser?.email || '').trim().toLowerCase()
  const isAdmin = Boolean(adminEmail && userEmail && adminEmail === userEmail)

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
