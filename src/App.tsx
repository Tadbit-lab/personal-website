import RatingsExplainer from './components/RatingsExplainer'
import BirthdayGreeting from './components/BirthdayGreeting';
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Landing from './pages/Landing'
import { AuthProvider } from './auth/AuthContext'
import ProtectedRoute from './auth/ProtectedRoute'
import AnnouncementBanner from './components/AnnouncementBanner'
import SiteSoundControls from './components/SiteSoundControls'
import './index.css'

const Craps = lazy(() => import('./pages/Craps'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const WhotMenu = lazy(() => import('./WhotGame/WhotMenu'))
const WhotRulesPage = lazy(() => import('./WhotGame/WhotRulesPage'))
const WhotGame = lazy(() => import('./WhotGame/WhotGame'))
const LoginScreen = lazy(() => import('./auth/LoginScreen'))
const MatchmakingScreen = lazy(() => import('./WhotGame/multiplayer/MatchmakingScreen'))
const AdminDashboard = lazy(() => import('./WhotGame/admin/AdminDashboard'))
const AdminDirectWarning = lazy(() => import('./WhotGame/admin/AdminDirectWarning'))
const ProfilePage = lazy(() => import('./WhotGame/ProfilePage'))
const LeaderboardPage = lazy(() => import('./WhotGame/leaderboard/LeaderboardPage'))
const ReplayPage = lazy(() => import('./WhotGame/replay/MatchReplayPage'))
const TournamentPage = lazy(() => import('./WhotGame/TournamentPage'))
const PlayerVotingHub = lazy(() => import('./WhotGame/PlayerVotingHub'))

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
        <AnnouncementBanner />
        <SiteSoundControls />
        <Suspense fallback={<PageFallback />}>
          <AdminDirectWarning />
          <BirthdayGreeting />
        <RatingsExplainer />
        <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/craps" element={<Craps />} />
            <Route path="/dashboard" element={<Dashboard />} />

            {/* Whot Game Mode Menu */}
            <Route path="/whot/menu" element={<WhotMenu />} />
            <Route path="/whot/rules" element={<WhotRulesPage />} />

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
            <Route path="/whot/tournament" element={<ProtectedRoute><TournamentPage /></ProtectedRoute>} />
            <Route path="/whot/roadmap" element={<ProtectedRoute><PlayerVotingHub /></ProtectedRoute>} />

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
