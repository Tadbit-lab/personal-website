import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { User } from 'firebase/auth'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { useAuth, type UserProfile } from '../auth/AuthContext'
import { db } from '../firebase'
import PlayerIdentityBadge from './PlayerIdentityBadge'
import BadgeMark from './badges/BadgeMark'
import { BADGES, isBadgeUnlocked, type BadgeId } from './badges/badgeCatalog'
import './profile.css'

const avatarIds = Array.from({ length: 12 }, (_, index) => `avatar_${String(index + 1).padStart(2, '0')}`)

function avatarColor(avatarId: string): string {
  const index = Number(avatarId.slice(-2)) - 1
  const hue = (index * 31 + 152) % 360
  return `linear-gradient(145deg, hsl(${hue} 43% 42%), hsl(${hue} 48% 23%))`
}

export default function ProfilePage() {
  const { currentUser, profile, isAdmin, updateUserProfile, logout } = useAuth()
  if (!profile) {
    return (
      <main className="whot-profile-page">
        <section className="whot-profile-panel" role="status">Loading profile…</section>
      </main>
    )
  }

  return (
    <ProfileForm
      key={profile.uid}
      currentUser={currentUser}
      profile={profile}
      isAdmin={isAdmin}
      updateUserProfile={updateUserProfile}
      logout={logout}
    />
  )
}

