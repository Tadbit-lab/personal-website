import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import Landing from './pages/Landing'
import { AuthProvider } from './auth/AuthContext'
import ProtectedRoute from './auth/ProtectedRoute'
import './index.css'

const Craps = lazy(() => import('./pages/Craps'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const WhotMenu = lazy(() => import('./WhotGame/WhotMenu'))
const WhotGame = lazy(() => import('./WhotGame/WhotGame'))
const LoginScreen = lazy(() => import('./auth/LoginScreen'))
const MatchmakingScreen = lazy(() => import('./WhotGame/multiplayer/MatchmakingScreen'))
const AdminDashboard = lazy(() => import('./WhotGame/admin/AdminDashboard'))
const ProfilePage = lazy(() => import('./WhotGame/ProfilePage'))
const LeaderboardPage = lazy(() => import('./WhotGame/leaderboard/LeaderboardPage'))
const ReplayPage = lazy(() => import('./WhotGame/replay/MatchReplayPage'))

function AdminAnnouncementBanner() {
  const [announcement, setAnnouncement] = useState('')
  const navigate = useNavigate()
  useEffect(() => {
    const handleAnnouncement = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail
      if (detail?.message) setAnnouncement(detail.message)
    }
    const handleRoomClosed = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail
      setAnnouncement(detail?.message || 'This room is no longer available.')
      navigate('/whot/menu')
    }
    window.addEventListener('whot:admin-announcement', handleAnnouncement)
    window.addEventListener('whot:room-closed', handleRoomClosed)
    return () => {
      window.removeEventListener('whot:admin-announcement', handleAnnouncement)
      window.removeEventListener('whot:room-closed', handleRoomClosed)
    }
  }, [navigate])
  if (!announcement) return null
  return (
    <aside role="status" style={{
      position: 'fixed', zIndex: 1000, inset: '12px 12px auto', maxWidth: 680, margin: '0 auto',
      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
      padding: '12px 14px', border: '1px solid rgba(99,214,173,.42)', borderRadius: 8,
      background: '#171d1c', color: '#f2f0e9', boxShadow: '0 8px 24px rgba(0,0,0,.3)', fontSize: 13,
    }}>
      <span>{announcement}</span>
      <button type="button" onClick={() => setAnnouncement('')} aria-label="Dismiss announcement" style={{
        border: 0, background: 'transparent', color: '#8cdbba', cursor: 'pointer',
      }}>Dismiss</button>
    </aside>
  )
}

function PageFallback() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#101414', color: '#91a09a', fontFamily: "'DM Mono', monospace", fontSize: 12, letterSpacing: '0.1em' }}>
      LOADING…
    </div>
  )
}

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <AdminAnnouncementBanner />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/craps" element={<Craps />} />
            <Route path="/dashboard" element={<Dashboard />} />

            {/* Whot Game Mode Menu */}
            <Route path="/whot/menu" element={<WhotMenu />} />

            {/* Single-player Whot (vs Bots) — public, no login required */}
            <Route path="/whot/singleplayer" element={<WhotGame />} />

            {/* Legacy redirect for /whot */}
            <Route path="/whot" element={<Navigate to="/whot/menu" replace />} />

            {/* Auth */}
            <Route path="/login" element={<LoginScreen />} />

            {/* Online Whot — protected 2-6 player multiplayer lobby */}
            <Route
              path="/whot/online"
              element={
                <ProtectedRoute>
                  <MatchmakingScreen />
                </ProtectedRoute>
              }
            />

            <Route path="/whot/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/whot/leaderboard" element={<ProtectedRoute><LeaderboardPage /></ProtectedRoute>} />
            <Route path="/whot/replay/:matchId" element={<ProtectedRoute><ReplayPage /></ProtectedRoute>} />

            {/* Admin Dashboard — protected admin console */}
            <Route
              path="/whot/admin"
              element={
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}


export default App
