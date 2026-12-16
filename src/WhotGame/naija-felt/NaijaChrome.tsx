import { Link, useLocation } from 'react-router-dom'
import { useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import PlayerIdentityBadge from '../PlayerIdentityBadge'
import useLiveUserRating from '../useLiveUserRating'
import { isMuted, toggleMute } from '../audio/soundEngine'

interface NaijaTopbarProps {
  onLogout?: () => void
  playTo?: string
  playLabel?: string
}

export function NaijaTopbar({
  onLogout,
  playTo = '/whot/singleplayer',
  playLabel = 'Play →',
}: NaijaTopbarProps) {
  const { pathname } = useLocation()
  const { currentUser, profile, logout, isAdmin } = useAuth()
  const userRating = useLiveUserRating(profile)
  const [muted, setMuted] = useState(() => isMuted())
  const displayName =
    profile?.displayName ||
    currentUser?.displayName ||
    currentUser?.email?.split('@')[0] ||
    'Player'

  const handleSignOut = async () => {
    if (onLogout) {
      onLogout()
      return
    }
    try {
      await logout()
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  return (
    <header className="nf-topbar">
      <div className="nf-topbar-row">
        <Link className="nf-wordmark" to="/whot/menu">
          Naija Whot<sup>®</sup>
        </Link>

        <nav className="nf-nav" aria-label="Whot Navigation">
          <Link to="/whot/menu" className={pathname === '/whot/menu' ? 'active' : ''}>
            Home
          </Link>
          <Link to="/whot/leaderboard" className={pathname === '/whot/leaderboard' ? 'active' : ''}>
            Leaderboard
          </Link>
          <Link to="/whot/profile" className={pathname === '/whot/profile' ? 'active' : ''}>
            Profile
          </Link>
          <Link to="/whot/singleplayer" className={pathname === '/whot/singleplayer' ? 'active' : ''}>
            Table
          </Link>
          <Link to="/whot/tournament" className={pathname === '/whot/tournament' ? 'active' : ''}>
            Tournament
          </Link>
          {isAdmin && (
            <Link to="/whot/admin" className={pathname === '/whot/admin' ? 'active' : ''}>
              Admin
            </Link>
          )}
        </nav>

        <div className="nf-topbar-right">
          <button
            type="button"
            className="nf-sound-toggle"
            onClick={() => setMuted(toggleMute())}
            aria-label={muted ? 'Unmute Whot sounds' : 'Mute Whot sounds'}
            title={muted ? 'Unmute Whot sounds' : 'Mute Whot sounds'}
            aria-pressed={muted}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            <span>{muted ? 'Muted' : 'Sound'}</span>
          </button>
          {currentUser ? (
            <div className={`menu-user-chip nf-topbar-user${isAdmin ? ' is-admin' : ''}`}>
              <span title={currentUser.email ?? ''} className="menu-user-identity-wrap">
                <PlayerIdentityBadge
                  rating={userRating}
                  name={displayName}
                  isAdmin={isAdmin}
                  className="player-identity--compact"
                  photoURL={profile?.photoURL}
                  avatarId={profile?.avatarId}
                  avatarType={profile?.avatarStyle}
                  avatarFrameId={profile?.avatarFrameId}
                  titleId={profile?.titleId}
                  badgeId={profile?.badgeId}
                  showcaseBadgeIds={profile?.showcaseBadgeIds}
                />
              </span>
              <button
                type="button"
                className="menu-logout-btn"
                onClick={() => void handleSignOut()}
                title="Sign out"
              >
                Sign out
              </button>
            </div>
          ) : (
            <>
              <Link to="/login" className="nf-pill nf-pill-ghost nf-pill-sm">
                Sign in
              </Link>
              <Link to="/login" className="nf-pill nf-pill-gold nf-pill-sm nf-hide-xs">
                Create account
              </Link>
            </>
          )}
          <Link className="nf-pill nf-pill-mint nf-pill-sm" to={playTo}>
            {playLabel}
          </Link>
        </div>
      </div>
    </header>
  )
}

export function NaijaFooter() {
  return (
    <footer className="nf-footer">
      <div className="ghost" aria-hidden="true">NAIJA</div>
      <div className="nf-wrap fgrid">
        <div>
          <h4>Paper / Felt</h4>
          <p>
            A dark design system for Naija Whot — and for every Nigerian game that joins the lobby.
          </p>
        </div>
        <div>
          <div className="nf-mono" style={{ marginBottom: 10, fontSize: 10, color: 'var(--nf-faint)' }}>
            Pages
          </div>
          <p className="nf-footer-links">
            <Link to="/whot/menu">Home</Link> ·{' '}
            <Link to="/whot/leaderboard">Leaderboard</Link> ·{' '}
            <Link to="/whot/profile">Profile</Link> ·{' '}
            <Link to="/whot/singleplayer">Table</Link> ·{' '}
            <Link to="/whot/online">Online</Link> ·{' '}
            <Link to="/whot/tournament">Tournament</Link> ·{' '}
            <Link to="/whot/roadmap">Roadmap</Link>
          </p>
        </div>
        <div>
          <div className="nf-mono" style={{ marginBottom: 10, fontSize: 10, color: 'var(--nf-faint)' }}>
            Status
          </div>
          <p>
            Naija Whot · Season 01 · Lagos, NG
            <br />
            54-card classic &amp; ranked multiplayer.
          </p>
        </div>
      </div>
    </footer>
  )
}
