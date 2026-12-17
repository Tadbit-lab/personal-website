/** Shared playback for the five local calm UI sound files. */

const STORAGE_KEY_VOLUME = 'whot_sfx_volume'
const STORAGE_KEY_MUTED = 'whot-muted'
const SOUND_BASE = `${import.meta.env.BASE_URL}sounds/calm-ui-sfx/sounds/`

const SOUND_FILES = {
  uiTap: 'ui-tap.wav',
  cardDraw: 'card-draw.wav',
  cardPlay: 'card-play.wav',
  pageWhoosh: 'page-whoosh.wav',
  success: 'success-chime.wav',
} as const

type SoundCue = keyof typeof SOUND_FILES

const audioCache: Partial<Record<SoundCue, HTMLAudioElement>> = {}
let masterVolumeState = readInitialVolume()
let lastSuccessAt = 0

function readInitialVolume(): number {
  if (typeof window === 'undefined') return 0.55
  try {
    const saved = localStorage.getItem(STORAGE_KEY_VOLUME)
    if (saved !== null) {
      const value = Number.parseFloat(saved)
      if (Number.isFinite(value) && value >= 0 && value <= 1) return value
    }
  } catch {
    // Use the gentle default when storage is unavailable.
  }
  return 0.55
}

function audioFor(cue: SoundCue): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null
  let audio = audioCache[cue]
  if (!audio) {
    audio = new Audio(`${SOUND_BASE}${SOUND_FILES[cue]}`)
    audio.preload = 'auto'
    audioCache[cue] = audio
  }
  return audio
}

function play(cue: SoundCue): void {
  if (isMuted()) return
  const audio = audioFor(cue)
  if (!audio) return
  audio.volume = masterVolumeState
  audio.currentTime = 0
  void audio.play().catch(() => undefined)
}

export function isMuted(): boolean {
  if (typeof window === 'undefined') return true
  try {
    const saved = localStorage.getItem(STORAGE_KEY_MUTED)
    return saved === null || saved === 'true'
  } catch {
    return true
  }
}

export function setMuted(muted: boolean): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY_MUTED, muted ? 'true' : 'false')
  } catch {
    // The in-memory setting still applies for this page session.
  }
  if (!muted) updateVolumeForActiveSounds()
  window.dispatchEvent(new Event('whot-sound-change'))
}

function updateVolumeForActiveSounds(): void {
  for (const audio of Object.values(audioCache)) {
    if (audio) audio.volume = isMuted() ? 0 : masterVolumeState
  }
}

export function toggleMute(): boolean {
  const nextMuted = !isMuted()
  // Play the toggle's own tap whether it turns audio on or off.
  if (nextMuted) play('uiTap')
  setMuted(nextMuted)
  if (!nextMuted) play('uiTap')
  return nextMuted
}

export function getMasterVolume(): number {
  return masterVolumeState
}

export function setMasterVolume(value: number): void {
  masterVolumeState = Math.max(0, Math.min(1, value))
  try {
    localStorage.setItem(STORAGE_KEY_VOLUME, String(masterVolumeState))
  } catch {
    // Keep the in-memory volume for this page session.
  }
  updateVolumeForActiveSounds()
}

// Card actions use one matching local WAV cue, including wild/Whot cards.
export function playCardSlap(): void { play('cardPlay') }
export const playCardDrop = playCardSlap
export function playCardDraw(): void { play('cardDraw') }
export const playDrawCard = playCardDraw
export function playWhot(): void { play('cardPlay') }

// Only real wins/successes get the success sound. Suppress duplicate win
// signals that can arrive from both optimistic play and the result screen.
export function playWin(): void {
  if (isMuted()) return
  const now = Date.now()
  if (now - lastSuccessAt < 1200) return
  lastSuccessAt = now
  play('success')
}

export function playMatchResult(won: boolean): void {
  if (won) playWin()
}

export function playMatchFound(): void { playWin() }
export function playConfirm(): void { play('uiTap') }
export function playSoftClick(): void { play('uiTap') }
export function playSoftWhoosh(): void { play('pageWhoosh') }

// Other game alerts have no matching cue among the five provided files.
export function playTurnChime(): void {}
export function startHeartbeat(): void {}
export function stopHeartbeat(): void {}
export function playPenaltyHit(): void {}
export const playPenalty = playPenaltyHit
export function playChallenge(): void {}
export function setVoiceDucking(isSpeaking: boolean): void { void isSpeaking }

export const soundEngine = {
  playCardSlap,
  playCardDrop,
  playCardDraw,
  playDrawCard,
  playTurnChime,
  startHeartbeat,
  stopHeartbeat,
  playPenaltyHit,
  playPenalty,
  playWin,
  playWhot,
  playConfirm,
  playSoftClick,
  playSoftWhoosh,
  playMatchFound,
  playMatchResult,
  playChallenge,
  setMasterVolume,
  getMasterVolume,
  setVoiceDucking,
  toggleMute,
  isMuted,
  setMuted,
}

export default soundEngine
