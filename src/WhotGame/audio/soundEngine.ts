/**
 * Tactical Web Audio API Sound Engine for Whot Card Game
 * Zero external audio files or dependencies. Procedurally synthesized.
 */

let audioCtx: AudioContext | null = null
let masterGainNode: GainNode | null = null
let outputGainNode: GainNode | null = null

let heartbeatIntervalId: number | null = null
let isDuckingActive = false
let audioUnlocked = false

const STORAGE_KEY_VOLUME = 'whot_sfx_volume'
const STORAGE_KEY_MUTED = 'whot-muted'

function getInitialVolume(): number {
  if (typeof window === 'undefined') return 1.0
  try {
    const saved = localStorage.getItem(STORAGE_KEY_VOLUME)
    if (saved !== null) {
      const parsed = parseFloat(saved)
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 1) {
        return parsed
      }
    }
  } catch {
    // fallback
  }
  return 0.12
}

let masterVolumeState = getInitialVolume()

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioUnlocked) return null

  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext

    if (AudioContextClass) {
      audioCtx = new AudioContextClass()
      masterGainNode = audioCtx.createGain()
      masterGainNode.gain.setValueAtTime(1.0, audioCtx.currentTime)

      outputGainNode = audioCtx.createGain()
      const effectiveGain = isMuted() ? 0 : masterVolumeState
      outputGainNode.gain.setValueAtTime(effectiveGain, audioCtx.currentTime)

      masterGainNode.connect(outputGainNode)
      outputGainNode.connect(audioCtx.destination)
    }
  }

  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume()
  }

  return audioCtx
}

// Ensure AudioContext unlocks on first interaction
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    audioUnlocked = true
    getAudioContext()
  }
  window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true })
  window.addEventListener('keydown', unlockAudio, { once: true, passive: true })
}

/* =========================================================
   Volume Control & Mute Settings
   ========================================================= */

export function isMuted(): boolean {
  if (typeof window === 'undefined') return false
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
    // ignore
  }
  updateOutputGain()
  window.dispatchEvent(new Event('whot-sound-change'))
}

export function toggleMute(): boolean {
  const next = !isMuted()
  setMuted(next)
  return next
}

export function getMasterVolume(): number {
  return masterVolumeState
}

export function setMasterVolume(val: number): void {
  const clamped = Math.max(0, Math.min(1, val))
  masterVolumeState = clamped
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY_VOLUME, String(clamped))
    } catch {
      // ignore
    }
  }
  updateOutputGain()
}

function updateOutputGain(): void {
  if (!outputGainNode || !audioCtx) return
  const now = audioCtx.currentTime
  const targetGain = isMuted() ? 0 : masterVolumeState
  outputGainNode.gain.cancelScheduledValues(now)
  outputGainNode.gain.setValueAtTime(outputGainNode.gain.value, now)
  outputGainNode.gain.linearRampToValueAtTime(targetGain, now + 0.05)
}

/* =========================================================
   Dynamic Voice Ducking
   ========================================================= */

export function setVoiceDucking(isSpeaking: boolean): void {
  if (isDuckingActive === isSpeaking) return
  isDuckingActive = isSpeaking

  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return

  const now = ctx.currentTime
  masterGainNode.gain.cancelScheduledValues(now)
  masterGainNode.gain.setValueAtTime(masterGainNode.gain.value, now)

  if (isSpeaking) {
    // Smoothly transition masterGain from current to 0.2 over 150ms
    masterGainNode.gain.linearRampToValueAtTime(0.2, now + 0.15)
  } else {
    // Smoothly return masterGain to 1.0 over 300ms
    masterGainNode.gain.linearRampToValueAtTime(1.0, now + 0.3)
  }
}

/* =========================================================
   Procedural Sound Cues
   ========================================================= */

/**
 * 1. playCardSlap (Card Played)
 * - Low-frequency thud: Sine wave 120Hz -> 30Hz over 0.08s with exponential decay.
 * - Mixed with a 0.02s filtered noise snap for card impact feel.
 */
