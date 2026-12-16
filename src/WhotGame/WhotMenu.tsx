import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import useLiveUserRating from './useLiveUserRating'
import { AnnouncementTicker } from '../components/AnnouncementBanner'
import LiquidReveal from './naija-felt/LiquidReveal'
import WhotCard from './naija-felt/WhotCard'
import { NaijaTopbar, NaijaFooter } from './naija-felt/NaijaChrome'
import './whotMenu.css'

export default function WhotMenu() {
  const navigate = useNavigate()
  const { currentUser, profile, logout, isAdmin } = useAuth()
  const userRating = useLiveUserRating(profile)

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

  const wins = profile?.wins ?? 0

  return (
    <div className="whot-menu-page nf-shell">
      <LiquidReveal />
      <NaijaTopbar onLogout={handleLogout} />

      <section className="nf-hero">
        <svg className="contours" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
          <g stroke="rgba(234,242,237,0.06)" strokeWidth="1.4" fill="none">
            <path d="M-40,120 C220,60 380,190 640,130 C900,70 1120,200 1400,110" />
            <path d="M-40,220 C240,150 420,290 680,220 C940,150 1160,300 1400,200" />
            <path d="M-40,330 C260,250 460,390 720,310 C980,230 1200,380 1400,290" />
            <path d="M-40,450 C280,360 500,500 760,410 C1020,320 1240,470 1400,380" />
            <path d="M-40,580 C300,480 540,620 800,520 C1060,420 1280,570 1400,480" />
          </g>
        </svg>

        <div className="nf-wrap">
          <AnnouncementTicker />
        </div>

        <div className="nf-wrap nf-hero-grid">
          <div>
            <div className="nf-eyebrow nf-mono">
              <span className="live" />
              Season 01 · Lagos, NG · The Games Lobby
            </div>
            <h1>
              Naija
              <br />
              Whot
              <span className="num20" aria-hidden="true">20</span>
            </h1>
            <svg className="signature" viewBox="0 0 230 26" fill="none" aria-hidden="true">
              <path
                d="M2 20 C30 6, 46 24, 72 12 S 120 22, 148 10 S 196 18, 228 6"
                stroke="#C9A24D"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
            <p className="lede">
              One dark world, one hidden one. Move your mouse and a <b>glossy liquid</b> tears the
              surface open — the clean deck world lives right behind this page. Whot today.{' '}
              <b>Ayo, Ludo, Suwe</b> tomorrow.
            </p>
            <div className="cta-row">
              <a className="nf-pill nf-pill-mint" href="#lobby">
                Enter the lobby →
              </a>
              {currentUser ? (
                <Link className="nf-pill nf-pill-ghost" to="/whot/profile">
                  Player ID
                </Link>
              ) : (
                <>
                  <Link className="nf-pill nf-pill-ghost" to="/login">
                    Sign in
                  </Link>
                  <Link className="nf-pill nf-pill-ghost" to="/login">
                    Create account
                  </Link>
                </>
              )}
            </div>
            <div className="nf-hero-note">
              <div className="nf-widget">
                <div className="k">Your rating</div>
                <div className="v gold">
                  {userRating} <small>CP</small>
                </div>
              </div>
              <div className="nf-widget">
                <div className="k">Wins</div>
                <div className="v mint">
                  {wins} <small>W</small>
                </div>
              </div>
              <div className="nf-widget">
                <div className="k">Season</div>
                <div className="v">
                  S1 <small>· live</small>
                </div>
              </div>
            </div>
            <div className="nf-hint-chip nf-hint-desktop-only" style={{ marginTop: 26 }}>
              <span className="d" />
              Move your mouse — the hidden deck appears
            </div>
          </div>

          <div className="nf-card-stage">
            <WhotCard value={20} suit="stars" size="hero" />
            <div className="nf-chip-badge gold nf-float-a">★ Ranked ready</div>
            <div className="nf-chip-badge mint nf-float-b">Live · 54-card deck</div>
          </div>
        </div>

        <div className="nf-marquee" aria-hidden="true">
          <div className="track">
            <span>Whot</span><span className="dot">●</span><span>Ayo</span><span className="dot">●</span>
            <span>Ludo</span><span className="dot">●</span><span>Suwe</span><span className="dot">●</span>
            <span>Whot</span><span className="dot">●</span><span>Ayo</span><span className="dot">●</span>
            <span>Ludo</span><span className="dot">●</span><span>Suwe</span><span className="dot">●</span>
            <span>Whot</span><span className="dot">●</span><span>Ayo</span><span className="dot">●</span>
            <span>Ludo</span><span className="dot">●</span><span>Suwe</span><span className="dot">●</span>
            <span>Whot</span><span className="dot">●</span><span>Ayo</span><span className="dot">●</span>
            <span>Ludo</span><span className="dot">●</span><span>Suwe</span><span className="dot">●</span>
          </div>
        </div>
      </section>

      <section id="lobby" className="nf-lobby-section">
        <div className="nf-wrap">
          <div className="nf-sec-head">
            <span className="no">02 /</span>
            <h2>The Lobby</h2>
            <span className="flex-rule" />
            <span className="side">Choose your arena</span>
          </div>

          <div className="nf-arena-rows" role="list" aria-label="Game Modes">
            <div
              id="mode-card-singleplayer"
              className="nf-arena-row active"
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
              <span className="rid">A—01</span>
              <span className="rt">Single Player</span>
              <span className="rd">
                Kofi, Tunde, and Amaka across the felt. Instant games, zero wait — AI personalities keep the table warm.
              </span>
              <span className="rmeta">
                <span className="nf-tag mint">● Offline</span>
                <span className="num">3 bots</span>
                <span className="go" aria-hidden="true">→</span>
              </span>
            </div>

            <div
              id="mode-card-multiplayer"
              className="nf-arena-row"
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
              <span className="rid">A—02</span>
              <span className="rt">Online Multiplayer</span>
              <span className="rd">
                Two to six players, live matchmaking queue, and spatial voice chat. Real hands, real table talk.
              </span>
              <span className="rmeta">
                <span className="nf-tag gold">★ Ranked</span>
                <span className="num">2–6 seats</span>
                <span className="go" aria-hidden="true">→</span>
              </span>
            </div>

            <div
              className="nf-arena-row"
              role="button"
              tabIndex={0}
              onClick={() => handleSelectMode('/whot/tournament')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleSelectMode('/whot/tournament')
                }
              }}
            >
              <span className="rid">A—03</span>
              <span className="rt">Tournaments</span>
              <span className="rd">
                Season one competitive series. Golden laurels for the top of the table — the rest fight for CP.
              </span>
              <span className="rmeta">
                <span className="nf-tag ghost">S1 · Live</span>
                <span className="num">Bracket</span>
                <span className="go" aria-hidden="true">→</span>
              </span>
            </div>

            <div
              className="nf-arena-row"
              role="button"
              tabIndex={0}
              onClick={() => handleSelectMode('/whot/profile')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleSelectMode('/whot/profile')
                }
              }}
            >
              <span className="rid">A—04</span>
              <span className="rt">Player Profile</span>
              <span className="rd">
                Your license, your laurels, your table cosmetics, and your match replay ledger.
              </span>
              <span className="rmeta">
                <span className="nf-tag ghost">ID</span>
                <span className="num">{userRating} CP</span>
                <span className="go" aria-hidden="true">→</span>
              </span>
            </div>

            <div
              className="nf-arena-row"
              role="button"
              tabIndex={0}
              onClick={() => handleSelectMode('/whot/leaderboard')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleSelectMode('/whot/leaderboard')
                }
              }}
            >
              <span className="rid">A—05</span>
              <span className="rt">Leaderboard</span>
              <span className="rd">
                The Champion&apos;s Hand — live season Elo standings, win rates, and active streaks.
              </span>
              <span className="rmeta">
                <span className="nf-tag gold">Standings</span>
                <span className="num">Season 01</span>
                <span className="go" aria-hidden="true">→</span>
              </span>
            </div>

            <div
              className="nf-arena-row"
              role="button"
              tabIndex={0}
              onClick={() => handleSelectMode('/whot/roadmap')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleSelectMode('/whot/roadmap')
                }
              }}
            >
              <span className="rid">A—06</span>
              <span className="rt">Roadmap &amp; Votes</span>
              <span className="rd">
                Vote on Jackpot Teams, Spectator Mode, Custom House Rules, and upcoming Nigerian classics.
              </span>
              <span className="rmeta">
                <span className="nf-tag ghost">Community</span>
                <span className="num">Vote</span>
                <span className="go" aria-hidden="true">→</span>
              </span>
            </div>

            {isAdmin && (
              <div
                id="mode-card-admin"
                className="nf-arena-row is-admin-row"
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
                <span className="rid">A—07</span>
                <span className="rt">Admin Panel</span>
                <span className="rd">
                  Inspect active rooms, live matchmaking queue monitor, and server health telemetry.
                </span>
                <span className="rmeta">
                  <span className="nf-tag gold">★ Admin</span>
                  <span className="num">Console</span>
                  <span className="go" aria-hidden="true">→</span>
                </span>
              </div>
            )}
          </div>

          <section className="nf-rules-strip" aria-label="Special Rules Quick Reference">
            <div className="nf-rules-strip-head">
              <span className="nf-tag mint">Special Cards</span>
              <span className="nf-mono" style={{ fontSize: 10, color: 'var(--nf-faint)' }}>
                Rules cheat sheet
              </span>
              <Link className="nf-pill nf-pill-ghost nf-pill-sm" to="/whot/rules">Interactive rules →</Link>
            </div>
            <ul className="nf-rules-strip-chips">
              <li className="nf-tag ink">20 · Whot (Call Suit)</li>
              <li className="nf-tag ink">2 · Pick Two</li>
              <li className="nf-tag ink">5 · Pick Three</li>
              <li className="nf-tag ink">14 · General Market</li>
              <li className="nf-tag ink">8 · Suspension</li>
              <li className="nf-tag ink">1 · Hold On</li>
            </ul>
          </section>
        </div>
      </section>

      <NaijaFooter />
    </div>
  )
}
