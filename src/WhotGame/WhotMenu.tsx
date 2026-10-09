import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import PlayerIdentityBadge from './PlayerIdentityBadge'
import { AnnouncementTicker } from '../components/AnnouncementBanner'
import './whotMenu.css'

export default function WhotMenu() {
  const navigate = useNavigate()
  const { currentUser, profile, logout, isAdmin } = useAuth()
  const wins = profile?.wins ?? 0;
  const matches = profile?.matchesPlayed ?? wins;
  const losses = Math.max(0, matches - wins);
  const winRateRatio = matches > 0 ? wins / matches : 0.5;
  const computedElo = (wins > 0 || losses > 0)
    ? Math.max(800, Math.min(1600, Math.round(1200 + (wins * 15) - (losses * 10) + ((winRateRatio - 0.5) * 200))))
    : 1200;
  const userRating = (typeof profile?.rating === 'number' && profile.rating !== 1200) ? profile.rating : computedElo;

  const handleSelectMode = (path: string) => {
    navigate(path)
  }

  const handleLogout = async () => {
    try {
      await logout()
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  const displayName =
    currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Player'
  return (
    <div className="whot-menu-page">
      {/* Navigation Bar */}
      <nav className="whot-menu-nav">
        <Link to="/" className="menu-back-link" title="Return to Hub">
          <span>Hub</span>
        </Link>

        <div className="menu-brand">
          <span className="menu-brand-badge">WHOT</span>
        </div>

        <div className="menu-auth-status">
          {currentUser ? (
            <div className={`menu-user-chip${isAdmin ? ' is-admin' : ''}`}>
              <span title={currentUser.email ?? ''} className="menu-user-identity-wrap">
                <PlayerIdentityBadge rating={userRating}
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
                onClick={handleLogout}
                title="Sign out"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link to="/login" className="menu-login-btn">
              Sign In
            </Link>
          )}
        </div>
      </nav>

      {/* Main Container */}
      <main className="whot-menu-container">
        <AnnouncementTicker />
        {/* Header Block */}
        <div className="menu-header-block">
          <span className="menu-eyebrow">CHOOSE YOUR ARENA</span>
          <h1 className="menu-title">Naija Whot Card Game</h1>
          <p className="menu-subtitle">
            Play offline against bots or join real-time online multiplayer rooms.
          </p>
        </div>

        {/* Game Mode Cards Grid */}
        <section
          className={`menu-cards-grid ${isAdmin ? 'has-admin' : ''}`}
          aria-label="Game Modes"
        >
          {/* Card 1: Single Player */}
          <div
            id="mode-card-singleplayer"
            className="mode-card singleplayer"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectMode('/whot/singleplayer')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleSelectMode('/whot/singleplayer')
              }
            }}
          >
            <div>
              <div className="mode-pill singleplayer">
                <span className="mode-pill-dot" />
                <span>OFFLINE</span>
              </div>

              <div className="mode-icon-box singleplayer" aria-hidden="true">
                <span style={{ fontSize: '11px', fontWeight: 800, fontFamily: "'DM Mono', monospace", color: '#34d399' }}>BOT</span>
              </div>

              <h2 className="mode-title">Single Player</h2>
              <p className="mode-desc">Play against bots</p>

              <ul className="mode-features">
                <li className="mode-feature-item">
                  <span className="mode-feature-check">•</span>
                  <span> Kofi Tunde and Amaka AI personalities voiced by your admin</span>
                </li>
                <li className="mode-feature-item">
                  <span className="mode-feature-check">•</span>
                  <span>Instant offline play with zero wait time</span>
                </li>
                <li className="mode-feature-item">
                  <span className="mode-feature-check">•</span>
                  <span>Authentic Nigerian card deck rules</span>
                </li>
              </ul>
            </div>

            <div className="mode-cta">
              <span>Play vs Bots</span>
              <span className="mode-cta-arrow" aria-hidden="true">→</span>
            </div>
          </div>

          {/* Card 2: Online Multiplayer */}
          <div
            id="mode-card-multiplayer"
            className="mode-card multiplayer"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectMode('/whot/online')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleSelectMode('/whot/online')
              }
            }}
          >
            <div>
              <div className="mode-pill multiplayer">
                <span className="mode-pill-dot" />
                <span>ONLINE</span>
              </div>

              <div className="mode-icon-box multiplayer" aria-hidden="true">
                <span style={{ fontSize: '11px', fontWeight: 800, fontFamily: "'DM Mono', monospace", color: '#a5b4fc' }}>NET</span>
              </div>

              <h2 className="mode-title">Online Multiplayer</h2>
              <p className="mode-desc">Find real opponents</p>

              <ul className="mode-features">
                <li className="mode-feature-item">
                  <span className="mode-feature-check">•</span>
                  <span>2 to 6 player multiplayer rooms</span>
                </li>
                <li className="mode-feature-item">
                  <span className="mode-feature-check">•</span>
                  <span>Live matchmaking queue and room hosting</span>
                </li>
                <li className="mode-feature-item">
                  <span className="mode-feature-check">•</span>
                  <span>Integrated real-time spatial voice chat</span>
                </li>
              </ul>
            </div>

            <div className="mode-cta">
              <span>Find Match</span>
              <span className="mode-cta-arrow" aria-hidden="true">→</span>
            </div>
          </div>

          {/* Card 3: Admin Panel (only if isAdmin) */}
          {isAdmin && (
            <div
              id="mode-card-admin"
              className="mode-card admin"
              role="button"
              tabIndex={0}
              onClick={() => handleSelectMode('/whot/admin')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleSelectMode('/whot/admin')
                }
              }}
            >
              <div>
                <div className="mode-pill admin">
                  <span className="mode-pill-dot" />
                  <span>ADMIN</span>
                </div>

                <div className="mode-icon-box admin" aria-hidden="true">
                  <span style={{ fontSize: '11px', fontWeight: 800, fontFamily: "'DM Mono', monospace", color: '#fbbf24' }}>ADM</span>
                </div>

                <h2 className="mode-title">Admin Panel</h2>
                <p className="mode-desc">Monitor rooms and queue</p>

                <ul className="mode-features">
                  <li className="mode-feature-item">
                    <span className="mode-feature-check">•</span>
                    <span>Inspect active rooms and match states</span>
                  </li>
                  <li className="mode-feature-item">
                    <span className="mode-feature-check">•</span>
                    <span>Live matchmaking queue monitor</span>
                  </li>
                  <li className="mode-feature-item">
                    <span className="mode-feature-check">•</span>
                    <span>Server uptime and health status</span>
                  </li>
                </ul>
              </div>

              <div className="mode-cta">
                <span>Open Dashboard</span>
                <span className="mode-cta-arrow" aria-hidden="true">→</span>
              </div>
            </div>
          )}
        </section>

        {currentUser && (
          <nav className="menu-player-links" aria-label="Player pages">
            <Link to="/whot/profile">Player Profile</Link>
            <Link to="/whot/leaderboard">Leaderboard</Link>
            <Link to="/whot/tournament">Tournament</Link>
          </nav>
        )}

        {/* Quick Reference Rules Pill */}
        <section className="menu-rules-card" aria-label="Special Rules Quick Reference">
          <div className="menu-rules-heading">
            <span className="menu-rules-badge">SPECIAL CARDS</span>
            <span>Rules Cheat Sheet</span>
          </div>

          <ul className="menu-rules-list">
            <li className="menu-rule-tag">
              <span className="menu-rule-key">20</span>
              <span>Whot (Call Suit)</span>
            </li>
            <li className="menu-rule-tag">
              <span className="menu-rule-key">2</span>
              <span>Pick Two</span>
            </li>
            <li className="menu-rule-tag">
              <span className="menu-rule-key">5</span>
              <span>Pick Three</span>
            </li>
            <li className="menu-rule-tag">
              <span className="menu-rule-key">14</span>
              <span>General Market</span>
            </li>
            <li className="menu-rule-tag">
              <span className="menu-rule-key">8</span>
              <span>Suspension</span>
            </li>
            <li className="menu-rule-tag">
              <span className="menu-rule-key">1</span>
              <span>Hold On</span>
            </li>
          </ul>
        </section>
      </main>
    </div>
  )
}
