import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import PlayerIdentityBadge from './PlayerIdentityBadge'
import './profile.css'

const avatarIds = Array.from({ length: 12 }, (_, index) => `avatar_${String(index + 1).padStart(2, '0')}`)

function avatarColor(avatarId: string): string {
  const index = Number(avatarId.slice(-2)) - 1
  const hue = (index * 31 + 152) % 360
  return `linear-gradient(145deg, hsl(${hue} 43% 42%), hsl(${hue} 48% 23%))`
}

export default function ProfilePage() {
  const { currentUser, profile, isAdmin, updateUserProfile, logout } = useAuth()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [avatarId, setAvatarId] = useState('avatar_01')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!profile) return
    setDisplayName(profile.displayName)
    setAvatarId(profile.avatarId)
  }, [profile])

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

          {error && <p className="whot-profile-feedback is-error" role="alert">{error}</p>}
          {message && <p className="whot-profile-feedback" role="status">{message}</p>}

          <button type="submit" className="whot-profile-save" disabled={saving || !profile}>
            {saving ? 'Saving…' : 'Save Profile'}
          </button>
        </form>

        <button type="button" className="whot-profile-signout" onClick={() => void handleLogout()}>Sign out</button>
      </section>
    </main>
  )
}
