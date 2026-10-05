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
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore'
import { auth, db } from '../firebase'

interface AuthContextValue {
  currentUser: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string, displayName?: string) => Promise<void>
  loginWithGoogle: () => Promise<User>
  logout: () => Promise<void>
  updateGamertag: (name: string) => Promise<void>
  isAdmin: boolean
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
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user)
      setLoading(false)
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

  const updateGamertag = async (name: string) => {
    if (!auth.currentUser) return
    const cleanName = name.trim()
    if (!cleanName) {
      throw new Error('Gamertag cannot be empty.')
    }
    const tagKey = cleanName.toLowerCase()
    const currentTag = auth.currentUser.displayName?.toLowerCase()

    if (currentTag === tagKey) return

    const tagSnap = await getDoc(doc(db, 'gamertags', tagKey))
    if (tagSnap.exists()) {
      const existingData = tagSnap.data()
      if (existingData?.uid && existingData.uid !== auth.currentUser.uid) {
        throw new Error(`Gamertag "${cleanName}" is already taken. Please choose another.`)
      }
    }

    await updateProfile(auth.currentUser, { displayName: cleanName })

    try {
      await setDoc(doc(db, 'gamertags', tagKey), {
        uid: auth.currentUser.uid,
        displayName: cleanName,
        email: auth.currentUser.email,
        updatedAt: serverTimestamp(),
      })
      if (currentTag && currentTag !== tagKey) {
        await deleteDoc(doc(db, 'gamertags', currentTag)).catch(() => {})
      }
    } catch (saveErr) {
      console.warn('Could not update gamertag document:', saveErr)
    }

    setCurrentUser({ ...auth.currentUser, displayName: cleanName } as User)
  }

  const adminEmail = import.meta.env.VITE_ADMIN_EMAIL
  const isAdmin = Boolean(
    currentUser?.email &&
    adminEmail &&
    currentUser.email.toLowerCase() === String(adminEmail).toLowerCase()
  )

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loading,
        login,
        signup,
        loginWithGoogle,
        logout,
        updateGamertag,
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
