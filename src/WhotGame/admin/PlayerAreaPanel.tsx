import { useEffect, useRef, useState } from 'react'
import { auth } from '../../firebase'
import { gameSocket } from '../multiplayer/GameSocket'
import type { AdminPlayer } from './adminApi'
import './player-area-admin.css'

type AreaCenter = { latitude: number; longitude: number }
type ViewKind = 'aerial' | 'satellite' | 'street'
type AreaPayload = { center: AreaCenter; resolutionM: number; expiresAt: number }

const SERVER_URL = (import.meta.env.VITE_GAME_SERVER_URL || 'http://localhost:3001').replace(/\/$/, '')
const embedKey = String(import.meta.env.VITE_GOOGLE_MAPS_EMBED_API_KEY || '').trim()
const maps3dKey = String(import.meta.env.VITE_GOOGLE_MAPS_3D_API_KEY || '').trim()
const placeholderKeys = new Set(['your_maps_embed_key_here', 'your_maps_javascript_key_here'])
let maps3dScript: Promise<void> | null = null

function configured(key: string) { return Boolean(key && !placeholderKeys.has(key)) }

async function areaRequest<T>(path: string): Promise<T> {
  const user = auth.currentUser
  if (!user) throw new Error('Sign in with an administrator account.')
  const token = await user.getIdToken()
  const response = await fetch(`${SERVER_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof payload.error === 'string' ? payload.error : `Request failed (${response.status}).`)
  return payload as T
}

function loadMaps3d(key: string): Promise<void> {
  if (window.google?.maps?.importLibrary) return window.google.maps.importLibrary('maps3d').then(() => undefined)
  if (maps3dScript) return maps3dScript
  maps3dScript = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=beta&libraries=maps3d`
    script.async = true
    script.defer = true
    script.onload = () => {
      const importer = window.google?.maps?.importLibrary
      if (!importer) { maps3dScript = null; reject(new Error('Google Maps 3D did not start.')); return }
      importer('maps3d').then(() => resolve()).catch((error: unknown) => { maps3dScript = null; reject(error) })
    }
    script.onerror = () => { maps3dScript = null; reject(new Error('Google Maps 3D could not load.')) }
    document.head.append(script)
  })
  return maps3dScript
}

function embedUrl(view: Exclude<ViewKind, 'aerial'>, center: AreaCenter): string {
  const point = `${center.latitude},${center.longitude}`
  const base = 'https://www.google.com/maps/embed/v1'
  return view === 'satellite'
    ? `${base}/view?key=${encodeURIComponent(embedKey)}&center=${encodeURIComponent(point)}&zoom=16&maptype=satellite`
    : `${base}/streetview?key=${encodeURIComponent(embedKey)}&location=${encodeURIComponent(point)}&heading=0&pitch=0`
}

