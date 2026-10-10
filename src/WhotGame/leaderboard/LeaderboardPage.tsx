import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { db } from '../../firebase'
import { useAuth } from '../../auth/AuthContext'
import PlayerIdentityBadge from '../PlayerIdentityBadge'
import { getRankTier } from '../rankTiers'
import { isBadgeUnlocked, isPickableBadgeId, type BadgeId } from '../badges/badgeCatalog'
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
  rating: number
  isAdmin: boolean
  badgeId: BadgeId | null
  photoURL: string | null
  avatarStyle: 'preset' | 'dicebear'
  avatarFrameId: string
  titleId: string | null
  showcaseBadgeIds: string[]
}

type LeaderboardTab = 'elo' | 'wins' | 'winRate' | 'streak' | 'matches'
type PlayerTitle = { label: string; tone: 'gold' | 'silver' | 'bronze' | 'amber' | 'teal' | 'cyan' }

const tabs: Array<{ id: LeaderboardTab; label: string }> = [
  { id: 'elo', label: 'Elo Rating' },
  { id: 'wins', label: 'All-Time Wins' },
  { id: 'winRate', label: 'Win Rate' },
  { id: 'streak', label: 'Current Streak' },
  { id: 'matches', label: 'Most Played' },
]

function isAdminEmail(email: string): boolean {
  const adminEmail = String(import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase()
  return Boolean(adminEmail && email.trim().toLowerCase() === adminEmail)
}

function calculateElo(wins: number, losses: number, matchesPlayed: number, storedRating?: number): number {
  if (typeof storedRating === 'number' && storedRating !== 1200 && storedRating > 0) {
    return storedRating
  }
  const total = matchesPlayed > 0 ? matchesPlayed : (wins + losses)
  if (total === 0) return 1200
  const winRate = wins / total
  return Math.max(800, Math.min(1600, Math.round(1200 + (wins * 15) - (losses * 10) + ((winRate - 0.5) * 200))))
}

function getWinRate(player: RankedPlayer): number {
  return player.matchesPlayed > 0 ? (player.wins / player.matchesPlayed) * 100 : 0
}

function formatWinRate(player: RankedPlayer): string {
  if (player.matchesPlayed < 10) return 'Provisional'
  return `${getWinRate(player).toFixed(1)}%`
}

function compareDefault(a: RankedPlayer, b: RankedPlayer): number {
  return b.rating - a.rating
    || b.wins - a.wins
    || getWinRate(b) - getWinRate(a)
    || b.matchesPlayed - a.matchesPlayed
    || a.losses - b.losses
    || a.displayName.localeCompare(b.displayName)
}

function avatarColor(avatarId: string): string {
  const match = avatarId.match(/(\d+)$/)
  const index = match ? Number(match[1]) - 1 : 0
  const hue = (index * 31 + 152) % 360
  return `hsl(${hue} 34% 34%)`
}

function performanceTitle(
  player: RankedPlayer,
  rank: number,
): PlayerTitle | undefined {
  if (rank === 1) return { label: 'CHAIRMAN', tone: 'gold' }
  if (rank === 2) return { label: 'SENIOR MAN', tone: 'silver' }
  if (rank === 3) return { label: 'TABLE KINGPIN', tone: 'bronze' }
  if (player.winStreak >= 3) return { label: 'ON FIRE', tone: 'amber' }
  if (player.matchesPlayed >= 15) return { label: 'TABLE REGULAR', tone: 'teal' }
  return undefined
}

function sortForTab(players: RankedPlayer[], tab: LeaderboardTab): RankedPlayer[] {
  return [...players].sort((a, b) => {
    if (tab === 'elo') return b.rating - a.rating || compareDefault(a, b)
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
  systemBadgeId,
}: {
  player: RankedPlayer
  rank: number
  title?: PlayerTitle
  isViewer: boolean
  mobile?: boolean
  systemBadgeId?: BadgeId
}) {
  const tier = getRankTier(player.rating)
  const tierBadge = (
    <span
      className="leaderboard-tier-pill"
      style={{ color: tier.color, background: tier.bg, border: `1px solid ${tier.border}` }}
    >
      {tier.title}
    </span>
  )

  const identity = (
    <div style={{ display: 'inline-flex', alignItems: 'center' }}>
      <PlayerIdentityBadge
        name={player.displayName}
        isAdmin={player.isAdmin}
        className={mobile ? 'player-identity--compact leaderboard-player-identity' : 'leaderboard-player-identity'}
        suffix={isViewer ? 'YOU' : undefined}
        title={title?.label}
        titleTone={title?.tone}
        badgeId={player.badgeId}
        photoURL={player.photoURL}
        avatarId={player.avatarId}
        avatarType={player.avatarStyle}
        avatarFrameId={player.avatarFrameId}
        titleId={player.titleId}
        showcaseBadgeIds={player.showcaseBadgeIds}
        systemBadgeId={systemBadgeId}
        rating={player.rating}
        avatarStyle={{ background: avatarColor(player.avatarId) }}
      />
      {tierBadge}
    </div>
  )

  if (mobile) {
    return (
      <article
        id={isViewer ? 'leaderboard-self-row' : undefined}
        className={`leaderboard-mobile-card${rank <= 3 ? ' is-top-three' : ''}${isViewer ? ' is-self' : ''}${player.winStreak >= 3 ? ' is-on-fire' : ''}`}
      >
        <span className="leaderboard-mobile-rank">{String(rank).padStart(2, '0')}</span>
        {identity}
        <span className="leaderboard-mobile-stats">
          <span style={{ color: '#f5f0e8' }}><strong>{player.rating}</strong> Elo</span>
          <span style={{ color: '#f5f0e8' }}><strong>{player.wins}</strong> wins</span>
          <span style={{ color: '#f5f0e8' }}><strong>{player.losses}</strong> losses</span>
          <span style={{ color: '#f5f0e8' }}><strong>{formatWinRate(player)}</strong> win rate</span>
          <span style={{ color: '#f5f0e8' }}><strong>{player.matchesPlayed}</strong> games</span>
          <span style={{ color: '#f5f0e8' }}><strong>{player.winStreak}</strong> streak</span>
        </span>
      </article>
    )
  }

  return (
    <tr
      id={isViewer ? 'leaderboard-self-row' : undefined}
      className={`${rank <= 3 ? 'is-top-three' : ''}${isViewer ? ' is-self' : ''}${player.winStreak >= 3 ? ' is-on-fire' : ''}`}
    >
      <td className="rank-cell">{String(rank).padStart(2, '0')}</td>
      <td>{identity}</td>
      <td className="number-cell" style={{ fontWeight: 700, color: tier.color }}>{player.rating}</td>
      <td className="number-cell" style={{ color: '#f5f0e8' }}>{player.wins}</td>
      <td className="number-cell" style={{ color: '#f5f0e8' }}>{player.losses}</td>
      <td className="number-cell" style={{ color: '#f5f0e8' }}>{formatWinRate(player)}</td>
      <td className="number-cell" style={{ color: '#f5f0e8' }}>{player.matchesPlayed}</td>
      <td className="number-cell" style={{ color: '#f5f0e8' }}>{player.winStreak}</td>
    </tr>
  )
}

export default function LeaderboardPage() {
  const { currentUser } = useAuth()
  const [players, setPlayers] = useState<RankedPlayer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('elo')

  useEffect(() => {
    let active = true
    void getDocs(query(collection(db, 'users'), orderBy('wins', 'desc'), limit(100)))
      .then((snapshot) => {
        if (!active) return
        const entries = snapshot.docs.map((playerDoc) => {
          const data = playerDoc.data()
          const wins = typeof data.wins === 'number' ? data.wins : 0
          const losses = typeof data.losses === 'number' ? data.losses : 0
          const matchesPlayed = typeof data.matchesPlayed === 'number'
            ? data.matchesPlayed
            : wins + losses
          const winStreak = typeof data.winStreak === 'number' ? data.winStreak : 0
          const email = typeof data.email === 'string' ? data.email : ''
          const selectedBadge = isPickableBadgeId(data.badgeId) ? data.badgeId : null
          const rating = calculateElo(wins, losses, matchesPlayed, data.rating || data.elo)

          return {
            uid: playerDoc.id,
            email,
            displayName: typeof data.displayName === 'string' ? data.displayName : 'Player',
            avatarId: typeof data.avatarId === 'string' ? data.avatarId : 'avatar_01',
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
            avatarStyle: (data.avatarStyle === 'dicebear' ? 'dicebear' : 'preset') as 'preset' | 'dicebear',
            avatarFrameId: typeof data.avatarFrameId === 'string' ? data.avatarFrameId : 'none',
            titleId: typeof data.titleId === 'string' ? data.titleId : null,
            showcaseBadgeIds: Array.isArray(data.showcaseBadgeIds) ? data.showcaseBadgeIds.filter((id): id is string => typeof id === 'string').slice(0, 3) : [],
            wins,
            losses,
            matchesPlayed,
            winStreak,
            rating,
            isAdmin: data.isAdmin === true || data.admin === true || isAdminEmail(email),
            badgeId: selectedBadge && isBadgeUnlocked(selectedBadge, { winStreak, matchesPlayed })
              ? selectedBadge
              : null,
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

  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 220)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const defaultRanked = [...players].sort(compareDefault)
  const viewer = currentUser ? players.find((player) => player.uid === currentUser.uid) : undefined
  const viewerRank = viewer ? defaultRanked.findIndex((player) => player.uid === viewer.uid) + 1 : 0
  const visiblePlayers = sortForTab(
    activeTab === 'winRate'
      ? defaultRanked.filter((player) => player.matchesPlayed >= 10)
      : defaultRanked,
    activeTab,
  )

  const jumpToMyRank = () => {
    const el = document.getElementById('leaderboard-self-row')
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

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
              <span><strong style={{ color: '#f3bd61' }}>{viewer.rating}</strong><small>Rating</small></span>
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
              {tab.label}{tab.id === 'winRate' && <span>10+ games</span>}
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
                    <th>Rank</th><th>Player</th><th className="number-cell">Rating</th><th className="number-cell">Wins</th>
                    <th className="number-cell">Losses</th><th className="number-cell">Win rate</th>
                    <th className="number-cell">Games played</th><th className="number-cell">Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePlayers.map((player, index) => (
                    <PlayerRow
                      key={player.uid}
                      player={player}
                      rank={index + 1}
                      title={performanceTitle(player, index + 1)}
                      systemBadgeId={!player.isAdmin && index === 0 ? 'chairman' : !player.isAdmin && index === 2 ? 'kingpin' : undefined}
                      isViewer={player.uid === currentUser?.uid}
                    />
                  ))}
                </tbody>
              </table>
              <div className="leaderboard-mobile-list">
                {visiblePlayers.map((player, index) => (
                  <PlayerRow
                    key={player.uid}
                    player={player}
                    rank={index + 1}
                    title={performanceTitle(player, index + 1)}
                    systemBadgeId={!player.isAdmin && index === 0 ? 'chairman' : !player.isAdmin && index === 2 ? 'kingpin' : undefined}
                    isViewer={player.uid === currentUser?.uid}
                    mobile
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
      {viewer && viewerRank > 0 && scrolled && (
        <button
          type="button"
          className="leaderboard-jump-btn"
          onClick={jumpToMyRank}
          aria-label="Jump to my rank"
        >
          Jump to my rank (#{viewerRank})
        </button>
      )}
    </main>
  )
}
