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
export const ANNOUNCEMENTS_STORAGE_KEY = 'whot:announcements'
const DISMISSED_ANNOUNCEMENT_KEY = 'whot:dismissedAnnouncement'
const DISMISSED_ANNOUNCEMENTS_KEY = 'whot:dismissedAnnouncements'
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
    const list = sessionStorage.getItem(ANNOUNCEMENTS_STORAGE_KEY)
    if (list) {
      const announcements = (JSON.parse(list) as unknown[]).map(normalizeAnnouncement).filter((item): item is Announcement => Boolean(item))
      if (announcements.length) return announcements[announcements.length - 1]
    }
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

export function getAnnouncements(): Announcement[] {
  try {
    const stored = sessionStorage.getItem(ANNOUNCEMENTS_STORAGE_KEY)
    if (stored) return (JSON.parse(stored) as unknown[])
      .map(normalizeAnnouncement)
      .filter((announcement): announcement is Announcement => Boolean(announcement))
    const legacy = getLatestAnnouncement()
    return legacy ? [legacy] : []
  } catch (error) {
    console.warn('Could not read saved Whot announcements:', error)
    return []
  }
}

function dismissedIds(): string[] {
  try {
    const value = sessionStorage.getItem(DISMISSED_ANNOUNCEMENTS_KEY)
    if (value) return JSON.parse(value) as string[]
    const legacy = sessionStorage.getItem(DISMISSED_ANNOUNCEMENT_KEY)
    return legacy ? [legacy] : []
  } catch (error) {
    console.warn('Could not read dismissed Whot announcements:', error)
    return []
  }
}

export function getUndismissedAnnouncements(): Announcement[] {
  const dismissed = new Set(dismissedIds())
  return getAnnouncements().filter((announcement) => !dismissed.has(announcement.id))
}

export function getUndismissedAnnouncement(): Announcement | null {
  return getUndismissedAnnouncements().at(-1) || null
}

export function publishAnnouncements(values: unknown): Announcement[] {
  if (!Array.isArray(values)) return []
  const announcements = values
    .map(normalizeAnnouncement)
    .filter((announcement): announcement is Announcement => Boolean(announcement))
    .slice(-20)
  try {
    const previousIds = new Set(getAnnouncements().map((announcement) => announcement.id))
    let dismissed = dismissedIds()
    dismissed = dismissed.filter((id) => previousIds.has(id))
    for (const announcement of announcements) {
      if (!previousIds.has(announcement.id)) dismissed = dismissed.filter((id) => id !== announcement.id)
    }
    sessionStorage.setItem(ANNOUNCEMENTS_STORAGE_KEY, JSON.stringify(announcements))
    if (announcements.length) sessionStorage.setItem(ANNOUNCEMENT_STORAGE_KEY, JSON.stringify(announcements[announcements.length - 1]))
    else sessionStorage.removeItem(ANNOUNCEMENT_STORAGE_KEY)
    sessionStorage.setItem(DISMISSED_ANNOUNCEMENTS_KEY, JSON.stringify(dismissed))
  } catch (error) {
    console.warn('Could not save Whot announcements for this session:', error)
  }
  window.dispatchEvent(new CustomEvent(ANNOUNCEMENT_EVENT, { detail: { announcements } }))
  return announcements
}

export function publishAnnouncement(value: unknown): Announcement | null {
  const announcement = normalizeAnnouncement(value)
  if (!announcement) return null
  try {
    const list = getAnnouncements().filter((existing) => existing.id !== announcement.id)
    list.push(announcement)
    publishAnnouncements(list)
  } catch (error) {
    console.warn('Could not save the Whot announcement for this session:', error)
  }
  return announcement
}

export function clearAnnouncement(id?: string): void {
  try {
    const announcements = id ? getAnnouncements().filter((item) => item.id !== id) : []
    const dismissed = id ? dismissedIds().filter((dismissedId) => dismissedId !== id) : []
    sessionStorage.setItem(ANNOUNCEMENTS_STORAGE_KEY, JSON.stringify(announcements))
    sessionStorage.setItem(DISMISSED_ANNOUNCEMENTS_KEY, JSON.stringify(dismissed))
    if (announcements.length) sessionStorage.setItem(ANNOUNCEMENT_STORAGE_KEY, JSON.stringify(announcements[announcements.length - 1]))
    else sessionStorage.removeItem(ANNOUNCEMENT_STORAGE_KEY)
    if (!id) sessionStorage.removeItem(DISMISSED_ANNOUNCEMENT_KEY)
  } catch (error) {
    console.warn('Could not clear saved Whot announcements:', error)
  }
  window.dispatchEvent(new CustomEvent(ANNOUNCEMENT_EVENT, { detail: id ? { clearId: id } : { clearAll: true } }))
}

export function dismissAnnouncement(id: string): void {
  try {
    const dismissed = new Set(dismissedIds())
    dismissed.add(id)
    sessionStorage.setItem(DISMISSED_ANNOUNCEMENTS_KEY, JSON.stringify([...dismissed]))
    sessionStorage.setItem(DISMISSED_ANNOUNCEMENT_KEY, id)
  } catch (error) {
    console.warn('Could not save the dismissed Whot announcement state:', error)
  }
  window.dispatchEvent(new CustomEvent(ANNOUNCEMENT_EVENT, { detail: { dismissId: id } }))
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
