import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ANNOUNCEMENT_EVENT,
  dismissAnnouncement,
  getUndismissedAnnouncements,
  getAnnouncements,
  normalizeAnnouncement,
  publishAnnouncement,
  publishAnnouncements,
  setMaintenanceNotice,
  type Announcement,
} from './announcement'
import './announcement.css'

const SERVER_URL = (import.meta.env.VITE_GAME_SERVER_URL || 'http://localhost:3001').replace(/\/$/, '')

function nextAnnouncement(event: Event, setAnnouncements: Dispatch<SetStateAction<Announcement[]>>) {
  const detail = (event as CustomEvent<unknown>).detail
  if (detail && typeof detail === 'object' && 'dismissId' in detail) {
    const dismissId = (detail as { dismissId?: string }).dismissId
    setAnnouncements((current) => current.filter((item) => item.id !== dismissId))
    return
  }
  if (detail && typeof detail === 'object' && 'clearId' in detail) {
    const clearId = (detail as { clearId?: string }).clearId
    setAnnouncements((current) => !clearId ? [] : current.filter((item) => item.id !== clearId))
    return
  }
  if (detail && typeof detail === 'object' && 'clearAll' in detail) {
    setAnnouncements([])
    return
  }
  if (Array.isArray(detail)) {
    setAnnouncements(getUndismissedAnnouncements())
    return
  }
  if (detail && typeof detail === 'object' && 'announcements' in detail) {
    setAnnouncements(getUndismissedAnnouncements())
    return
  }
  const announcement = normalizeAnnouncement(detail)
  if (announcement) setAnnouncements((current) => [...current.filter((item) => item.id !== announcement.id), announcement].slice(-20))
}

export default function AnnouncementBanner() {
  const [announcements, setAnnouncements] = useState<Announcement[]>(() => getUndismissedAnnouncements())
  const navigate = useNavigate()

  useEffect(() => {
    const handleAnnouncement = (event: Event) => nextAnnouncement(event, setAnnouncements)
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
        const status = await response.json() as { announcement?: unknown; announcements?: unknown; maintenanceMode?: boolean }
        if (typeof status.maintenanceMode === 'boolean') {
          window.dispatchEvent(new CustomEvent('whot:feature-flags', {
            detail: { maintenanceMode: status.maintenanceMode },
          }))
        }
        const incoming = Array.isArray(status.announcements)
          ? status.announcements
          : status.announcement ? [status.announcement] : []
        publishAnnouncements(incoming)
        setAnnouncements(getUndismissedAnnouncements())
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
    if (!announcements.length) return
    const timeoutIds = announcements.map((announcement) => {
      if (announcement.expiresAt) {
        return window.setTimeout(() => setAnnouncements((current) => current.filter((item) => item.id !== announcement.id)), Math.max(0, Date.parse(announcement.expiresAt) - Date.now()))
      }
      if (!announcement.sticky && announcement.priority !== 'urgent') {
        return window.setTimeout(() => setAnnouncements((current) => current.filter((item) => item.id !== announcement.id)), 8000)
      }
      return 0
    }).filter(Boolean)
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && announcements[0]) {
        dismissAnnouncement(announcements[0].id)
        setAnnouncements((current) => current.slice(1))
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      timeoutIds.forEach(window.clearTimeout)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [announcements])

  if (!announcements.length) return null
  return <div className="whot-announcement-stack">
    {announcements.map((announcement) => <aside
      key={announcement.id}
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
        setAnnouncements((current) => current.filter((item) => item.id !== announcement.id))
      }} aria-label={`Dismiss announcement: ${announcement.message}`}>
        Dismiss
      </button>
    </aside>)}
  </div>
}

export function AnnouncementTicker() {
  const [announcements, setAnnouncements] = useState<Announcement[]>(() => getAnnouncements())

  useEffect(() => {
    const handleAnnouncement = (event: Event) => nextAnnouncement(event, setAnnouncements)
    window.addEventListener(ANNOUNCEMENT_EVENT, handleAnnouncement)
    return () => window.removeEventListener(ANNOUNCEMENT_EVENT, handleAnnouncement)
  }, [])

  if (!announcements.length) return null
  return <div className="whot-announcement-ticker-stack">
    {announcements.map((announcement) => <aside key={announcement.id} className={`whot-announcement-ticker whot-announcement-ticker--${announcement.priority}`} role="status">
      <strong>{announcement.id === 'maintenance' ? 'Maintenance' : 'System Notice'}:</strong>
      <span>{announcement.message}</span>
    </aside>)}
  </div>
}
