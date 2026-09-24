/**
 * Programmatic Web Audio API Sound Engine for Whot Card Game
 * Zero external audio files or dependencies.
 */
let audioCtx = null;
const DEFAULT_VOLUME = 0.3;
function getAudioContext() {
    if (typeof window === 'undefined')
        return null;
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            audioCtx = new AudioContextClass();
        }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        void audioCtx.resume();
    }
    return audioCtx;
}
export function isMuted() {
    if (typeof window === 'undefined')
        return false;
    return localStorage.getItem('whot-muted') === 'true';
}
export function setMuted(muted) {
    if (typeof window === 'undefined')
        return;
    localStorage.setItem('whot-muted', muted ? 'true' : 'false');
}
export function toggleMute() {
    const next = !isMuted();
    setMuted(next);
    return next;
}
/** Short percussive click (card placed on table) */
export function playCardDrop() {
    if (isMuted())
        return;
    const ctx = getAudioContext();
    if (!ctx)
        return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.08);
    gain.gain.setValueAtTime(DEFAULT_VOLUME * 0.8, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
}
/** Soft paper rustle (card drawn from deck) */
export function playDrawCard() {
    if (isMuted())
        return;
    const ctx = getAudioContext();
    if (!ctx)
        return;
    const bufferSize = ctx.sampleRate * 0.12;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(DEFAULT_VOLUME * 0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.12);
}
/** Low warning buzz (challenge window) */
export function playChallenge() {
    if (isMuted())
        return;
    const ctx = getAudioContext();
    if (!ctx)
        return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    gain.gain.setValueAtTime(DEFAULT_VOLUME * 0.5, now);
    gain.gain.linearRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
}
/** Sharp descending negative tone (penalty applied) */
export function playPenalty() {
    if (isMuted())
        return;
    const ctx = getAudioContext();
    if (!ctx)
        return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);
    gain.gain.setValueAtTime(DEFAULT_VOLUME * 0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
}
/** Ascending three-note victory melody (C5, E5, G5) */
export function playWin() {
    if (isMuted())
        return;
    const ctx = getAudioContext();
    if (!ctx)
        return;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
        const noteStart = now + idx * 0.15;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, noteStart);
        gain.gain.setValueAtTime(DEFAULT_VOLUME * 0.7, noteStart);
        gain.gain.exponentialRampToValueAtTime(0.001, noteStart + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(noteStart);
        osc.stop(noteStart + 0.15);
    });
}
/** Distinctive two-tone chime for wild 20 card (800Hz + 1200Hz overlap) */
export function playWhot() {
    if (isMuted())
        return;
    const ctx = getAudioContext();
    if (!ctx)
        return;
    const now = ctx.currentTime;
    const freqs = [800, 1200];
    freqs.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(DEFAULT_VOLUME * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
    });
}
