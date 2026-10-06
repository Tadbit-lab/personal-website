import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ANNOUNCEMENT_EVENT,
  dismissAnnouncement,
  getUndismissedAnnouncement,
  getLatestAnnouncement,
  normalizeAnnouncement,
  publishAnnouncement,
  setMaintenanceNotice,
  type Announcement,
} from './announcement'
import './announcement.css'

const SERVER_URL = (import.meta.env.VITE_GAME_SERVER_URL || 'http://localhost:3001').replace(/\/$/, '')

function nextAnnouncement(event: Event, setAnnouncement: Dispatch<SetStateAction<Announcement | null>>) {
  const detail = (event as CustomEvent<unknown>).detail
  if (detail && typeof detail === 'object' && 'clearId' in detail) {
    const clearId = (detail as { clearId?: string }).clearId
    setAnnouncement((current) => !clearId || current?.id === clearId ? null : current)
    return
  }
  const announcement = normalizeAnnouncement(detail)
  if (announcement) setAnnouncement(announcement)
}

export default function AnnouncementBanner() {
  const [announcement, setAnnouncement] = useState<Announcement | null>(() => getUndismissedAnnouncement())
  const navigate = useNavigate()

  useEffect(() => {
    const handleAnnouncement = (event: Event) => nextAnnouncement(event, setAnnouncement)
    const handleFeatureFlags = (event: Event) => {
      const flags = (event as CustomEvent<{ maintenanceMode?: boolean }>).detail
      if (typeof flags?.maintenanceMode === 'boolean') setMaintenanceNotice(flags.maintenanceMode)
    }
    const handleRoomClosed = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail
      publishAnnouncement({
        id: `room-${Date.now()}`,
        message: detail?.message || 'This room is no longer available.',
        priority: 'warning',
        sticky: false,
      })
      navigate('/whot/menu')
    }
    const handleShutdown = () => {
      publishAnnouncement({
        id: `shutdown-${Date.now()}`,
        message: 'The game server is restarting. Online play may be briefly unavailable.',
        priority: 'warning',
        sticky: false,
      })
    }

    window.addEventListener(ANNOUNCEMENT_EVENT, handleAnnouncement)
    window.addEventListener('whot:feature-flags', handleFeatureFlags)
    window.addEventListener('whot:room-closed', handleRoomClosed)
    window.addEventListener('whot:server-shutdown', handleShutdown)
    const hydrate = async () => {
      try {
        const response = await fetch(`${SERVER_URL}/api/announcement`)
        if (!response.ok) return
        const status = await response.json() as { announcement?: unknown; maintenanceMode?: boolean }
        if (typeof status.maintenanceMode === 'boolean') {
          window.dispatchEvent(new CustomEvent('whot:feature-flags', {
            detail: { maintenanceMode: status.maintenanceMode },
          }))
        }
        const incoming = normalizeAnnouncement(status.announcement)
        const current = getLatestAnnouncement()
        if (incoming && (incoming.id !== current?.id || incoming.message !== current.message
          || incoming.priority !== current.priority || incoming.sticky !== current.sticky)) {
          publishAnnouncement(incoming)
        }
        if (typeof status.maintenanceMode === 'boolean') setMaintenanceNotice(status.maintenanceMode)
      } catch {
        // Socket-delivered announcements and session storage remain available when the server is offline.
      }
    }
    void hydrate()
    const refresh = window.setInterval(() => void hydrate(), 30_000)
    return () => {
      window.clearInterval(refresh)
      window.removeEventListener(ANNOUNCEMENT_EVENT, handleAnnouncement)
      window.removeEventListener('whot:feature-flags', handleFeatureFlags)
      window.removeEventListener('whot:room-closed', handleRoomClosed)
      window.removeEventListener('whot:server-shutdown', handleShutdown)
    }
  }, [navigate])

  useEffect(() => {
    if (!announcement || announcement.sticky || announcement.priority === 'urgent') return
    const timeout = window.setTimeout(() => setAnnouncement(null), 8000)
    return () => window.clearTimeout(timeout)
  }, [announcement])

  useEffect(() => {
    if (!announcement?.expiresAt) return
    const timeout = window.setTimeout(() => setAnnouncement(null), Math.max(0, Date.parse(announcement.expiresAt) - Date.now()))
    return () => window.clearTimeout(timeout)
  }, [announcement])

  useEffect(() => {
    if (!announcement) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissAnnouncement(announcement.id)
        setAnnouncement(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [announcement])

  if (!announcement) return null
  return (
    <aside
      className={`whot-announcement whot-announcement--${announcement.priority}`}
      role={announcement.priority === 'urgent' ? 'alert' : 'status'}
      aria-live={announcement.priority === 'urgent' ? 'assertive' : 'polite'}
    >
      <span className="whot-announcement__label">
        {announcement.priority === 'urgent' ? 'URGENT NOTICE' : announcement.priority === 'warning' ? 'SYSTEM NOTICE' : 'ANNOUNCEMENT'}
      </span>
      <p>{announcement.message}</p>
      <button type="button" onClick={() => {
        dismissAnnouncement(announcement.id)
        setAnnouncement(null)
      }} aria-label="Dismiss announcement">
        Dismiss
      </button>
    </aside>
  )
}

export function AnnouncementTicker() {
  const [announcement, setAnnouncement] = useState<Announcement | null>(() => getLatestAnnouncement())

  useEffect(() => {
    const handleAnnouncement = (event: Event) => nextAnnouncement(event, setAnnouncement)
    window.addEventListener(ANNOUNCEMENT_EVENT, handleAnnouncement)
    return () => window.removeEventListener(ANNOUNCEMENT_EVENT, handleAnnouncement)
  }, [])

  useEffect(() => {
    if (!announcement?.expiresAt) return
    const timeout = window.setTimeout(() => setAnnouncement(null), Math.max(0, Date.parse(announcement.expiresAt) - Date.now()))
    return () => window.clearTimeout(timeout)
  }, [announcement])

  if (!announcement) return null
  return (
    <aside className={`whot-announcement-ticker whot-announcement-ticker--${announcement.priority}`} role="status">
      <strong>{announcement.id === 'maintenance' ? 'Maintenance' : 'System Notice'}:</strong>
      <span>{announcement.message}</span>
    </aside>
  )
}
