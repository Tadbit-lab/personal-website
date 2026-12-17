import { useEffect, useState } from 'react'
import { auth } from '../../firebase'

const SERVER_URL = (import.meta.env.VITE_GAME_SERVER_URL || 'http://localhost:3001').replace(/\/$/, '')

async function requestPlayerArea(path: string, init: RequestInit = {}) {
  const user = auth.currentUser
  if (!user) throw new Error('Sign in again to manage area sharing.')
  const token = await user.getIdToken()
  const response = await fetch(`${SERVER_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...init.headers },
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof payload.error === 'string' ? payload.error : 'Could not update area sharing.')
  return payload as { shared: boolean; expiresAt: number | null; resolutionM?: number | null }
}

export default function PlayerAreaSharing() {
  const [shared, setShared] = useState(false)
  const [expiresAt, setExpiresAt] = useState<number | null>(null)
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void requestPlayerArea('/api/player-area').then((result) => {
      if (!active) return
      setShared(result.shared)
      setExpiresAt(result.expiresAt)
    }).catch((statusError: unknown) => {
      if (active) setError(statusError instanceof Error ? statusError.message : 'Sharing status is unavailable.')
    })
    return () => { active = false }
  }, [])

  const shareLocation = () => {
    if (!agree) { setError('Read and confirm the sharing notice first.'); return }
    if (!navigator.geolocation) { setError('Location is not available in this browser.'); return }
    setBusy(true); setError(''); setMessage('')
    // One device reading per deliberate click. It is sent once and rounded by the server.
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const result = await requestPlayerArea('/api/player-area', {
          method: 'POST',
          body: JSON.stringify({ consent: true, latitude: coords.latitude, longitude: coords.longitude }),
        })
        setShared(true); setExpiresAt(result.expiresAt); setAgree(false)
        setMessage('Approximate area sharing is on. You can revoke it at any time.')
      } catch (shareError) {
        setError(shareError instanceof Error ? shareError.message : 'Could not save your area.')
      } finally { setBusy(false) }
    }, (locationError) => {
      setBusy(false)
      setError(locationError.code === locationError.PERMISSION_DENIED
        ? 'Location permission was not granted. Sharing remains off.'
        : 'Could not read a location. Sharing remains unchanged.')
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 })
  }

  const revoke = async () => {
    setBusy(true); setError(''); setMessage('')
    try {
      await requestPlayerArea('/api/player-area', { method: 'DELETE' })
      setShared(false); setExpiresAt(null); setAgree(false)
      setMessage('Sharing is off. Your saved area was deleted.')
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : 'Could not revoke sharing.')
    } finally { setBusy(false) }
  }

  return (
    <section className="player-area-sharing" aria-labelledby="player-area-title">
      <div>
        <p className="player-area-eyebrow">PRIVACY CONTROL</p>
        <h2 id="player-area-title">Approximate area sharing</h2>
        <p>Sharing is off unless you turn it on. If you agree, this browser reads your location once when you press the button. The server rounds it to an area of about 750 metres and deletes it after 30 days.</p>
        <p>An administrator can request that approximate area. Opening a map sends it to Google. Map imagery is not live, and Street View is a captured panorama.</p>
        <p className="player-area-state" role="status">Status: <strong>{shared ? 'Sharing on' : 'Sharing off'}</strong>{shared && expiresAt ? ` · expires ${new Date(expiresAt).toLocaleDateString()}` : ''}</p>
      </div>
      <div className="player-area-consent">
        <label><input type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} /> I agree to {shared ? 'update' : 'share'} one rounded area reading with administrators.</label>
        <button type="button" onClick={shareLocation} disabled={busy || !agree}>{busy ? 'Reading location…' : shared ? 'Update my area' : 'Share my area'}</button>
      </div>
      {shared && <button type="button" className="player-area-revoke" onClick={() => void revoke()} disabled={busy}>{busy ? 'Updating…' : 'Revoke and delete my area'}</button>}
      {error && <p className="player-area-error" role="alert">{error}</p>}
      {message && <p className="player-area-message" role="status">{message}</p>}
    </section>
  )
}
