import { useEffect, useState } from 'react'
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { db } from '../../firebase'
import { useAuth } from '../../auth/AuthContext'
import PlayerIdentityBadge from '../PlayerIdentityBadge'
import PlayerAvatar from '../profile/PlayerAvatar'
import { getRankTier } from '../rankTiers'
import { isBadgeUnlocked, isPickableBadgeId, type BadgeId } from '../badges/badgeCatalog'
import LiquidReveal from '../naija-felt/LiquidReveal'
import { NaijaTopbar, NaijaFooter } from '../naija-felt/NaijaChrome'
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
type ViewMode = 'cards' | 'table'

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

function sortForTab(players: RankedPlayer[], tab: LeaderboardTab): RankedPlayer[] {
  return [...players].sort((a, b) => {
    if (tab === 'elo') return b.rating - a.rating || compareDefault(a, b)
    if (tab === 'winRate') return getWinRate(b) - getWinRate(a) || compareDefault(a, b)
    if (tab === 'streak') return b.winStreak - a.winStreak || compareDefault(a, b)
    if (tab === 'matches') return b.matchesPlayed - a.matchesPlayed || compareDefault(a, b)
    return compareDefault(a, b)
  })
}

function podiumSubLine(player: RankedPlayer): string {
  if (player.winStreak >= 2) return `${player.rating} CP · ${player.winStreak}W Streak`
  if (player.matchesPlayed < 10) return `${player.rating} CP · Provisional`
  return `${player.rating} CP · ${getWinRate(player).toFixed(1)}%`
}

function PlayerRow({
  player,
  rank,
  isViewer,
  systemBadgeId,
}: {
  player: RankedPlayer
  rank: number
  isViewer: boolean
  systemBadgeId?: BadgeId
}) {
  const tier = getRankTier(player.rating)
  const winRateText = formatWinRate(player)
  const isProvisional = winRateText === 'Provisional'

  const identity = (
    <PlayerIdentityBadge
      name={player.displayName}
      isAdmin={player.isAdmin}
      className="leaderboard-player-identity"
      suffix={isViewer ? 'YOU' : undefined}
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
  )

  return (
    <tr
      id={isViewer ? 'leaderboard-self-row' : undefined}
      className={`${rank <= 3 ? `r${rank} is-top-three` : ''}${isViewer ? ' you is-self' : ''}${player.winStreak >= 3 ? ' is-on-fire' : ''}`.trim()}
    >
      <td>
        <span className="nf-rank-t">{String(rank).padStart(2, '0')}</span>
      </td>
      <td>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {identity}
          {rank === 1 && <span className="nf-crown" aria-label="Rank 1 Champion">♛</span>}
        </div>
      </td>
      <td className="num" style={{ fontWeight: 700, color: rank === 1 ? 'var(--nf-gold)' : tier.color }}>
        {player.rating}
      </td>
      <td className="num" style={{ color: player.wins > 0 ? 'var(--nf-mint)' : undefined }}>{player.wins}</td>
      <td className="num">{player.losses}</td>
      <td className="num">
        {isProvisional ? <span className="nf-prov">Provisional</span> : winRateText}
      </td>
      <td className="num">{player.matchesPlayed}</td>
      <td className="num" style={{ color: player.winStreak > 0 ? 'var(--nf-mint)' : undefined, fontWeight: player.winStreak > 0 ? 800 : undefined }}>
        {player.winStreak}
      </td>
    </tr>
  )
}

