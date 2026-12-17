import { getRankTierFromRating } from './PlayerIdentityBadge'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { User } from 'firebase/auth'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { useAuth, type UserProfile } from '../auth/AuthContext'
import { db } from '../firebase'
import PlayerIdentityBadge from './PlayerIdentityBadge'
import useLiveUserRating from './useLiveUserRating'
import {
  ACHIEVEMENTS,
  CARD_BACKS,
  TITLES,
  dicebearAvatarUrl,
  presetAvatarUrl,
  type AchievementId,
  type AvatarFrameId,
  type CardBackId,
  type PersonalityBadgeId,
  type TableThemeId,
  type TitleId,
} from './profile/cosmeticsCatalog'
import PlayerAvatar from './profile/PlayerAvatar'
import { uploadImage } from '../utils/uploadImage'
import ProfileBadgePicker from './profile/ProfileBadgePicker'
import ProfileShowcase from './profile/ProfileShowcase'
import PlayerAreaSharing from './profile/PlayerAreaSharing'
import { AvatarFramePicker, CardBackPicker, TableFeltPicker } from './profile/ProfileThemePicker'
import { gameSocket } from './multiplayer/GameSocket'
import LiquidReveal from './naija-felt/LiquidReveal'
import PlayerCard from './naija-felt/PlayerCard'
import { NaijaTopbar, NaijaFooter } from './naija-felt/NaijaChrome'
import './profile.css'

const avatarIds = Array.from({ length: 12 }, (_, index) => `avatar_${String(index + 1).padStart(2, '0')}`)

