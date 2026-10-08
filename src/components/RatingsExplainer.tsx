import { useEffect, useState } from 'react'
import './ratingsExplainer.css'

const STORAGE_BANNER = 'whot-ratings-banner-dismissed-v1'
const STORAGE_SEEN = 'whot-ratings-explainer-seen-v1'

const TIERS: Array<{ range: string; name: string }> = [
  { range: '0–999', name: 'Street' },
  { range: '1000–1199', name: 'Area' },
  { range: '1200–1399', name: 'Hustle (start)' },
  { range: '1400–1599', name: 'Captain' },
  { range: '1600–1799', name: 'Legend' },
  { range: '1800+', name: 'Elder' },
]

export default function RatingsExplainer() {
  const [bannerOpen, setBannerOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem(STORAGE_BANNER) === '1'
      const params = new URLSearchParams(window.location.search)
      const force = params.get('ratingsHelp') === '1'
      if (force) {
        setModalOpen(true)
        return
      }
      if (!dismissed) setBannerOpen(true)
    } catch {
      setBannerOpen(true)
    }
  }, [])

  const openModal = () => {
    setModalOpen(true)
    try {
      localStorage.setItem(STORAGE_SEEN, '1')
    } catch {
      /* ignore */
    }
  }

  const dismissBanner = () => {
    setBannerOpen(false)
    try {
      localStorage.setItem(STORAGE_BANNER, '1')
    } catch {
      /* ignore */
    }
  }

  const closeModal = () => setModalOpen(false)

  return (
    <>
      {bannerOpen && (
        <aside className="ratings-banner" role="region" aria-label="Ranked ratings introduction">
          <div className="ratings-banner-copy">
            <div className="ratings-banner-kicker">Ranked ratings</div>
            <p className="ratings-banner-text">
              Whot now uses a chess-style rating. New players start at <strong>1200 (Hustle)</strong>.
              Wins against stronger opponents pay more. Hands stay hidden in live play.
            </p>
          </div>
          <div className="ratings-banner-actions">
            <button type="button" className="ratings-banner-btn is-primary" onClick={openModal}>
              How ratings work
            </button>
            <button type="button" className="ratings-banner-dismiss" onClick={dismissBanner} aria-label="Dismiss">
              ×
            </button>
          </div>
        </aside>
      )}

      {modalOpen && (
        <div className="ratings-modal-backdrop" role="presentation" onClick={closeModal}>
          <div
            className="ratings-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ratings-explainer-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ratings-modal-header">
              <div>
                <div className="ratings-modal-kicker">Competitive framework</div>
                <h2 id="ratings-explainer-title">How Whot ratings work</h2>
              </div>
              <button type="button" className="ratings-modal-close" onClick={closeModal} aria-label="Close">
                ×
              </button>
            </div>

            <div className="ratings-modal-body">
              <section>
                <h3>Starting point</h3>
                <p>
                  Every new account begins at <strong>1200 Elo (Hustle)</strong>. Early games use a higher
                  K-factor so your rating moves quickly toward your true level.
                </p>
              </section>

              <section>
                <h3>Like chess, not a win counter</h3>
                <p>
                  Beating a higher-rated player earns more points. Beating a much lower-rated player earns less.
                  Upsets swing ratings harder. Multiplayer games compare you pairwise against each seat, then average.
                </p>
              </section>

              <section>
                <h3>Hidden hands</h3>
                <p>
                  Live win-chance hints only use public information (hand counts, open card, discard history).
                  Nobody sees another player’s private cards during a match. Full hand review is admin replay only.
                </p>
              </section>

              <section>
                <h3>Legacy players</h3>
                <p>
                  Existing accounts are seeded from past wins and losses so long-time players are not reset to zero.
                  Seeded ratings are clamped so the ladder stays stable.
                </p>
              </section>

              <section>
                <h3>Bot games</h3>
                <p>
                  Practice vs bots does not fully replace ranked human play. Ranked ladder movement is driven by
                  real opponent matches.
                </p>
              </section>

              <section>
                <h3>Tiers</h3>
                <ul className="ratings-tier-list">
                  {TIERS.map((tier) => (
                    <li key={tier.name}>
                      <span>{tier.name}</span>
                      <strong>{tier.range}</strong>
                    </li>
                  ))}
                </ul>
              </section>

              <div className="ratings-note">
                Ranked results are written by the game server. Clients cannot submit their own rating changes.
              </div>

              <div className="ratings-modal-footer">
                <button type="button" className="ratings-banner-btn is-primary" onClick={closeModal}>
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function openRatingsExplainer() {
  window.dispatchEvent(new CustomEvent('whot:open-ratings-explainer'))
}