export function playCardSlap(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return

  const now = ctx.currentTime

  // Low-frequency sine thud
  const osc = ctx.createOscillator()
  const thudGain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(120, now)
  osc.frequency.exponentialRampToValueAtTime(30, now + 0.08)

  thudGain.gain.setValueAtTime(0.7, now)
  thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08)

  osc.connect(thudGain)
  thudGain.connect(masterGainNode)

  osc.start(now)
  osc.stop(now + 0.08)

  // 0.02s filtered noise snap
  const noiseDuration = 0.02
  const sampleCount = Math.floor(ctx.sampleRate * noiseDuration)
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
  const channelData = buffer.getChannelData(0)
  for (let i = 0; i < sampleCount; i++) {
    channelData[i] = Math.random() * 2 - 1
  }

  const noise = ctx.createBufferSource()
  noise.buffer = buffer

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(2200, now)
  filter.Q.setValueAtTime(1.5, now)

  const noiseGain = ctx.createGain()
  noiseGain.gain.setValueAtTime(0.3, now)
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + noiseDuration)

  noise.connect(filter)
  filter.connect(noiseGain)
  noiseGain.connect(masterGainNode)

  noise.start(now)
  noise.stop(now + noiseDuration)
}

/**
 * 2. playCardDraw (Market Draw)
 * - Filtered noise sweep / soft friction slide over 0.12s.
 */
export function playCardDraw(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return

  const now = ctx.currentTime
  const duration = 0.12
  const sampleCount = Math.floor(ctx.sampleRate * duration)
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
  const channelData = buffer.getChannelData(0)
  for (let i = 0; i < sampleCount; i++) {
    channelData[i] = Math.random() * 2 - 1
  }

  const noise = ctx.createBufferSource()
  noise.buffer = buffer

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.setValueAtTime(2.2, now)
  filter.frequency.setValueAtTime(700, now)
  filter.frequency.exponentialRampToValueAtTime(2100, now + duration)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.01, now)
  gain.gain.linearRampToValueAtTime(0.35, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)

  noise.connect(filter)
  filter.connect(gain)
  gain.connect(masterGainNode)

  noise.start(now)
  noise.stop(now + duration)
}

/**
 * 3. playTurnChime (Your Turn Alert)
 * - Soft, warm dual-frequency sine chime (E5 659Hz -> A5 880Hz, 0.15s, soft attack/decay).
 */
export function playTurnChime(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return

  const now = ctx.currentTime

  // Note 1: E5 (659Hz)
  const osc1 = ctx.createOscillator()
  const gain1 = ctx.createGain()
  osc1.type = 'sine'
  osc1.frequency.setValueAtTime(659.25, now)

  gain1.gain.setValueAtTime(0.001, now)
  gain1.gain.linearRampToValueAtTime(0.28, now + 0.015)
  gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.13)

  osc1.connect(gain1)
  gain1.connect(masterGainNode)
  osc1.start(now)
  osc1.stop(now + 0.13)

  // Note 2: A5 (880Hz)
  const osc2 = ctx.createOscillator()
  const gain2 = ctx.createGain()
  osc2.type = 'sine'
  osc2.frequency.setValueAtTime(880.0, now + 0.05)

  gain2.gain.setValueAtTime(0.001, now + 0.05)
  gain2.gain.linearRampToValueAtTime(0.32, now + 0.065)
  gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.2)

  osc2.connect(gain2)
  gain2.connect(masterGainNode)
  osc2.start(now + 0.05)
  osc2.stop(now + 0.2)
}

/**
 * 4. startHeartbeat & stopHeartbeat (Last Card Panic)
 * - Periodic low-frequency double thud ("lub-dub": 55Hz sine pulse) every 1.1s.
 * - Runs until stopHeartbeat() is called.
 */
function playLubDub(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return

  const now = ctx.currentTime

  // "Lub" pulse
  const osc1 = ctx.createOscillator()
  const gain1 = ctx.createGain()
  osc1.type = 'sine'
  osc1.frequency.setValueAtTime(58, now)
  osc1.frequency.exponentialRampToValueAtTime(45, now + 0.09)

  gain1.gain.setValueAtTime(0.65, now)
  gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.09)

  osc1.connect(gain1)
  gain1.connect(masterGainNode)
  osc1.start(now)
  osc1.stop(now + 0.09)

  // "Dub" pulse (180ms later)
  const dubTime = now + 0.18
  const osc2 = ctx.createOscillator()
  const gain2 = ctx.createGain()
  osc2.type = 'sine'
  osc2.frequency.setValueAtTime(52, dubTime)
  osc2.frequency.exponentialRampToValueAtTime(40, dubTime + 0.08)

  gain2.gain.setValueAtTime(0.48, dubTime)
  gain2.gain.exponentialRampToValueAtTime(0.001, dubTime + 0.08)

  osc2.connect(gain2)
  gain2.connect(masterGainNode)
  osc2.start(dubTime)
  osc2.stop(dubTime + 0.08)
}

