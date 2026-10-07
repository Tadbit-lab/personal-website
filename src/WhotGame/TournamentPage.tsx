import { Link } from 'react-router-dom'
import './tournament.css'

const bracket = [
  { round: 'ROUND OF 8', matches: [['Qualifier 01', 'Qualifier 02'], ['Qualifier 03', 'Qualifier 04'], ['Qualifier 05', 'Qualifier 06'], ['Qualifier 07', 'Qualifier 08']] },
  { round: 'SEMIFINALS', matches: [['Winner · Match 1', 'Winner · Match 2'], ['Winner · Match 3', 'Winner · Match 4']] },
  { round: 'FINAL', matches: [['Semifinal winner', 'Semifinal winner']] },
]

export default function TournamentPage() {
  return (
    <main className="whot-tournament-page">
      <section className="whot-tournament-panel">
        <Link to="/whot/menu">Back to menu</Link>
        <p className="whot-tournament-kicker">WHOT COMPETITIVE SERIES</p>
        <h1>Tournament bracket</h1>
        <p className="whot-tournament-copy">Tournament registration and match scheduling are not open yet. This bracket preview shows the planned format.</p>
        <div className="whot-tournament-bracket" aria-label="Tournament bracket preview">
          {bracket.map((round) => <section className="whot-tournament-round" key={round.round}>
            <h2>{round.round}</h2>
            {round.matches.map((match, index) => <article className="whot-tournament-match" key={`${round.round}-${index}`}>
              <span>{match[0]}</span><span>{match[1]}</span>
            </article>)}
          </section>)}
        </div>
      </section>
    </main>
  )
}