export default function LeaderboardPage() {
  const { currentUser } = useAuth()
  const [players, setPlayers] = useState<RankedPlayer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('elo')
  const [viewMode, setViewMode] = useState<ViewMode>('cards')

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

  const topThree = visiblePlayers.slice(0, 3)
  // Podium order: #2 left, #1 center elevated, #3 right
  const podiumOrder: Array<{ player: RankedPlayer; rank: number; slotClass: 'p1' | 'p2' | 'p3' }> = []
  if (topThree[1]) podiumOrder.push({ player: topThree[1], rank: 2, slotClass: 'p2' })
  if (topThree[0]) podiumOrder.push({ player: topThree[0], rank: 1, slotClass: 'p1' })
  if (topThree[2]) podiumOrder.push({ player: topThree[2], rank: 3, slotClass: 'p3' })

  const thePack = visiblePlayers.slice(3)

  return (
    <div className="whot-leaderboard-page nf-shell">
      <LiquidReveal />
      <NaijaTopbar />

      <div className="nf-wrap nf-page-head">
        <div className="nf-lb-top">
          <div className="nf-lb-intro">
            <div className="psub">Season standings</div>
            <h1>
              Leader
              <br />
              board
            </h1>
            <p>
              Season standings from real online matches. The top three are dealt as cards — the rest sit in the pack.
            </p>
          </div>
          <div className="nf-lb-count" aria-label="Leaderboard summary">
            <div className="k">Ranked players</div>
            <div className="v">{defaultRanked.length}</div>
          </div>
        </div>
      </div>

      <main className="nf-wrap" style={{ paddingTop: 8, paddingBottom: 48 }}>
        {viewer && (
          <aside className="nf-your-season" aria-label="Your leaderboard summary">
            <div className="who">
              <div className="k">Your season</div>
              <div className="rank">
                {viewerRank ? `Rank ${String(viewerRank).padStart(2, '0')}` : 'Unranked'}
              </div>
            </div>
            <div className="stats">
              <div className="st">
                <div className="n gold">{viewer.rating}</div>
                <div className="l">Rating</div>
              </div>
              <div className="st">
                <div className="n mint">{viewer.wins}</div>
                <div className="l">Wins</div>
              </div>
              <div className="st">
                <div className="n">{viewer.losses}</div>
                <div className="l">Losses</div>
              </div>
              <div className="st">
                <div className="n">{formatWinRate(viewer)}</div>
                <div className="l">Win rate</div>
              </div>
              <div className="st">
                <div className="n">{viewer.matchesPlayed}</div>
                <div className="l">Games played</div>
              </div>
            </div>
          </aside>
        )}

        <div className="nf-lb-bar">
          <div className="nf-lb-filters" role="tablist" aria-label="Leaderboard ranking">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`f ${activeTab === tab.id ? 'on' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
                {tab.id === 'winRate' && <small>10+ games</small>}
              </button>
            ))}
          </div>

          <div className="nf-view-toggle" role="group" aria-label="Leaderboard view">
            <button
              type="button"
              className={viewMode === 'cards' ? 'on' : ''}
              onClick={() => setViewMode('cards')}
            >
              Cards
            </button>
            <button
              type="button"
              className={viewMode === 'table' ? 'on' : ''}
              onClick={() => setViewMode('table')}
            >
              Table
            </button>
          </div>
        </div>

        {loading ? (
          <div className="nf-lb-table-wrap" aria-label="Loading leaderboard" aria-busy="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="leaderboard-skeleton" key={index} />
            ))}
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
        ) : viewMode === 'cards' ? (
          <div>
            {/* THE CHAMPION'S HAND (01 - 03) */}
            <div className="nf-champ-hand">
              <div className="vign" />
              <div className="nf-hand-cap">
                <span className="nf-mono">
                  The champion&apos;s hand · <b>Season 01</b>
                </span>
                <span className="nf-mono">Cards 01 — 0{topThree.length}</span>
              </div>

              <div className="nf-podium">
                {podiumOrder.map(({ player, rank, slotClass }) => {
                  const isViewer = player.uid === currentUser?.uid
                  return (
                    <div
                      key={player.uid}
                      id={isViewer ? 'leaderboard-self-row' : undefined}
                      className={`nf-plcard ${slotClass}`}
                    >
                      <div className="face">
                        {rank === 1 && <div className="ribbon">♛ Champion</div>}
                        <span className="idx">{String(rank).padStart(2, '0')}</span>
                        <div className="pav" style={{ background: avatarColor(player.avatarId) }}>
                          <PlayerAvatar
                            name={player.displayName}
                            photoURL={player.photoURL}
                            avatarId={player.avatarId}
                            avatarStyle={player.avatarStyle}
                            frameId={player.avatarFrameId}
                          />
                        </div>
                        <div className="band">
                          <div className="nm">
                            {player.displayName}
                            {isViewer ? ' · YOU' : ''}
                          </div>
                          <div className="rl">{podiumSubLine(player)}</div>
                        </div>
                        <span className="idx b">{String(rank).padStart(2, '0')}</span>
                      </div>
                      <div className="gloss" />
                      <div className="rail" />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* THE PACK (04+) */}
            {thePack.length > 0 && (
              <>
                <div className="nf-pack-head">
                  <h3>The Pack</h3>
                  <span className="nf-mono" style={{ fontSize: 9, color: 'var(--nf-faint)' }}>
                    Cards 04 — {String(visiblePlayers.length).padStart(2, '0')} · hover to peek
                  </span>
                </div>

                <div className="nf-pack">
                  {thePack.map((player, idx) => {
                    const rank = idx + 4
                    const isViewer = player.uid === currentUser?.uid
                    const tier = getRankTier(player.rating)
                    return (
                      <div
                        key={player.uid}
                        id={isViewer ? 'leaderboard-self-row' : undefined}
                        className={`nf-pk ${isViewer ? 'is-self' : ''}`}
                      >
                        <span className="ghost-rank">{String(rank).padStart(2, '0')}</span>
                        <span className="rank">{String(rank).padStart(2, '0')}</span>
                        <div className="pav" style={{ background: avatarColor(player.avatarId) }}>
                          <PlayerAvatar
                            name={player.displayName}
                            photoURL={player.photoURL}
                            avatarId={player.avatarId}
                            avatarStyle={player.avatarStyle}
                            frameId={player.avatarFrameId}
                          />
                        </div>
                        <div className="meta">
                          <div className="n">
                            <span>{player.displayName}</span>
                            {isViewer && <span className="nf-tag mint" style={{ padding: '3px 7px', fontSize: 7.5 }}>You</span>}
                            <span
                              className="nf-tag ghost"
                              style={{
                                padding: '3px 7px',
                                fontSize: 7.5,
                                color: tier.color,
                                borderColor: tier.border,
                              }}
                            >
                              {tier.title}
                            </span>
                          </div>
                          <div className="sub">
                            {player.rating} CP ·{' '}
                            {player.winStreak >= 1 ? (
                              <span className="dot">{player.winStreak}W streak</span>
                            ) : (
                              `${player.matchesPlayed} ${player.matchesPlayed === 1 ? 'game' : 'games'}`
                            )}
                          </div>
                        </div>
                        <div className="right">
                          <div className="v">{player.rating}</div>
                          <div className="l">Rating</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="nf-lb-table-wrap">
            <table className="nf-lb">
              <thead>
                <tr>
                  <th style={{ width: 70 }}>Rank</th>
                  <th>Player</th>
                  <th className="num">Rating</th>
                  <th className="num">Wins</th>
                  <th className="num">Losses</th>
                  <th className="num">Win rate</th>
                  <th className="num">Games played</th>
                  <th className="num">Streak</th>
                </tr>
              </thead>
              <tbody>
                {visiblePlayers.map((player, index) => (
                  <PlayerRow
                    key={player.uid}
                    player={player}
                    rank={index + 1}
                    systemBadgeId={!player.isAdmin && index === 0 ? 'chairman' : !player.isAdmin && index === 2 ? 'kingpin' : undefined}
                    isViewer={player.uid === currentUser?.uid}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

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

      <NaijaFooter />
    </div>
  )
}
