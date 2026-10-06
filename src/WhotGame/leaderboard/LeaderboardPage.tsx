import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { db } from '../../firebase'
import PlayerIdentityBadge from '../PlayerIdentityBadge'
import '../profile.css'

interface RankedPlayer {
  uid: string
  email: string
  displayName: string
  avatarId: string
  wins: number
  losses: number
  winStreak: number
}

function isAdminEmail(email: string): boolean {
  const adminEmail = import.meta.env.VITE_ADMIN_EMAIL
  return Boolean(adminEmail && email && email.toLowerCase() === String(adminEmail).toLowerCase())
}

function winRate(player: RankedPlayer): string {
  const played = player.wins + player.losses
  return played === 0 ? '—' : `${Math.round((player.wins / played) * 100)}%`
}

export default function LeaderboardPage() {
  const [players, setPlayers] = useState<RankedPlayer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void getDocs(query(collection(db, 'users'), orderBy('wins', 'desc'), limit(50)))
      .then((snapshot) => {
        if (!active) return
        setPlayers(snapshot.docs.map((playerDoc) => {
          const data = playerDoc.data()
          return {
            uid: playerDoc.id,
            email: typeof data.email === 'string' ? data.email : '',
            displayName: typeof data.displayName === 'string' ? data.displayName : 'Player',
            avatarId: typeof data.avatarId === 'string' ? data.avatarId : 'avatar_01',
            wins: typeof data.wins === 'number' ? data.wins : 0,
            losses: typeof data.losses === 'number' ? data.losses : 0,
            winStreak: typeof data.winStreak === 'number' ? data.winStreak : 0,
          }
        }))
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load leaderboard.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [])

  return (
    <main className="whot-leaderboard-page">
      <section className="whot-leaderboard-panel">
        <header className="whot-leaderboard-header">
          <div>
            <Link className="whot-profile-back" to="/whot/menu">Back to menu</Link>
            <span className="whot-profile-kicker" style={{ display: 'block', marginTop: 20 }}>SEASON STANDINGS</span>
            <h1>Leaderboard</h1>
            <p>Top 50 players, ranked by wins and staying power.</p>
          </div>

          <div className="leaderboard-summary" aria-label="Leaderboard summary">
            <span className="leaderboard-summary-label">Players ranked</span>
            <strong>{players.length || 0}</strong>
          </div>
        </header>

        <div className="leaderboard-topbar">
          <div className="leaderboard-topbar-item">
            <span>Top form</span>
            <strong>{players[0]?.wins ? `${players[0].wins} wins` : '—'}</strong>
          </div>
          <div className="leaderboard-topbar-item">
            <span>Best streak</span>
            <strong>{players.reduce((best, player) => Math.max(best, player.winStreak), 0) || '—'}</strong>
          </div>
          <div className="leaderboard-topbar-item">
            <span>Season</span>
            <strong>2026</strong>
          </div>
        </div>

        <div className="whot-leaderboard-content">
          {loading ? (
            <div aria-label="Loading leaderboard" aria-busy="true">
              {Array.from({ length: 5 }, (_, index) => <div className="leaderboard-skeleton" key={index} />)}
            </div>
          ) : error ? (
            <div className="whot-leaderboard-message is-error" role="alert">Could not load leaderboard: {error}</div>
          ) : players.length === 0 ? (
            <div className="whot-leaderboard-message">No ranked players yet</div>
          ) : (
            <>
              <table className="whot-leaderboard-table">
                <thead>
                  <tr><th>Rank</th><th>Player</th><th className="number-cell">Wins</th><th className="number-cell">Losses</th><th className="number-cell">Win rate</th><th className="number-cell">Streak</th></tr>
                </thead>
                <tbody>
                  {players.map((player, index) => (
                    <tr key={player.uid} className={index < 3 ? 'is-top-three' : ''}>
                      <td className="rank-cell">{String(index + 1).padStart(2, '0')}</td>
                      <td>
                        <PlayerIdentityBadge
                          name={player.displayName}
                          isAdmin={isAdminEmail(player.email)}
                          avatarStyle={{ background: `linear-gradient(145deg, hsl(${(index * 31 + 152) % 360} 43% 42%), hsl(${(index * 31 + 152) % 360} 48% 23%))` }}
                        />
                      </td>
                      <td className="number-cell">{player.wins}</td>
                      <td className="number-cell">{player.losses}</td>
                      <td className="number-cell">{winRate(player)}</td>
                      <td className="number-cell">{player.winStreak}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="leaderboard-mobile-list">
                {players.map((player, index) => (
                  <article className={`leaderboard-mobile-card${index < 3 ? ' is-top-three' : ''}`} key={player.uid}>
                    <span className="leaderboard-mobile-rank">{String(index + 1).padStart(2, '0')}</span>
                    <PlayerIdentityBadge
                      name={player.displayName}
                      isAdmin={isAdminEmail(player.email)}
                      className="player-identity--compact"
                      avatarStyle={{ background: `linear-gradient(145deg, hsl(${(index * 31 + 152) % 360} 43% 42%), hsl(${(index * 31 + 152) % 360} 48% 23%))` }}
                    />
                    <span className="leaderboard-mobile-stats">
                      <span>{player.wins} wins</span><span>{player.losses} losses</span><span>{winRate(player)} win rate</span><span>{player.winStreak} streak</span>
                    </span>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  )
}
