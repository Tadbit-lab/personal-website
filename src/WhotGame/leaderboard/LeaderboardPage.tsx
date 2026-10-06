import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, getDocs } from 'firebase/firestore'
import { db } from '../../firebase'
import { useAuth } from '../../auth/AuthContext'
import PlayerIdentityBadge from '../PlayerIdentityBadge'
import '../profile.css'

interface RankedPlayer {
  uid: string
  email: string
  displayName: string
  avatarId: string
  wins: number
  losses: number
  matchesPlayed: number
  winStreak: number
  isAdmin: boolean
}

type LeaderboardTab = 'wins' | 'winRate' | 'streak' | 'matches'
type PlayerTitle = { label: string; tone: 'gold' | 'silver' | 'bronze' | 'amber' | 'teal' | 'cyan' }

const tabs: Array<{ id: LeaderboardTab; label: string }> = [
  { id: 'wins', label: 'All-Time Wins' },
  { id: 'winRate', label: 'Win Rate' },
  { id: 'streak', label: 'Current Streak' },
  { id: 'matches', label: 'Most Played' },
]

function isAdminEmail(email: string): boolean {
  const adminEmail = String(import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase()
  return Boolean(adminEmail && email.trim().toLowerCase() === adminEmail)
}

function getWinRate(player: RankedPlayer): number {
  return player.matchesPlayed > 0 ? (player.wins / player.matchesPlayed) * 100 : 0
}

function formatWinRate(player: RankedPlayer): string {
  return `${getWinRate(player).toFixed(1)}%`
}

function compareDefault(a: RankedPlayer, b: RankedPlayer): number {
  return b.wins - a.wins
    || getWinRate(b) - getWinRate(a)
    || b.matchesPlayed - a.matchesPlayed
    || a.losses - b.losses
    || a.displayName.localeCompare(b.displayName)
}

function avatarColor(avatarId: string): string {
  const match = avatarId.match(/(\d+)$/)
  const index = match ? Number(match[1]) - 1 : 0
  const hue = (index * 31 + 152) % 360
  return `linear-gradient(145deg, hsl(${hue} 43% 42%), hsl(${hue} 48% 23%))`
}

function performanceTitle(
  player: RankedPlayer,
  defaultRank: number,
  rankedPlayers: RankedPlayer[],
): PlayerTitle | undefined {
  if (defaultRank === 1) return { label: 'CHAIRMAN', tone: 'gold' }
  if (defaultRank === 2) return { label: 'SENIOR MAN', tone: 'silver' }
  if (defaultRank === 3) return { label: 'TABLE KINGPIN', tone: 'bronze' }

  const highestStreak = Math.max(0, ...rankedPlayers.map((entry) => entry.winStreak))
  if (player.winStreak >= 5 || (highestStreak > 0 && player.winStreak === highestStreak)) {
    return { label: 'ON FIRE', tone: 'amber' }
  }

  const mostPlayed = rankedPlayers.reduce((leader, entry) =>
    entry.matchesPlayed > leader.matchesPlayed ? entry : leader, rankedPlayers[0])
  if (mostPlayed?.uid === player.uid) return { label: 'TABLE REGULAR', tone: 'teal' }

  const eligibleForRate = rankedPlayers.filter((entry) => entry.matchesPlayed >= 10)
  const sharpShooter = [...eligibleForRate].sort((a, b) =>
    getWinRate(b) - getWinRate(a) || compareDefault(a, b),
  )[0]
  if (sharpShooter?.uid === player.uid) return { label: 'SHARP SHOOTER', tone: 'cyan' }
  return undefined
}

function sortForTab(players: RankedPlayer[], tab: LeaderboardTab): RankedPlayer[] {
  return [...players].sort((a, b) => {
    if (tab === 'winRate') return getWinRate(b) - getWinRate(a) || compareDefault(a, b)
    if (tab === 'streak') return b.winStreak - a.winStreak || compareDefault(a, b)
    if (tab === 'matches') return b.matchesPlayed - a.matchesPlayed || compareDefault(a, b)
    return compareDefault(a, b)
  })
}

function PlayerRow({
  player,
  rank,
  title,
  isViewer,
  mobile = false,
}: {
  player: RankedPlayer
  rank: number
  title?: PlayerTitle
  isViewer: boolean
  mobile?: boolean
}) {
  const identity = (
    <PlayerIdentityBadge
      name={player.displayName}
      isAdmin={player.isAdmin}
      className={mobile ? 'player-identity--compact leaderboard-player-identity' : 'leaderboard-player-identity'}
      suffix={isViewer ? 'YOU' : undefined}
      title={title?.label}
      titleTone={title?.tone}
      avatarStyle={{ background: avatarColor(player.avatarId) }}
    />
  )

  if (mobile) {
    return (
      <article className={`leaderboard-mobile-card${rank <= 3 ? ' is-top-three' : ''}${isViewer ? ' is-self' : ''}`}>
        <span className="leaderboard-mobile-rank">{String(rank).padStart(2, '0')}</span>
        {identity}
        <span className="leaderboard-mobile-stats">
          <span><strong>{player.wins}</strong> wins</span>
          <span><strong>{player.losses}</strong> losses</span>
          <span><strong>{formatWinRate(player)}</strong> win rate</span>
          <span><strong>{player.matchesPlayed}</strong> games</span>
          <span><strong>{player.winStreak}</strong> streak</span>
        </span>
      </article>
    )
  }

  return (
    <tr className={`${rank <= 3 ? 'is-top-three' : ''}${isViewer ? ' is-self' : ''}`}>
      <td className="rank-cell">{String(rank).padStart(2, '0')}</td>
      <td>{identity}</td>
      <td className="number-cell">{player.wins}</td>
      <td className="number-cell">{player.losses}</td>
      <td className="number-cell">{formatWinRate(player)}</td>
      <td className="number-cell">{player.matchesPlayed}</td>
      <td className="number-cell">{player.winStreak}</td>
    </tr>
  )
}

export default function LeaderboardPage() {
  const { currentUser } = useAuth()
  const [players, setPlayers] = useState<RankedPlayer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('wins')

  useEffect(() => {
    let active = true
    void getDocs(collection(db, 'users'))
      .then((snapshot) => {
        if (!active) return
        const entries = snapshot.docs.map((playerDoc) => {
          const data = playerDoc.data()
          const wins = typeof data.wins === 'number' ? data.wins : 0
          const losses = typeof data.losses === 'number' ? data.losses : 0
          const matchesPlayed = typeof data.matchesPlayed === 'number'
            ? data.matchesPlayed
            : wins + losses
          const email = typeof data.email === 'string' ? data.email : ''
          return {
            uid: playerDoc.id,
            email,
            displayName: typeof data.displayName === 'string' ? data.displayName : 'Player',
            avatarId: typeof data.avatarId === 'string' ? data.avatarId : 'avatar_01',
            wins,
            losses,
            matchesPlayed,
            winStreak: typeof data.winStreak === 'number' ? data.winStreak : 0,
            isAdmin: data.isAdmin === true || data.admin === true || isAdminEmail(email),
          }
        })
        setPlayers(entries)
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load leaderboard.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [])

  const defaultRanked = [...players].filter((player) => player.matchesPlayed > 0).sort(compareDefault)
  const viewer = currentUser ? players.find((player) => player.uid === currentUser.uid) : undefined
  const viewerRank = viewer ? defaultRanked.findIndex((player) => player.uid === viewer.uid) + 1 : 0
  const visiblePlayers = sortForTab(
    activeTab === 'winRate'
      ? defaultRanked.filter((player) => player.matchesPlayed >= 5)
      : defaultRanked,
    activeTab,
  )

  return (
    <main className="whot-leaderboard-page">
      <section className="whot-leaderboard-panel">
        <header className="whot-leaderboard-header">
          <div>
            <Link className="whot-profile-back" to="/whot/menu">Back to menu</Link>
            <span className="whot-profile-kicker" style={{ display: 'block', marginTop: 20 }}>SEASON STANDINGS</span>
            <h1>Leaderboard</h1>
            <p>Season standings from real online matches.</p>
          </div>
          <div className="leaderboard-summary" aria-label="Leaderboard summary">
            <span className="leaderboard-summary-label">Ranked players</span>
            <strong>{defaultRanked.length}</strong>
          </div>
        </header>

        {viewer && (
          <aside className="leaderboard-self-summary" aria-label="Your leaderboard summary">
            <div className="leaderboard-self-heading">
              <span className="leaderboard-summary-label">Your season</span>
              <strong>{viewerRank ? `Rank ${viewerRank}` : 'Unranked'}</strong>
            </div>
            <div className="leaderboard-self-stats">
              <span><strong>{viewer.wins}</strong><small>Wins</small></span>
              <span><strong>{viewer.losses}</strong><small>Losses</small></span>
              <span><strong>{formatWinRate(viewer)}</strong><small>Win rate</small></span>
              <span><strong>{viewer.matchesPlayed}</strong><small>Games played</small></span>
            </div>
          </aside>
        )}

        <div className="leaderboard-tabs" role="tablist" aria-label="Leaderboard ranking">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? 'is-active' : ''}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}{tab.id === 'winRate' && <span>5+ games</span>}
            </button>
          ))}
        </div>

        <div className="whot-leaderboard-content">
          {loading ? (
            <div aria-label="Loading leaderboard" aria-busy="true">
              {Array.from({ length: 6 }, (_, index) => <div className="leaderboard-skeleton" key={index} />)}
            </div>
          ) : error ? (
            <div className="whot-leaderboard-message is-error" role="alert">
              Could not load leaderboard: {error}
            </div>
          ) : defaultRanked.length === 0 ? (
            <div className="whot-leaderboard-message">
              No ranked players yet. Win online matches to appear here.
            </div>
          ) : visiblePlayers.length === 0 ? (
            <div className="whot-leaderboard-message">
              No players have completed enough matches for this ranking yet.
            </div>
          ) : (
            <>
              <table className="whot-leaderboard-table">
                <thead>
                  <tr>
                    <th>Rank</th><th>Player</th><th className="number-cell">Wins</th>
                    <th className="number-cell">Losses</th><th className="number-cell">Win rate</th>
                    <th className="number-cell">Games played</th><th className="number-cell">Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePlayers.map((player, index) => {
                    const defaultRank = defaultRanked.findIndex((entry) => entry.uid === player.uid) + 1
                    return (
                      <PlayerRow
                        key={player.uid}
                        player={player}
                        rank={index + 1}
                        title={performanceTitle(player, defaultRank, defaultRanked)}
                        isViewer={player.uid === currentUser?.uid}
                      />
                    )
                  })}
                </tbody>
              </table>
              <div className="leaderboard-mobile-list">
                {visiblePlayers.map((player, index) => {
                  const defaultRank = defaultRanked.findIndex((entry) => entry.uid === player.uid) + 1
                  return (
                    <PlayerRow
                      key={player.uid}
                      player={player}
                      rank={index + 1}
                      title={performanceTitle(player, defaultRank, defaultRanked)}
                      isViewer={player.uid === currentUser?.uid}
                      mobile
                    />
                  )
                })}
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  )
}