export default function PlayerAreaPanel({ players }: { players: AdminPlayer[] }) {
  const [open, setOpen] = useState(false)
  const [uid, setUid] = useState('')
  const [statusChecked, setStatusChecked] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [view, setView] = useState<ViewKind>('aerial')
  const [area, setArea] = useState<AreaPayload | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const mapHost = useRef<HTMLDivElement>(null)
  const requestSeq = useRef(0)

  const clear = () => {
    requestSeq.current += 1
    setArea(null); setStatusChecked(false); setSharing(false); setError(''); setNotice('')
    setBusy(false)
    if (mapHost.current) mapHost.current.replaceChildren()
  }

  useEffect(() => {
    const stop = gameSocket.onPlayerAreaRevoked(({ uid: revokedUid }) => {
      if (revokedUid && revokedUid === uid) {
        clear()
        setNotice('The player revoked sharing. The map was cleared.')
      }
    })
    if (open) void gameSocket.subscribePlayerAreaRevocations().catch(() => {})
    return stop
  }, [open, uid])

  useEffect(() => () => { if (mapHost.current) mapHost.current.replaceChildren() }, [])

  const selectPlayer = (nextUid: string) => { clear(); setUid(nextUid) }
  const togglePanel = () => {
    if (open) clear()
    setOpen(!open)
  }

  const checkStatus = async () => {
    if (!uid) { setError('Choose a player first.'); return }
    const requestId = ++requestSeq.current
    const selectedUid = uid
    setBusy(true); setError(''); setNotice(''); setArea(null)
    try {
      const result = await areaRequest<{ shared: boolean; expiresAt: number | null }>(`/api/admin/player-areas/${encodeURIComponent(selectedUid)}/status`)
      if (requestId !== requestSeq.current) return
      setSharing(result.shared); setStatusChecked(true)
      setNotice(result.shared ? `Sharing is on${result.expiresAt ? ` until ${new Date(result.expiresAt).toLocaleDateString()}` : ''}. Choose a view, then request it.` : 'This player is not sharing an active area.')
    } catch (statusError) { if (requestId === requestSeq.current) setError(statusError instanceof Error ? statusError.message : 'Could not check sharing status.') }
    finally { if (requestId === requestSeq.current) setBusy(false) }
  }

  const requestView = async () => {
    if (!uid || !statusChecked || !sharing) { setError('Check this player’s sharing status first.'); return }
    if (view === 'aerial' && !configured(maps3dKey)) { setError('3D Aerial is not configured. Add VITE_GOOGLE_MAPS_3D_API_KEY to .env.local.'); return }
    if (view !== 'aerial' && !configured(embedKey)) { setError('Google Maps Embed is not configured. Add VITE_GOOGLE_MAPS_EMBED_API_KEY to .env.local.'); return }
    const requestId = ++requestSeq.current
    const selectedUid = uid
    setBusy(true); setError(''); setNotice(''); setArea(null)
    if (mapHost.current) mapHost.current.replaceChildren()
    try {
      const result = await areaRequest<AreaPayload>(`/api/admin/player-areas/${encodeURIComponent(selectedUid)}/area`)
      if (requestId !== requestSeq.current) return
      if (view === 'aerial') {
        await loadMaps3d(maps3dKey)
        if (requestId !== requestSeq.current) return
        const element = document.createElement('gmp-map-3d')
        element.setAttribute('mode', 'HYBRID')
        element.setAttribute('center', `${result.center.latitude},${result.center.longitude},200`)
        element.setAttribute('range', '900')
        element.setAttribute('tilt', '60')
        element.setAttribute('heading', '0')
        element.style.width = '100%'
        element.style.height = '100%'
        element.addEventListener('gmp-error', () => {
          if (mapHost.current) mapHost.current.replaceChildren()
          setError('3D imagery is unavailable here or on this device. Choose Satellite for the fallback view.')
          setArea(null)
        }, { once: true })
        mapHost.current?.replaceChildren(element)
      } else setArea(result)
    } catch (viewError) {
      if (requestId === requestSeq.current) setError(viewError instanceof Error ? viewError.message : 'The selected map could not be loaded.')
    } finally { if (requestId === requestSeq.current) setBusy(false) }
  }

  return (
    <section className="admin-rooms-section player-area-admin" aria-label="Player Area map">
      <div className="admin-section-heading">
        <h2 className="admin-section-title">Player Area</h2>
        <button type="button" className="admin-control-button" onClick={togglePanel}>{open ? 'Close panel' : 'Open panel'}</button>
      </div>
      {!open ? <p className="admin-muted">Map access is private and requires the player’s active consent.</p> : <>
        <p className="admin-muted">Approximate area only; it is not a boundary or proof of exact presence. Opening a map sends this rounded area to Google. Street View is a captured panorama, not a live camera.</p>
        <div className="player-area-admin-controls">
          <label htmlFor="player-area-select">Player</label>
          <select id="player-area-select" value={uid} onChange={(event) => selectPlayer(event.target.value)}>
            <option value="">Select a player</option>
            {players.map((player) => <option key={player.uid} value={player.uid}>{player.displayName} · {player.uid}</option>)}
          </select>
          <button className="admin-control-button" type="button" onClick={() => void checkStatus()} disabled={!uid || busy}>Check sharing status</button>
        </div>
        {statusChecked && sharing && <>
          <div className="player-area-views" role="group" aria-label="Map view">
            {(['aerial', 'satellite', 'street'] as const).map((kind) => (
              <button type="button" key={kind} className="admin-control-button" aria-pressed={view === kind} onClick={() => { requestSeq.current += 1; setBusy(false); setView(kind); setArea(null); if (mapHost.current) mapHost.current.replaceChildren() }}>
                {kind === 'aerial' ? '3D Aerial' : kind === 'satellite' ? 'Satellite' : 'Street View'}
              </button>
            ))}
            <button className="admin-control-button" type="button" onClick={() => void requestView()} disabled={busy}>{busy ? 'Loading…' : `View ${view === 'aerial' ? '3D Aerial' : view === 'satellite' ? 'Satellite' : 'Street View'}`}</button>
          </div>
          <div className="player-area-map" aria-label={`${view} map`}>{view === 'aerial' ? <div ref={mapHost} className="player-area-3d-host" /> : area && configured(embedKey) ? <iframe title={view === 'satellite' ? 'Approximate satellite area' : 'Captured Street View panorama'} src={embedUrl(view, area.center)} referrerPolicy="strict-origin-when-cross-origin" loading="lazy" allowFullScreen /> : null}</div>
          <p className="admin-muted">Area resolution: about 750 metres. 3D building detail varies by coverage and device; choose Satellite if 3D is unavailable.</p>
        </>}
        {error && <p className="player-area-admin-error" role="alert">{error}</p>}
        {notice && <p className="player-area-admin-notice" role="status">{notice}</p>}
      </>}
    </section>
  )
}

declare global {
  interface Window {
    google?: { maps?: { importLibrary: (name: string) => Promise<unknown> } }
  }
}