function ProfileForm({
  currentUser,
  profile,
  isAdmin,
  updateUserProfile,
  logout,
}: {
  currentUser: User | null
  profile: UserProfile
  isAdmin: boolean
  updateUserProfile: (updates: Partial<Pick<UserProfile, 'displayName' | 'avatarId' | 'photoURL' | 'badgeId'>>) => Promise<void>
  logout: () => Promise<void>
}) {
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState(profile.displayName)
  const [avatarId, setAvatarId] = useState(profile.avatarId)
  const [badgeId, setBadgeId] = useState<BadgeId | null>(profile.badgeId ?? null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setMessage('')
    const cleanName = displayName.trim()
    if (cleanName.length < 3 || cleanName.length > 16) {
      setError('Gamertag must be between 3 and 16 characters.')
      return
    }
    setSaving(true)
    try {
      await updateUserProfile({
        displayName: cleanName,
        avatarId,
        photoURL: `/images/avatars/${avatarId}.png`,
        badgeId,
      })
      setMessage('Profile saved.')
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const name = displayName || profile?.displayName || 'Player'
  const badgeLockReason = (candidate: BadgeId): string | null => {
    const badge = BADGES.find((entry) => entry.id === candidate)
    if (!badge) return 'Unavailable'
    if (badge.rarity === 'admin-only') return 'Admin only'
    if (badge.rarity === 'system') return badge.id === 'chairman' ? 'Reach Rank 1' : 'Reach Rank 3'
    if (!isBadgeUnlocked(candidate, {
      winStreak: profile?.winStreak ?? 0,
      matchesPlayed: profile?.matchesPlayed ?? 0,
    })) return badge.lockedReason ?? 'Locked'
    return null
  }

  return (
    <main className="whot-profile-page">
      <section className="whot-profile-panel">
        <header className="whot-profile-header">
          <Link className="whot-profile-back" to="/whot/menu">Back to menu</Link>
          <span className="whot-profile-kicker">PLAYER ACCOUNT</span>
          <PlayerIdentityBadge
            name={name}
            isAdmin={isAdmin}
            className="whot-profile-identity"
            avatarStyle={{ background: avatarColor(avatarId) }}
            badgeId={badgeId}
          />
          <h1>Player Profile</h1>
          <p>Set the name and look other players see at the table.</p>
        </header>

        <form className="whot-profile-form" onSubmit={handleSave}>
          <label className="whot-profile-label" htmlFor="profile-email">Email</label>
          <input id="profile-email" className="whot-profile-input" type="email" value={currentUser?.email ?? ''} readOnly />

          <label className="whot-profile-label" htmlFor="profile-gamertag">Gamertag</label>
          <input
            id="profile-gamertag"
            className="whot-profile-input"
            type="text"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            minLength={3}
            maxLength={16}
            autoComplete="nickname"
            required
          />
          <span className="whot-profile-hint">3–16 characters</span>

          <fieldset className="whot-avatar-fieldset">
            <legend className="whot-profile-label">Choose an avatar</legend>
            <div className="whot-avatar-grid">
              {avatarIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`whot-avatar-option${avatarId === id ? ' is-selected' : ''}`}
                  style={{ '--avatar-background': avatarColor(id) } as React.CSSProperties}
                  onClick={() => setAvatarId(id)}
                  aria-label={`Select avatar ${id.slice(-2)}`}
                  aria-pressed={avatarId === id}
                >
                  <span>{name.charAt(0).toUpperCase()}</span>
                  <small>{id.slice(-2)}</small>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="whot-badge-fieldset">
            <legend className="whot-profile-label">Table Badge</legend>
            <p className="whot-badge-intro">Choose one mark to carry beside your name.</p>
            <div className="whot-badge-grid">
              <button
                type="button"
                className={`whot-badge-option whot-badge-none${badgeId === null ? ' is-selected' : ''}`}
                onClick={() => setBadgeId(null)}
                aria-pressed={badgeId === null}
              >
                <span className="whot-badge-option-icon" aria-hidden="true">None</span>
                <strong>No badge</strong>
                <small>Keep it clean</small>
              </button>
              {BADGES.map((badge) => {
                const lockReason = badgeLockReason(badge.id)
                const locked = Boolean(lockReason)
                return (
                  <button
                    key={badge.id}
                    type="button"
                    className={`whot-badge-option${badgeId === badge.id ? ' is-selected' : ''}${locked ? ' is-locked' : ''}`}
                    onClick={() => setBadgeId(badge.id)}
                    disabled={locked}
                    aria-pressed={badgeId === badge.id}
                    title={locked ? lockReason ?? badge.description : badge.description}
                  >
                    <span className="whot-badge-option-icon"><BadgeMark badgeId={badge.id} /></span>
                    <strong>{badge.label}</strong>
                    <small>{locked ? lockReason : badge.description}</small>
                  </button>
                )
              })}
            </div>
          </fieldset>

          {error && <p className="whot-profile-feedback is-error" role="alert">{error}</p>}
          {message && <p className="whot-profile-feedback" role="status">{message}</p>}

          <button type="submit" className="whot-profile-save" disabled={saving || !profile}>
            {saving ? 'Saving…' : 'Save Profile'}
          </button>
        </form>

        {currentUser && <RecentMatches uid={currentUser.uid} />}
        <button type="button" className="whot-profile-signout" onClick={() => void handleLogout()}>Sign out</button>
      </section>
    </main>
  )
}

interface RecentMatch {
  id: string
  roomId?: string
  winnerUid?: string | null
  players?: Array<{ uid: string; name: string }>
  playedAt?: { toDate?: () => Date }
  createdAt?: { toDate?: () => Date }
}

function RecentMatches({ uid }: { uid: string }) {
  const [matches, setMatches] = useState<RecentMatch[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    void getDocs(query(
      collection(db, 'matches'),
      where('participantUids', 'array-contains', uid),
    )).then((snapshot) => {
      const recent = snapshot.docs
        .map((match) => ({ id: match.id, ...match.data() }) as RecentMatch)
        .sort((first, second) => {
          const firstDate = first.playedAt?.toDate?.() || first.createdAt?.toDate?.()
          const secondDate = second.playedAt?.toDate?.() || second.createdAt?.toDate?.()
          return (secondDate?.getTime() || 0) - (firstDate?.getTime() || 0)
        })
      if (!cancelled) setMatches(recent.slice(0, 10))
    }).catch((loadError: unknown) => {
      if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Could not load recent matches.')
    })
    return () => { cancelled = true }
  }, [uid])

  return (
    <section className="whot-recent-matches" aria-labelledby="recent-matches-title">
      <div className="whot-recent-matches-heading">
        <div><span className="whot-profile-kicker">MATCH HISTORY</span><h2 id="recent-matches-title">Recent matches</h2></div>
        <Link to="/whot/leaderboard">Standings</Link>
      </div>
      {error && <p className="whot-profile-feedback is-error" role="alert">{error}</p>}
      {!error && matches.length === 0 && <p className="whot-badge-intro">Completed online matches will appear here.</p>}
      <div className="whot-recent-match-list">
        {matches.map((match) => {
          const won = match.winnerUid === uid
          const opponents = match.players?.filter((player) => player.uid !== uid).map((player) => player.name).join(', ') || 'Opponent'
          const date = match.playedAt?.toDate?.() || match.createdAt?.toDate?.()
          return (
            <article className="whot-recent-match" key={match.id}>
              <div><strong>{won ? 'Win' : 'Match'}</strong><span>vs {opponents}</span></div>
              <time>{date?.toLocaleDateString() || 'Recent'}</time>
              <Link to={`/whot/replay/${encodeURIComponent(match.id)}`}>Replay Match</Link>
            </article>
          )
        })}
      </div>
    </section>
  )
}