export function startHeartbeat(): void {
  if (heartbeatIntervalId !== null) return
  playLubDub()
  heartbeatIntervalId = window.setInterval(playLubDub, 1100)
}

export function stopHeartbeat(): void {
  if (heartbeatIntervalId !== null) {
    window.clearInterval(heartbeatIntervalId)
    heartbeatIntervalId = null
  }
}

/**
 * 5. playPenaltyHit (Pick 2 / Pick 3 Attack)
 * - Low heavy impact pulse (2x volume thud + subtle pitch drop).
 */
export function playPenaltyHit(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return

  const now = ctx.currentTime
  const duration = 0.22

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(95, now)
  osc.frequency.exponentialRampToValueAtTime(26, now + duration)

  gain.gain.setValueAtTime(1.2, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)

  osc.connect(gain)
  gain.connect(masterGainNode)

  osc.start(now)
  osc.stop(now + duration)
}

/* =========================================================
   Compatibility & Additional Cues
   ========================================================= */

export const playCardDrop = playCardSlap
export const playDrawCard = playCardDraw
export const playPenalty = playPenaltyHit

/** Low warning buzz (challenge window) */
export function playChallenge(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return

  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(150, now)

  gain.gain.setValueAtTime(0.25, now)
  gain.gain.linearRampToValueAtTime(0.001, now + 0.2)

  osc.connect(gain)
  gain.connect(masterGainNode)

  osc.start(now)
  osc.stop(now + 0.2)
}

/** Small warm success chime. */
export function playWin(): void {
  playConfirm()
}

/** Celebratory whoosh / chime when 20 Whot card is played */
export function playWhot(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return

  const now = ctx.currentTime

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(300, now)
  osc.frequency.exponentialRampToValueAtTime(900, now + 0.25)

  gain.gain.setValueAtTime(0.01, now)
  gain.gain.linearRampToValueAtTime(0.35, now + 0.05)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25)

  osc.connect(gain)
  gain.connect(masterGainNode)

  osc.start(now)
  osc.stop(now + 0.25)
}

/** Quiet confirmation cue for deliberate UI actions. */
export function playConfirm(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(660, now)
  osc.frequency.setValueAtTime(880, now + 0.045)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.12, now + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11)
  osc.connect(gain)
  gain.connect(masterGainNode)
  osc.start(now)
  osc.stop(now + 0.12)
}

/** Short, soft click for general interface controls. */
export function playSoftClick(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(920, now)
  osc.frequency.exponentialRampToValueAtTime(620, now + 0.035)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.07, now + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045)
  osc.connect(gain)
  gain.connect(masterGainNode)
  osc.start(now)
  osc.stop(now + 0.05)
}

/** Tiny filtered-noise sweep for a deliberate page or section change. */
export function playSoftWhoosh(): void {
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return
  const now = ctx.currentTime
  const duration = 0.14
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(450, now)
  filter.frequency.linearRampToValueAtTime(1500, now + duration)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.065, now + 0.045)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  source.connect(filter)
  filter.connect(gain)
  gain.connect(masterGainNode)
  source.start(now)
  source.stop(now + duration)
}

export const playMatchFound = playTurnChime
export function playMatchResult(won: boolean): void {
  if (won) {
    playWin()
    return
  }
  if (isMuted()) return
  const ctx = getAudioContext()
  if (!ctx || !masterGainNode) return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(392, now)
  osc.frequency.setValueAtTime(330, now + 0.12)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.11, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34)
  osc.connect(gain)
  gain.connect(masterGainNode)
  osc.start(now)
  osc.stop(now + 0.35)
}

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
