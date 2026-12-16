import { Link } from 'react-router-dom'
import LiquidReveal from './naija-felt/LiquidReveal'
import { NaijaTopbar, NaijaFooter } from './naija-felt/NaijaChrome'
import './tournament.css'

const bracket = [
  { round: 'ROUND OF 8', matches: [['Qualifier 01', 'Qualifier 02'], ['Qualifier 03', 'Qualifier 04'], ['Qualifier 05', 'Qualifier 06'], ['Qualifier 07', 'Qualifier 08']] },
  { round: 'SEMIFINALS', matches: [['Winner · Match 1', 'Winner · Match 2'], ['Winner · Match 3', 'Winner · Match 4']] },
  { round: 'FINAL', matches: [['Semifinal winner', 'Semifinal winner']] },
]

export default function TournamentPage() {
  return (
    <div className="whot-tournament-page nf-shell">
      <LiquidReveal />
      <NaijaTopbar />

      <section className="nf-tourn-hero">
        <svg className="nf-tourn-contours" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
          <g stroke="rgba(234,242,237,0.06)" strokeWidth="1.4" fill="none">
            <path d="M-40,70 C220,20 380,120 640,70 C900,20 1120,130 1400,60" />
            <path d="M-40,150 C240,90 420,200 680,140 C940,80 1160,210 1400,130" />
          </g>
        </svg>

        <div className="nf-wrap">
          <div className="nf-sec-head" style={{ marginBottom: 22 }}>
            <span className="no">05 /</span>
            <h2>Competitive Series</h2>
            <span className="flex-rule" />
            <span className="side">Format Preview</span>
          </div>

          <div className="nf-tourn-head-grid">
            <div>
              <p className="whot-tournament-kicker">WHOT COMPETITIVE SERIES</p>
              <h1 className="nf-tourn-title">Tournament Bracket</h1>
              <p className="whot-tournament-copy">
                Tournament registration and match scheduling are not open yet. This bracket preview shows the planned format.
              </p>
            </div>
            <div className="nf-tourn-actions">
              <span className="nf-tag gold">Format Preview · Not Open Yet</span>
              <Link className="nf-pill nf-pill-ghost nf-pill-sm" to="/whot/menu">
                ← Back to menu
              </Link>
            </div>
          </div>
        </div>
      </section>

      <main className="nf-wrap" style={{ paddingBottom: 48 }}>
        <section className="whot-tournament-panel" aria-label="Tournament bracket preview">
          <div className="nf-tourn-panel-cap">
            <span className="nf-mono">Planned elimination format · <b>8 qualifiers</b></span>
            <span className="nf-mono">3 rounds · single elimination</span>
          </div>

          <div className="whot-tournament-bracket">
            {bracket.map((round) => (
              <section
                className={`whot-tournament-round ${round.round === 'FINAL' ? 'is-final' : ''}`}
                key={round.round}
              >
                <h2>{round.round}</h2>
                {round.matches.map((match, index) => (
                  <article className="whot-tournament-match" key={`${round.round}-${index}`}>
                    <span className="nf-tourn-slot">
                      <em className="nf-tourn-seed">0{index * 2 + 1}</em>
                      {match[0]}
                    </span>
                    <span className="nf-tourn-slot">
                      <em className="nf-tourn-seed">0{index * 2 + 2}</em>
                      {match[1]}
                    </span>
                  </article>
                ))}
              </section>
            ))}
          </div>
        </section>
      </main>

      <NaijaFooter />
    </div>
  )
}
