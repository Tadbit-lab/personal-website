import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  type User,
} from 'firebase/auth'
import { auth } from '../firebase'

interface AuthContextValue {
  currentUser: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string, displayName?: string) => Promise<void>
  logout: () => Promise<void>
  updateGamertag: (name: string) => Promise<void>
  isAdmin: boolean
}

// eslint-disable-next-line react-refresh/only-export-components
export function getGamertag(user: User | null): string {
  return user?.displayName || user?.email?.split('@')[0] || 'Player'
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
    const res = await createUserWithEmailAndPassword(auth, email, password)
    if (displayName && res.user) {
      await updateProfile(res.user, { displayName })
      setCurrentUser({ ...res.user, displayName } as User)
    }
  }

  const logout = async () => {
    await signOut(auth)
  }

  const updateGamertag = async (name: string) => {
    if (!auth.currentUser) return
    await updateProfile(auth.currentUser, { displayName: name })
    setCurrentUser({ ...auth.currentUser, displayName: name } as User)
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

