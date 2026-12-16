import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import RandomQuoteGenerator from '../components/RandomQuoteGenerator'

function Landing() {
  const { currentUser } = useAuth()

  return (
    <main
      className="landing-page page-image"
      style={{ backgroundImage: `url('${import.meta.env.BASE_URL}images/hero.webp')` }}
    >
      {/* Solid translucent overlay — no blur, no gradient */}
      <div className="hero-overlay" aria-hidden="true" />

      <section className="landing-content" aria-labelledby="landing-title">
        <p className="eyebrow">PERSONAL SYSTEMS / 01</p>
        <h1 id="landing-title">Personal Systems</h1>
        <p className="landing-subtitle">Craps simulation, stock intelligence, and Whot card game.</p>
        <div className="landing-actions">
          <Link className="action-button" to="/craps">
            Launch Craps Game <span aria-hidden="true">↗</span>
          </Link>
          <Link className="action-button" to="/dashboard">
            Open Stock Dashboard <span aria-hidden="true">↗</span>
          </Link>
          <Link className="action-button" to="/whot/menu">
            Launch Whot Game <span aria-hidden="true">↗</span>
          </Link>
        </div>

        <nav className="landing-auth-links" aria-label="Account access">
          {currentUser ? (
            <Link className="landing-auth-link" to="/whot/profile">
              Player Profile <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <>
              <Link className="landing-auth-link" to="/login">
                Sign in <span aria-hidden="true">→</span>
              </Link>
              <Link className="landing-auth-link is-create" to="/login">
                Create account <span aria-hidden="true">→</span>
              </Link>
            </>
          )}
        </nav>
      </section>

      <div className="hero-quote" aria-label="Random quote">
        <RandomQuoteGenerator />
      </div>

      <footer className="landing-footer">
        <span>TABIT-LABs</span>
      </footer>
    </main>
  )
}

export default Landing
