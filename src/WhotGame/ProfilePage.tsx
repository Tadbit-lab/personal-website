import { getRankTierFromRating } from './PlayerIdentityBadge'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { User } from 'firebase/auth'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { useAuth, type UserProfile } from '../auth/AuthContext'
import { db } from '../firebase'
import PlayerIdentityBadge from './PlayerIdentityBadge'
import { ACHIEVEMENTS, TITLES, dicebearAvatarUrl, presetAvatarUrl, type AchievementId, type AvatarFrameId, type CardBackId, type PersonalityBadgeId, type TableThemeId, type TitleId } from './profile/cosmeticsCatalog'
import PlayerAvatar from './profile/PlayerAvatar'
import { uploadImage } from '../utils/uploadImage'
import ProfileBadgePicker from './profile/ProfileBadgePicker'
import ProfileShowcase from './profile/ProfileShowcase'
import { AvatarFramePicker, CardBackPicker, TableFeltPicker } from './profile/ProfileThemePicker'
import './profile.css'

const avatarIds = Array.from({ length: 12 }, (_, index) => `avatar_${String(index + 1).padStart(2, '0')}`)

export default function ProfilePage() {
  const { currentUser, profile, isAdmin, updateUserProfile, logout } = useAuth()
  if (!profile) {
    return <main className="whot-profile-page">

        
<section className="whot-profile-panel" role="status">Loading profile…</section></main>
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
  
  const userRating = (profile as any)?.rating || (profile as any)?.rankedRating || 1200;
  const userTier = getRankTierFromRating(userRating);

  const wins = profile.wins ?? 0

  const winsCount = profile.wins ?? 0
  const matchesCount = profile.matchesPlayed ?? winsCount
  const lossesCount = Math.max(0, matchesCount - winsCount)
  const winRateRatio = matchesCount > 0 ? winsCount / matchesCount : 0.5

  const calculatedElo = (winsCount > 0 || lossesCount > 0)
    ? Math.max(800, Math.min(1600, Math.round(1200 + (winsCount * 15) - (lossesCount * 10) + ((winRateRatio - 0.5) * 200))))
    : 1200

  const userRating = (profile as any)?.rating || (profile as any)?.rankedRating || calculatedElo
  const userTier = getRankTierFromRating(userRating)
  const primaryPlaystyle = (profile as any)?.primaryStyle || (winsCount >= 3 ? 'Aggressor' : 'Tactician')

  interface PlaystyleBadgeItem {
    id: string
    name: string
    desc: string
    unlocked: boolean
  }

  const playstyleBadges: PlaystyleBadgeItem[] = [
    { id: 'market_terror', name: 'Market Terror', desc: 'Force opponents to draw 10+ cards', unlocked: winsCount >= 1 },
    { id: 'iron_defense', name: 'Iron Defense', desc: 'Defend 3+ penalty chains', unlocked: winsCount >= 2 },
    { id: 'last_card_surgeon', name: 'Last Card Surgeon', desc: 'Checkout under single-card pressure', unlocked: winsCount >= 3 },
    { id: 'chaos_agent', name: 'Chaos Agent', desc: 'Manipulate active suits 4+ times', unlocked: winsCount >= 5 },
  ]


  // Calculate Retroactive Elo & Playstyle
  const winsCount = profile.wins ?? 0;
  const matchesCount = profile.matchesPlayed ?? winsCount;
  const lossesCount = Math.max(0, matchesCount - winsCount);
  const winRateRatio = matchesCount > 0 ? winsCount / matchesCount : 0.5;

  const calculatedElo = (winsCount > 0 || lossesCount > 0)
    ? Math.max(800, Math.min(1600, Math.round(1200 + (winsCount * 15) - (lossesCount * 10) + ((winRateRatio - 0.5) * 200))))
    : 1200;

  const userRating = (profile as any)?.rating || (profile as any)?.rankedRating || calculatedElo;
  const userTier = getRankTierFromRating(userRating);

  const primaryPlaystyle = (profile as any)?.primaryStyle || (winsCount >= 3 ? 'Aggressor' : 'Tactician');

  interface PlaystyleBadgeItem {
    id: string;
    name: string;
    desc: string;
    unlocked: boolean;
  }

  const playstyleBadges: PlaystyleBadgeItem[] = [
    { id: 'market_terror', name: 'Market Terror', desc: 'Force opponents to draw 10+ cards', unlocked: winsCount >= 1 },
    { id: 'iron_defense', name: 'Iron Defense', desc: 'Defend 3+ penalty chains', unlocked: winsCount >= 2 },
    { id: 'last_card_surgeon', name: 'Last Card Surgeon', desc: 'Checkout under single-card pressure', unlocked: winsCount >= 3 },
    { id: 'chaos_agent', name: 'Chaos Agent', desc: 'Manipulate active suits 4+ times', unlocked: winsCount >= 5 }
  ];

  const xp = profile.xp ?? 0
  const level = Math.floor(xp / 500) + 1
  const titleOptions = TITLES.map((entry) => ({ id: entry.id, label: entry.label, unlock: entry.unlock }))
  const titleIsUnlocked = (id: TitleId) => {
    if (id === 'the_seer') return (profile.winStreak ?? 0) >= 3
    if (id === 'market_boss') return (profile.matchesPlayed ?? 0) >= 10
    if (id === 'last_card') return wins >= 1
    if (id === 'sharp_player') return wins >= 10
    if (id === 'senior_man') return wins >= 25
    return false
  }
  const avatarPhoto = customAvatarURL || (avatarStyle === 'dicebear' ? dicebearAvatarUrl(name, generator) : presetAvatarUrl(avatarId))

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
      await updateUserProfile({
        displayName: cleanName,
        avatarId,
        avatarStyle,
        photoURL: customAvatarURL || (avatarStyle === 'dicebear' ? dicebearAvatarUrl(cleanName, generator) : null),
        avatarFrameId,
        cardBackId,
        tableThemeId,
        titleId,
        badgeId,
        showcaseBadgeIds: visibleShowcaseBadgeIds,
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

  const toggleShowcaseBadge = (id: AchievementId) => {
    setShowcaseBadgeIds((selected) => selected.includes(id)
      ? selected.filter((entry) => entry !== id)
      : selected.length < 3 ? [...selected, id] : selected)
  }

  return (
    <main className="whot-profile-page">
      <section className="whot-profile-panel">
        <header className="whot-profile-header">
          <Link className="whot-profile-back" to="/whot/menu">Back to menu</Link>
          <span className="whot-profile-kicker">PLAYER IDENTITY · LEVEL {level}</span>
          <PlayerIdentityBadge
            name={name}
            isAdmin={isAdmin}
            className="whot-profile-identity"
            photoURL={customAvatarURL || (avatarStyle === 'dicebear' ? avatarPhoto : null)}
            avatarId={avatarId}
            avatarType={avatarStyle}
            avatarFrameId={avatarFrameId}
            titleId={titleId}
            badgeId={badgeId}
            showcaseBadgeIds={visibleShowcaseBadgeIds}
           rating={userRating} />
          <h1>Player Profile</h1>
          <p>Personalize your look at the table and showcase your earned milestones.</p>
          <div className="profile-progression" aria-label={`${wins} wins, ${profile.matchesPlayed} matches, ${xp} experience points`}>
            <span><strong>{wins}</strong> wins</span><span><strong>{profile.matchesPlayed}</strong> matches</span><span><strong>{xp}</strong> XP</span><span style={{ color: userTier.color, border: '1px solid ' + userTier.border, background: userTier.bg, padding: '2px 8px', borderRadius: '4px', fontFamily: '"DM Mono", monospace', fontWeight: 'bold' }}><strong>{userRating}</strong> Elo ({userTier.title})</span><span style={{ color: userTier.color, border: '1px solid ' + userTier.border, background: userTier.bg, padding: '2px 8px', borderRadius: '4px', fontFamily: '"DM Mono", monospace', fontWeight: 'bold' }}><strong>{userRating}</strong> Elo ({userTier.title})</span><span style={{ color: userTier.color, border: '1px solid ' + userTier.border, background: userTier.bg, padding: '2px 8px', borderRadius: '4px', fontFamily: '"DM Mono", monospace', fontWeight: 'bold' }}><strong>{userRating}</strong> Elo ({userTier.title})</span>
          </div>

        {/* TACTICAL PLAYSTYLE MATRIX */}
        <section className="profile-playstyle-card" style={{ background: '#171d1c', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', padding: '20px', margin: '20px 0', boxShadow: '5px 5px 12px #0b0e0d, -5px -5px 12px #1f2624' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '10px' }}>
            <div>
              <span style={{ color: '#fbbf24', font: '700 10px "DM Mono", monospace', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                TACTICAL PLAYSTYLE MATRIX
              </span>
              <h2 style={{ margin: '2px 0 0', color: '#f8fafc', fontSize: '18px', fontWeight: 800 }}>
                {primaryPlaystyle} Style
              </h2>
            </div>
            <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontFamily: '"DM Mono", monospace', fontWeight: 'bold' }}>
              {userTier.title} Tier ({userRating} Elo)
            </span>
          </div>

          <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '16px', lineHeight: '1.5' }}>
            Your playstyle is evaluated dynamically from card selection, penalty block frequency, and Whot 20 suit calls in your matches.
          </div>

          <h3 style={{ margin: '0 0 10px 0', color: '#e2e8f0', fontSize: '13px', fontFamily: '"DM Mono", monospace' }}>
            PLAYSTYLE MILESTONES & BADGES
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
            {playstyleBadges.map((b: PlaystyleBadgeItem) => (
              <div key={b.id} style={{ padding: '10px', borderRadius: '8px', background: b.unlocked ? 'rgba(34, 197, 94, 0.08)' : 'rgba(0,0,0,0.3)', border: b.unlocked ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(255,255,255,0.05)', opacity: b.unlocked ? 1 : 0.6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '12px', color: b.unlocked ? '#4ade80' : '#64748b' }}>{b.name}</strong>
                  <span style={{ fontSize: '9px', fontFamily: '"DM Mono", monospace', color: b.unlocked ? '#4ade80' : '#64748b' }}>
                    {b.unlocked ? 'UNLOCKED' : 'LOCKED'}
                  </span>
                </div>
                <div style={{ fontSize: '10px', color: '#819087', marginTop: '4px' }}>{b.desc}</div>
              </div>
            ))}
          </div>
        </section>


        {/* TACTICAL PLAYSTYLE MATRIX */}
        <section className="profile-playstyle-card" style={{ background: '#171d1c', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', padding: '20px', margin: '20px 0', boxShadow: '5px 5px 12px #0b0e0d, -5px -5px 12px #1f2624' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '10px' }}>
            <div>
              <span style={{ color: '#fbbf24', font: '700 10px "DM Mono", monospace', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                TACTICAL PLAYSTYLE MATRIX
              </span>
              <h2 style={{ margin: '2px 0 0', color: '#f8fafc', fontSize: '18px', fontWeight: 800 }}>
                {primaryPlaystyle} Style
              </h2>
            </div>
            <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontFamily: '"DM Mono", monospace', fontWeight: 'bold' }}>
              {userTier.title} Tier ({userRating} Elo)
            </span>
          </div>

          <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '16px', lineHeight: '1.5' }}>
            Your playstyle is evaluated dynamically from card selection, penalty block frequency, and Whot 20 suit calls in your matches.
          </div>

          <h3 style={{ margin: '0 0 10px 0', color: '#e2e8f0', fontSize: '13px', fontFamily: '"DM Mono", monospace' }}>
            PLAYSTYLE MILESTONES & BADGES
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
            {playstyleBadges.map((b: PlaystyleBadgeItem) => (
              <div key={b.id} style={{ padding: '10px', borderRadius: '8px', background: b.unlocked ? 'rgba(34, 197, 94, 0.08)' : 'rgba(0,0,0,0.3)', border: b.unlocked ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(255,255,255,0.05)', opacity: b.unlocked ? 1 : 0.6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '12px', color: b.unlocked ? '#4ade80' : '#64748b' }}>{b.name}</strong>
                  <span style={{ fontSize: '9px', fontFamily: '"DM Mono", monospace', color: b.unlocked ? '#4ade80' : '#64748b' }}>
                    {b.unlocked ? 'UNLOCKED' : 'LOCKED'}
                  </span>
                </div>
                <div style={{ fontSize: '10px', color: '#819087', marginTop: '4px' }}>{b.desc}</div>
              </div>
            ))}
          </div>
        </section>

        </header>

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
              <button type="button" className={avatarStyle === 'preset' && !customAvatarURL ? 'is-selected' : ''} onClick={() => { setAvatarStyle('preset'); setCustomAvatarURL('') }} aria-pressed={avatarStyle === 'preset' && !customAvatarURL}>Preset gallery</button>
              <button type="button" className={avatarStyle === 'dicebear' ? 'is-selected' : ''} onClick={() => { setAvatarStyle('dicebear'); setCustomAvatarURL('') }} aria-pressed={avatarStyle === 'dicebear'}>Generated vector</button>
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
              <input ref={avatarFileInput} className="profile-avatar-file" type="file" accept="image/*" onChange={(event) => void receiveAvatarFile(event.target.files?.[0])} aria-label="Upload custom avatar" />
              <button type="button" className="profile-upload-button" onClick={() => avatarFileInput.current?.click()} disabled={uploadingAvatar}>
                {uploadingAvatar && <svg className="profile-upload-spinner" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="40 20" /></svg>}
                {uploadingAvatar ? 'Uploading' : 'Upload Custom Avatar'}
              </button>
            </div>
            {avatarStyle === 'preset' ? (
              <div className="whot-avatar-grid">
                {avatarIds.map((id) => (
                    <button key={id} type="button" className={`whot-avatar-option${avatarId === id && !customAvatarURL ? ' is-selected' : ''}`} onClick={() => { setAvatarId(id); setCustomAvatarURL('') }} aria-label={`Select preset avatar ${id.slice(-2)}`} aria-pressed={avatarId === id && !customAvatarURL}>
                    <img src={presetAvatarUrl(id)} alt="" /><small>{id.slice(-2)}</small>
                  </button>
                ))}
              </div>
            ) : (
              <div className="profile-generator">
                <label className="whot-profile-label" htmlFor="avatar-generator">Vector style</label>
                <select id="avatar-generator" className="whot-profile-input" value={generator} onChange={(event) => setGenerator(event.target.value as 'bottts' | 'identicon')}>
                  <option value="bottts">Bottts</option><option value="identicon">Identicon</option>
                </select>
                <p className="profile-section-copy">Generated from “{name}” using the free DiceBear API.</p>
                <PlayerAvatar name={name} avatarStyle="dicebear" photoURL={dicebearAvatarUrl(name, generator)} frameId={avatarFrameId} />
              </div>
            )}
            <AvatarFramePicker value={avatarFrameId} onChange={setAvatarFrameId} />
            <fieldset className="profile-cosmetic-section">
              <legend>Title</legend>
              <div className="profile-title-options">
                <button type="button" className={titleId === null ? 'is-selected' : ''} onClick={() => setTitleId(null)} aria-pressed={titleId === null}>No title</button>
                {titleOptions.map((title) => {
                  const unlocked = titleIsUnlocked(title.id)
                  return <button key={title.id} type="button" className={`${titleId === title.id ? 'is-selected' : ''}${unlocked ? '' : ' is-locked'}`} onClick={() => unlocked && setTitleId(title.id)} aria-pressed={titleId === title.id} title={unlocked ? title.label : title.unlock} disabled={!unlocked}>{title.label}{!unlocked && <small>{title.unlock}</small>}</button>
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

          {profile.achievementsUnlocked.length === 0 && <span className="profile-achievement-count">{ACHIEVEMENTS.length} achievements to earn through ranked play</span>}
          {error && <p className="whot-profile-feedback is-error" role="alert">{error}</p>}
          {message && <p className="whot-profile-feedback" role="status">{message}</p>}
          <button type="submit" className="whot-profile-save" disabled={saving || !profile}>{saving ? 'Saving…' : 'Save Changes'}</button>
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
