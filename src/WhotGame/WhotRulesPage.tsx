import { useState } from 'react'
import { Link } from 'react-router-dom'
import LiquidReveal from './naija-felt/LiquidReveal'
import WhotCard from './naija-felt/WhotCard'
import { NaijaTopbar, NaijaFooter } from './naija-felt/NaijaChrome'
import './whotRules.css'

type Arena = 'solo' | 'online' | 'tournament'
type SoloRules = 'standard' | 'brutality'

const cards = [
  { value: 1, suit: 'circles' as const, name: 'Hold On', detail: 'Play again immediately.' },
  { value: 2, suit: 'triangles' as const, name: 'Pick Two', detail: 'Next player draws two. A matching 2 can stack the penalty.' },
  { value: 5, suit: 'squares' as const, name: 'Pick Three', detail: 'Next player draws three. A matching 5 can stack the penalty.' },
  { value: 8, suit: 'circles' as const, name: 'Suspension', detail: 'Skip the next player.' },
  { value: 8, suit: 'stars' as const, name: 'Star 8', detail: 'Skip the next two players. Star cards count double points.' },
  { value: 14, suit: 'crosses' as const, name: 'General Market', detail: 'Every other player draws one card.' },
  { value: 20, suit: 'stars' as const, name: 'Whot', detail: 'Wild card: play it, then call the shape that play continues with.' },
]

const steps = [
  ['Match', 'Play a card with the same shape or number as the top discard. Whot 20 can be played at any time; call a shape when you use it.'],
  ['Draw or play', 'You may pick from the market. After one draw, play a legal card or pass your turn. If a penalty is active, play a matching 2 or 5 to stack it, or draw the full penalty.'],
  ['Use action cards', 'Resolve the card effect, then continue from the next eligible player. Hold On gives you another play.'],
  ['Call your last card', 'When holding two cards, call Last Card before playing one. Forgetting costs two market cards.'],
  ['Win', 'First player to empty their hand wins. Star cards count double points; Whot 20 counts 20.'],
] as const

