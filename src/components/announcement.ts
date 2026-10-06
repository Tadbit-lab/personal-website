export type AnnouncementPriority = 'info' | 'warning' | 'urgent'

export interface Announcement {
  id: string
  message: string
  priority: AnnouncementPriority
  sticky: boolean
  createdAt: string
  expiresAt: string | null
}

export const ANNOUNCEMENT_STORAGE_KEY = 'whot:lastAnnouncement'
export const ANNOUNCEMENT_EVENT = 'whot_announcement'
const DISMISSED_ANNOUNCEMENT_KEY = 'whot:dismissedAnnouncement'
const MAINTENANCE_MESSAGE = 'Scheduled maintenance in progress. Online matches are temporarily unavailable.'

function isActive(announcement: Announcement): boolean {
  return !announcement.expiresAt || new Date(announcement.expiresAt).getTime() > Date.now()
}

export function normalizeAnnouncement(value: unknown): Announcement | null {
  if (!value || typeof value !== 'object') return null
  const candidate = value as Partial<Announcement>
  if (typeof candidate.message !== 'string' || !candidate.message.trim()) return null
  const priority: AnnouncementPriority = candidate.priority === 'warning' || candidate.priority === 'urgent'
    ? candidate.priority
    : 'info'
  const expiresAt = typeof candidate.expiresAt === 'string' ? candidate.expiresAt : null
  const normalized: Announcement = {
    id: typeof candidate.id === 'string' ? candidate.id : `announcement-${Date.now()}`,
    message: candidate.message.trim().slice(0, 500),
    priority,
    sticky: Boolean(candidate.sticky),
    createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : new Date().toISOString(),
    expiresAt,
  }
  return isActive(normalized) ? normalized : null
}

export function getLatestAnnouncement(): Announcement | null {
  try {
    const stored = sessionStorage.getItem(ANNOUNCEMENT_STORAGE_KEY)
    if (!stored) return null
    const announcement = normalizeAnnouncement(JSON.parse(stored))
    if (!announcement) sessionStorage.removeItem(ANNOUNCEMENT_STORAGE_KEY)
    return announcement
  } catch (error) {
    console.warn('Could not read the saved Whot announcement:', error)
    return null
  }
}

export function getUndismissedAnnouncement(): Announcement | null {
  const announcement = getLatestAnnouncement()
  if (!announcement) return null
  try {
    return sessionStorage.getItem(DISMISSED_ANNOUNCEMENT_KEY) === announcement.id ? null : announcement
  } catch (error) {
    console.warn('Could not read the dismissed Whot announcement state:', error)
    return announcement
  }
}

export function publishAnnouncement(value: unknown): Announcement | null {
  const announcement = normalizeAnnouncement(value)
  if (!announcement) return null
  try {
    const existing = getLatestAnnouncement()
    if (existing?.id !== announcement.id) sessionStorage.removeItem(DISMISSED_ANNOUNCEMENT_KEY)
    sessionStorage.setItem(ANNOUNCEMENT_STORAGE_KEY, JSON.stringify(announcement))
  } catch (error) {
    console.warn('Could not save the Whot announcement for this session:', error)
  }
  window.dispatchEvent(new CustomEvent(ANNOUNCEMENT_EVENT, { detail: announcement }))
  return announcement
}

export function clearAnnouncement(id?: string): void {
  const current = getLatestAnnouncement()
  if (!id || current?.id === id) {
    try {
      sessionStorage.removeItem(ANNOUNCEMENT_STORAGE_KEY)
      if (!id || sessionStorage.getItem(DISMISSED_ANNOUNCEMENT_KEY) === id) {
        sessionStorage.removeItem(DISMISSED_ANNOUNCEMENT_KEY)
      }
    } catch (error) {
      console.warn('Could not clear the saved Whot announcement:', error)
    }
  }
  window.dispatchEvent(new CustomEvent(ANNOUNCEMENT_EVENT, { detail: { clearId: id } }))
}

export function dismissAnnouncement(id: string): void {
  try {
    sessionStorage.setItem(DISMISSED_ANNOUNCEMENT_KEY, id)
  } catch (error) {
    console.warn('Could not save the dismissed Whot announcement state:', error)
  }
}

export function setMaintenanceNotice(enabled: boolean): void {
  if (enabled) {
    if (getLatestAnnouncement()?.id === 'maintenance') return
    publishAnnouncement({
      id: 'maintenance',
      message: MAINTENANCE_MESSAGE,
      priority: 'urgent',
      sticky: true,
      createdAt: new Date().toISOString(),
      expiresAt: null,
    })
  } else {
    clearAnnouncement('maintenance')
  }
}