export default function ProfilePage() {
  const { currentUser, profile, isAdmin, updateUserProfile, logout } = useAuth()
  if (!profile) {
    return (
      <div className="whot-profile-page nf-shell">
        <NaijaTopbar />
        <main className="nf-wrap" style={{ paddingTop: 64 }}>
          <section className="whot-profile-panel" role="status">
            Loading profile…
          </section>
        </main>
      </div>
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
  updateUserProfile: (updates: Partial<Pick<UserProfile, 'displayName' | 'photoURL' | 'avatarId' | 'avatarStyle' | 'cardBackId' | 'tableThemeId' | 'avatarFrameId' | 'titleId' | 'badgeId' | 'showcaseBadgeIds'>>) => Promise<void>
  logout: () => Promise<void>
}) {
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState(profile.displayName)
  const [avatarId, setAvatarId] = useState(profile.avatarId)
  const [avatarStyle, setAvatarStyle] = useState<'preset' | 'dicebear'>(profile.avatarStyle)
  const [generator, setGenerator] = useState<'bottts' | 'identicon'>(
    profile.photoURL?.includes('/identicon/') ? 'identicon' : 'bottts',
  )
  const [avatarFrameId, setAvatarFrameId] = useState<AvatarFrameId>(profile.avatarFrameId)
  const [cardBackId, setCardBackId] = useState<CardBackId>(profile.cardBackId)
  const [tableThemeId, setTableThemeId] = useState<TableThemeId>(profile.tableThemeId)
  const [titleId, setTitleId] = useState<TitleId | null>(profile.titleId)
  const [badgeId, setBadgeId] = useState<PersonalityBadgeId | null>(
    profile.badgeId && ['sharp', 'clutch', 'seer', 'market', 'chaos', 'patient', 'bully', 'diplomat'].includes(profile.badgeId)
      ? profile.badgeId as PersonalityBadgeId
      : null,
  )
  const [showcaseBadgeIds, setShowcaseBadgeIds] = useState<string[]>(profile.showcaseBadgeIds.slice(0, 3))
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [customAvatarURL, setCustomAvatarURL] = useState(
    profile.photoURL?.startsWith('https://res.cloudinary.com/') ? profile.photoURL : '',
  )
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarFileInput = useRef<HTMLInputElement>(null)

  const name = displayName || profile.displayName || 'Player'
  const visibleShowcaseBadgeIds = showcaseBadgeIds.filter((id) => profile.achievementsUnlocked.includes(id)).slice(0, 3)
  const wins = profile.wins ?? 0
  const matchesPlayed = profile.matchesPlayed ?? 0
  const winRate = matchesPlayed > 0 ? ((wins / matchesPlayed) * 100).toFixed(1) : '0.0'
  const winRateLabel = `${winRate}%`

  const userRating = useLiveUserRating(profile)
  const userTier = getRankTierFromRating(userRating)

  const primaryPlaystyle = (profile as { primaryStyle?: string })?.primaryStyle || (wins >= 3 ? 'Aggressor' : 'Tactician')

  const playstyleDescriptions: Record<string, string> = {
    Aggressor: 'You aggressively pressure opponents using Pick 2 and Pick 3 penalty cards.',
    Tactician: 'You control match tempo and skip turns using Hold On and Suspension cards.',
    'Chaos Agent': 'You frequently manipulate active suits and throw opponents off using Whot 20 cards.',
    Defender: 'You excel at blocking opponent penalty attacks and surviving heavy draws.',
    Balanced: 'You maintain a well-rounded tactical balance between offense, defense, and control.',
  }

  const xp = profile.xp ?? 0
  const level = Math.floor(xp / 500) + 1
  const titleOptions = TITLES.map((entry) => ({ id: entry.id, label: entry.label, unlock: entry.unlock }))
  const titleIsUnlocked = (id: TitleId) => {
    if (id === 'the_seer') return (profile.winStreak ?? 0) >= 3
    if (id === 'market_boss') return matchesPlayed >= 10
    if (id === 'last_card') return wins >= 1
    if (id === 'sharp_player') return wins >= 10
    if (id === 'senior_man') return wins >= 25
    return false
  }
  const avatarPhoto = customAvatarURL || (avatarStyle === 'dicebear' ? dicebearAvatarUrl(name, generator) : presetAvatarUrl(avatarId))
  const resolvedPhotoURL = customAvatarURL || (avatarStyle === 'dicebear' ? avatarPhoto : profile.photoURL || null)

  const activeTitleLabel = TITLES.find((t) => t.id === titleId)?.label || userTier.title

  const unlockedCardAchievements = ACHIEVEMENTS
    .filter((a) => profile.achievementsUnlocked.includes(a.id))
    .slice(0, 4)
    .map((a, idx) => ({
      id: a.id,
      label: a.label,
      tone: (idx < 2 ? 'gold' : idx === 2 ? 'mint' : 'ghost') as 'gold' | 'mint' | 'ghost',
    }))

  const receiveAvatarFile = async (file?: File) => {
    if (!file) return
    setError('')
    if (!file.type.startsWith('image/')) { setError('Choose an image file.'); return }
    if (file.size > 2 * 1024 * 1024) { setError('Image must be 2 MB or smaller.'); return }
    setUploadingAvatar(true)
    try {
      setCustomAvatarURL(await uploadImage(file))
      setMessage('Avatar uploaded. Save your profile to apply it.')
    } catch (uploadError: unknown) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload the avatar.')
    } finally {
      setUploadingAvatar(false)
      if (avatarFileInput.current) avatarFileInput.current.value = ''
    }
  }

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
      const nextPhotoURL = customAvatarURL || (avatarStyle === 'dicebear' ? dicebearAvatarUrl(cleanName, generator) : null)
      await updateUserProfile({
        displayName: cleanName,
        avatarId,
        avatarStyle,
        photoURL: nextPhotoURL,
        avatarFrameId,
        cardBackId,
        tableThemeId,
        titleId,
        badgeId,
        showcaseBadgeIds: visibleShowcaseBadgeIds,
      })
      void gameSocket.registerPlayerPresence({
        displayName: cleanName,
        photoURL: nextPhotoURL,
        avatarId,
        avatarStyle,
        avatarFrameId,
        cardBackId,
        tableThemeId,
        titleId,
        badgeId,
        showcaseBadgeIds: visibleShowcaseBadgeIds,
      }).catch(() => {})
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

  const toggleShowcaseBadge = (id: AchievementId) => {
    setShowcaseBadgeIds((selected) => selected.includes(id)
      ? selected.filter((entry) => entry !== id)
      : selected.length < 3 ? [...selected, id] : selected)
  }

  const licenseCode = `#NW-${profile.uid.slice(0, 4).toUpperCase()}`

  return (
    <div className="whot-profile-page nf-shell">
      <LiquidReveal />
      <NaijaTopbar onLogout={() => void handleLogout()} />

      <div className="nf-wrap nf-page-head">
        <div className="nf-sec-head" style={{ marginBottom: 0 }}>
          <span className="no">03 /</span>
          <h2>Player ID</h2>
          <span className="flex-rule" />
          <span className="side">You are a Whot card — hover or tap to flip</span>
        </div>
      </div>

      <main className="nf-wrap" style={{ paddingTop: 28, paddingBottom: 48 }}>
        <PlayerAreaSharing />
        <div className="nf-ph-grid">
          {/* Left: Identity & Telemetry */}
          <div>
            <div className="nf-mono" style={{ fontSize: 10.5, letterSpacing: '0.26em', color: 'var(--nf-muted)' }}>
              Season 01 · Lagos, NG · Level {level} · License {licenseCode}
            </div>
            <h1 className="nf-pname">{name}</h1>

            <div className="nf-chip-row">
              <span className="nf-tag gold">★ {userTier.title}</span>
              <span className="nf-tag mint">● Live</span>
              <span
                className="nf-tag ghost"
                title={`${primaryPlaystyle.toUpperCase()}: ${playstyleDescriptions[primaryPlaystyle] || playstyleDescriptions.Balanced}`}
              >
                {primaryPlaystyle}
              </span>
            </div>

            <div className="nf-profile-identity-strip">
              <PlayerIdentityBadge
                rating={userRating}
                name={name}
                isAdmin={isAdmin}
                className="whot-profile-identity"
                photoURL={resolvedPhotoURL}
                avatarId={avatarId}
                avatarType={avatarStyle}
                avatarFrameId={avatarFrameId}
                titleId={titleId}
                badgeId={badgeId}
                showcaseBadgeIds={visibleShowcaseBadgeIds}
              />
            </div>

            <div className="nf-pstats-row">
              <div className="nf-widget">
                <div className="k">Rating</div>
                <div className="v gold">{userRating}</div>
              </div>
              <div className="nf-widget">
                <div className="k">Wins</div>
                <div className="v mint">{wins}</div>
              </div>
              <div className="nf-widget">
                <div className="k">Win rate</div>
                <div className="v">
                  {winRate}
                  <small>%</small>
                </div>
              </div>
              <div className="nf-widget">
                <div className="k">Streak</div>
                <div className="v">
                  {profile.winStreak ?? 0} <small>W</small>
                </div>
              </div>
            </div>

            <div className="nf-fields">
              <div className="f">
                <span className="k">Handle</span>
                <span className="v">@{name}</span>
              </div>
              <div className="f" title={playstyleDescriptions[primaryPlaystyle] || playstyleDescriptions.Balanced}>
                <span className="k">Playstyle</span>
                <span className="v">{primaryPlaystyle}</span>
              </div>
              <div className="f">
                <span className="k">Experience</span>
                <span className="v">{xp} XP · {matchesPlayed} games</span>
              </div>
            </div>

            <div className="nf-profile-actions">
              <a className="nf-pill nf-pill-mint" href="#profile-editor">
                Edit license
              </a>
              <Link className="nf-pill nf-pill-ghost" to="/whot/leaderboard">
                See standings
              </Link>
              <Link className="nf-pill nf-pill-ghost" to="/whot/menu">
                Lobby
              </Link>
            </div>

            <div className="nf-hint-chip nf-hint-desktop-only" style={{ marginTop: 24 }}>
              <span className="d" />
              Hover the card to flip it · move your mouse — the deck hides behind
            </div>
          </div>

          {/* Right: Flippable 3D PlayerCard */}
          <PlayerCard
            name={name}
            rankLabel={String(level).padStart(2, '0')}
            subtitle={`${activeTitleLabel} · Suit of Stars`}
            photoURL={resolvedPhotoURL}
            avatarId={avatarId}
            avatarStyle={avatarStyle}
            frameId={avatarFrameId}
            rating={userRating}
            wins={wins}
            matchesPlayed={matchesPlayed}
            winRateLabel={winRateLabel}
            achievements={unlockedCardAchievements}
            licenseFootLeft="S1 · Lagos"
            licenseFootRight={licenseCode}
          />
        </div>

        {/* Ledger + Swatch Specimen Strip */}
        <div className="nf-ledger-wrap">
          {currentUser && <RecentMatches uid={currentUser.uid} />}

          <div className="nf-specimens">
            <div className="cap">
              <h3>Card back specimens</h3>
              <span className="nf-mono" style={{ fontSize: 9, color: 'var(--nf-faint)' }}>
                Active · {CARD_BACKS.find((c) => c.id === cardBackId)?.label || 'Classic'}
              </span>
            </div>
            <div className="nf-sw-row">
              {CARD_BACKS.map((back) => (
                <button
                  type="button"
                  key={back.id}
                  className={`nf-sw ${cardBackId === back.id ? 'is-selected' : ''}`}
                  onClick={() => setCardBackId(back.id)}
                >
                  <div className={`felt nf-sw-${back.id}`} />
                  <div className="lbl">
                    <div className="n">{back.label}</div>
                    <div className="d">{back.description}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Full License & Cosmetics Editor */}
        <section id="profile-editor" className="whot-profile-panel nf-editor-panel">
          <div className="nf-sec-head" style={{ marginBottom: 24 }}>
            <span className="no">04 /</span>
            <h2>Edit License &amp; Cosmetics</h2>
            <span className="flex-rule" />
            <span className="side">Syncs to Firebase &amp; Live Tables</span>
          </div>

          <form className="whot-profile-form" onSubmit={handleSave}>
            <section className="profile-cosmetic-section">
              <h2>Identity and avatar</h2>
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

              <div className="profile-avatar-mode" role="group" aria-label="Avatar style">
                <button
                  type="button"
                  className={avatarStyle === 'preset' && !customAvatarURL ? 'is-selected' : ''}
                  onClick={() => { setAvatarStyle('preset'); setCustomAvatarURL('') }}
                  aria-pressed={avatarStyle === 'preset' && !customAvatarURL}
                >
                  Preset gallery
                </button>
                <button
                  type="button"
                  className={avatarStyle === 'dicebear' ? 'is-selected' : ''}
                  onClick={() => { setAvatarStyle('dicebear'); setCustomAvatarURL('') }}
                  aria-pressed={avatarStyle === 'dicebear'}
                >
                  Generated vector
                </button>
              </div>
              <div
                className={`profile-avatar-dropzone${uploadingAvatar ? ' is-uploading' : ''}`}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => { event.preventDefault(); void receiveAvatarFile(event.dataTransfer.files[0]) }}
              >
                <PlayerAvatar name={name} avatarStyle={avatarStyle} avatarId={avatarId} photoURL={avatarPhoto} frameId={avatarFrameId} />
                <div>
                  <strong>{customAvatarURL ? 'Custom avatar selected' : 'Custom avatar'}</strong>
                  <span>Drop an image here or choose a file. Maximum 2 MB.</span>
                </div>
                <input
                  ref={avatarFileInput}
                  className="profile-avatar-file"
                  type="file"
                  accept="image/*"
                  onChange={(event) => void receiveAvatarFile(event.target.files?.[0])}
                  aria-label="Upload custom avatar"
                />
                <button
                  type="button"
                  className="profile-upload-button"
                  onClick={() => avatarFileInput.current?.click()}
                  disabled={uploadingAvatar}
                >
                  {uploadingAvatar && (
                    <svg className="profile-upload-spinner" viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="40 20" />
                    </svg>
                  )}
                  {uploadingAvatar ? 'Uploading' : 'Upload Custom Avatar'}
                </button>
              </div>
              {avatarStyle === 'preset' ? (
                <div className="whot-avatar-grid">
                  {avatarIds.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`whot-avatar-option${avatarId === id && !customAvatarURL ? ' is-selected' : ''}`}
                      onClick={() => { setAvatarId(id); setCustomAvatarURL('') }}
                      aria-label={`Select preset avatar ${id.slice(-2)}`}
                      aria-pressed={avatarId === id && !customAvatarURL}
                    >
                      <img src={presetAvatarUrl(id)} alt="" />
                      <small>{id.slice(-2)}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="profile-generator">
                  <label className="whot-profile-label" htmlFor="avatar-generator">Vector style</label>
                  <select
                    id="avatar-generator"
                    className="whot-profile-input"
                    value={generator}
                    onChange={(event) => setGenerator(event.target.value as 'bottts' | 'identicon')}
                  >
                    <option value="bottts">Bottts</option>
                    <option value="identicon">Identicon</option>
                  </select>
                  <p className="profile-section-copy">Generated from “{name}” using the free DiceBear API.</p>
                  <PlayerAvatar name={name} avatarStyle="dicebear" photoURL={dicebearAvatarUrl(name, generator)} frameId={avatarFrameId} />
                </div>
              )}
              <AvatarFramePicker value={avatarFrameId} onChange={setAvatarFrameId} />
              <fieldset className="profile-cosmetic-section">
                <legend>Title</legend>
                <div className="profile-title-options">
                  <button
                    type="button"
                    className={titleId === null ? 'is-selected' : ''}
                    onClick={() => setTitleId(null)}
                    aria-pressed={titleId === null}
                  >
                    No title
                  </button>
                  {titleOptions.map((title) => {
                    const unlocked = titleIsUnlocked(title.id)
                    return (
                      <button
                        key={title.id}
                        type="button"
                        className={`${titleId === title.id ? 'is-selected' : ''}${unlocked ? '' : ' is-locked'}`}
                        onClick={() => unlocked && setTitleId(title.id)}
                        aria-pressed={titleId === title.id}
                        title={unlocked ? title.label : title.unlock}
                        disabled={!unlocked}
                      >
                        {title.label}
                        {!unlocked && <small>{title.unlock}</small>}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </section>

            <section className="profile-cosmetic-section">
              <h2>Table cosmetics</h2>
              <CardBackPicker value={cardBackId} onChange={setCardBackId} />
              <TableFeltPicker value={tableThemeId} onChange={setTableThemeId} />
            </section>

            <ProfileBadgePicker selected={badgeId} onSelect={setBadgeId} />
            <ProfileShowcase
              unlockedIds={profile.achievementsUnlocked}
              selectedIds={visibleShowcaseBadgeIds}
              onToggle={toggleShowcaseBadge}
            />

            {profile.achievementsUnlocked.length === 0 && (
              <span className="profile-achievement-count">
                {ACHIEVEMENTS.length} achievements to earn through ranked play
              </span>
            )}
            {error && <p className="whot-profile-feedback is-error" role="alert">{error}</p>}
            {message && <p className="whot-profile-feedback" role="status">{message}</p>}
            <button type="submit" className="whot-profile-save" disabled={saving || !profile}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </form>

          <button type="button" className="whot-profile-signout" onClick={() => void handleLogout()}>
            Sign out
          </button>
        </section>
      </main>

      <NaijaFooter />
    </div>
  )
}

interface RecentMatch {
  id: string
  roomId?: string
  winnerUid?: string | null
  totalMoves?: number
  mode?: string
  players?: Array<{ uid: string; name: string }>
  playedAt?: { toDate?: () => Date }
  createdAt?: { toDate?: () => Date }
}

function RecentMatches({ uid }: { uid: string }) {
  const [matches, setMatches] = useState<RecentMatch[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    void getDocs(query(collection(db, 'matches'), where('participantUids', 'array-contains', uid)))
      .then((snapshot) => {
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
    <section className="nf-results" aria-labelledby="recent-matches-title">
      <div className="rhead">
        <h3 id="recent-matches-title">Recent matches</h3>
        <Link to="/whot/leaderboard">Standings →</Link>
      </div>
      {error && <p className="whot-profile-feedback is-error" style={{ padding: '16px 24px 0' }} role="alert">{error}</p>}
      {!error && matches.length === 0 && (
        <p className="whot-badge-intro" style={{ padding: '20px 24px', margin: 0 }}>
          Completed online matches will appear here.
        </p>
      )}
      {matches.length > 0 && (
        <div className="nf-res-scroll">
          <table className="nf-res">
            <thead>
              <tr>
                <th style={{ width: 64 }} />
                <th>Opponent</th>
                <th>Mode</th>
                <th>Moves</th>
                <th>When</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {matches.map((match) => {
                const won = match.winnerUid === uid
                const opponents = match.players?.filter((player) => player.uid !== uid).map((player) => player.name).join(', ') || 'Opponent'
                const date = match.playedAt?.toDate?.() || match.createdAt?.toDate?.()
                return (
                  <tr key={match.id}>
                    <td>
                      <span className={`wl ${won ? 'w' : 'l'}`}>{won ? 'W' : 'L'}</span>
                    </td>
                    <td className="opp">vs {opponents}</td>
                    <td>{match.mode || 'Ranked'}</td>
                    <td>{match.totalMoves ?? '—'}</td>
                    <td className="date">{date?.toLocaleDateString() || 'Recent'}</td>
                    <td style={{ textAlign: 'right' }}>
                      <Link className="replay" to={`/whot/replay/${encodeURIComponent(match.id)}`}>
                        Replay Match
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