export default function WhotRulesPage() {
  const [arena, setArena] = useState<Arena>('solo')
  const [soloRules, setSoloRules] = useState<SoloRules>('standard')

  return (
    <div className="nf-shell whot-rules-page">
      <LiquidReveal />
      <NaijaTopbar />
      <main className="nf-wrap whot-rules-main">
        <div className="nf-sec-head">
          <span className="no">07 /</span>
          <h2>How to Play</h2>
          <span className="flex-rule" />
          <span className="side">Whot Field Guide</span>
        </div>

        <header className="whot-rules-hero">
          <p className="whot-rules-kicker">The rules, at a glance</p>
          <h1>Read the table.<br /><em>Play your hand.</em></h1>
          <p>Match shape or number, use action cards with care, and be first to clear your hand.</p>
        </header>

        <section className="whot-rules-section" aria-labelledby="rules-arena-title">
          <div className="whot-rules-section-head">
            <span className="whot-rules-index">01</span>
            <div><p className="whot-rules-kicker">Choose your table</p><h2 id="rules-arena-title">Modes &amp; arenas</h2></div>
          </div>
          <div className="whot-rules-tabs" role="tablist" aria-label="Game arena">
            {([
              ['solo', 'Solo'], ['online', 'Online'], ['tournament', 'Tournament'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`rules-tab-${key}`}
                aria-selected={arena === key}
                aria-controls="rules-arena-panel"
                className={arena === key ? 'is-active' : ''}
                onClick={() => setArena(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div id="rules-arena-panel" className="whot-rules-arena-panel" role="tabpanel" aria-labelledby={`rules-tab-${arena}`}>
            {arena === 'solo' && (
              <>
                <div className="whot-rules-mode-switch" role="group" aria-label="Solo ruleset">
                  <button type="button" aria-pressed={soloRules === 'standard'} className={soloRules === 'standard' ? 'is-active' : ''} onClick={() => setSoloRules('standard')}>Standard</button>
                  <button type="button" aria-pressed={soloRules === 'brutality'} className={soloRules === 'brutality' ? 'is-active' : ''} onClick={() => setSoloRules('brutality')}>Brutality</button>
                </div>
                <h3>Solo · {soloRules === 'standard' ? 'Standard' : 'Brutality'}</h3>
                <p>{soloRules === 'standard'
                  ? 'Classic rules with automatic play validation. Choose bot intelligence for your opponents.'
                  : 'Same card play, with a five-second challenge window after each play. Challenge an illegal play before the window closes.'}</p>
              </>
            )}
            {arena === 'online' && <><h3>Online · Standard only</h3><p>Play live with two to six players. Online currently uses Standard rules; Brutality is not available online.</p></>}
            {arena === 'tournament' && <><span className="nf-tag gold">Preview · Not open yet</span><h3>Tournament format preview</h3><p>The bracket page is a format preview. Tournament registration and match scheduling are not open yet.</p><Link className="nf-pill nf-pill-ghost nf-pill-sm" to="/whot/tournament">View bracket preview →</Link></>}
          </div>

          <div className="whot-rules-bots">
            <div><p className="whot-rules-kicker">Solo opponents</p><h3>Pick a bot level</h3></div>
            <div className="whot-rules-bot-list">
              <article><span className="bot-dot chill" /><b>Chill</b><small>Casual</small></article>
              <article><span className="bot-dot sharp" /><b>Sharp</b><small>Tactical</small></article>
              <article><span className="bot-dot ruthless" /><b>Ruthless</b><small>Aggressive</small></article>
            </div>
          </div>
        </section>

        <section className="whot-rules-section" aria-labelledby="rules-turn-title">
          <div className="whot-rules-section-head">
            <span className="whot-rules-index">02</span>
            <div><p className="whot-rules-kicker">A turn, step by step</p><h2 id="rules-turn-title">How to play</h2></div>
          </div>
          <div className="whot-rules-steps">
            {steps.map(([title, detail], index) => (
              <details className="whot-rules-step" key={title}>
                <summary><span className="step-number">0{index + 1}</span><span>{title}</span><i aria-hidden="true">+</i></summary>
                <p>{detail}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="whot-rules-section" aria-labelledby="rules-cards-title">
          <div className="whot-rules-section-head">
            <span className="whot-rules-index">03</span>
            <div><p className="whot-rules-kicker">Know the moves</p><h2 id="rules-cards-title">Special cards</h2></div>
          </div>
          <p className="whot-rules-intro">Tap or focus a card to open its effect. Matching cards and called shapes decide what can follow.</p>
          <div className="whot-rules-card-grid">
            {cards.map((card) => (
              <details className="whot-rules-card" key={`${card.value}-${card.suit}`}>
                <summary>
                  <WhotCard value={card.value} suit={card.suit} size={58} flat isPlayable={false} />
                  <span className="card-copy"><small>{String(card.value).padStart(2, '0')} · SPECIAL</small><b>{card.name}</b><span>Tap for effect</span></span>
                  <i aria-hidden="true">+</i>
                </summary>
                <p>{card.detail}</p>
              </details>
            ))}
            <details className="whot-rules-card last-card-rule">
              <summary><span className="last-card-mark">!</span><span className="card-copy"><small>TABLE CALL</small><b>Last Card</b><span>Tap for effect</span></span><i aria-hidden="true">+</i></summary>
              <p>Call Last Card when you have two cards, before playing one. If you forget, take two cards from the market.</p>
            </details>
          </div>
          <p className="whot-rules-footnote">Star suit cards count double points. Whot 20 counts 20 points.</p>
        </section>

        <section className="whot-rules-brutality" aria-labelledby="rules-brutality-title">
          <span className="nf-tag mint">Brutality only</span>
          <h2 id="rules-brutality-title">Five seconds. Make it count.</h2>
          <p>After a play, opponents get five seconds to challenge it.</p>
          <div className="whot-rules-challenge-outcomes">
            <article><b>Challenge succeeds</b><span>Illegal play is returned; offender picks up the entire discard pile. Turn passes to the player after the offender.</span></article>
            <article><b>False challenge</b><span>Challenger draws two cards from the market.</span></article>
          </div>
        </section>

        <div className="whot-rules-bottom-links">
          <Link className="nf-pill nf-pill-mint" to="/whot/singleplayer">Take a seat →</Link>
          <Link className="nf-pill nf-pill-ghost" to="/whot/menu">Back to lobby</Link>
        </div>
      </main>
      <NaijaFooter />
    </div>
  )
}
