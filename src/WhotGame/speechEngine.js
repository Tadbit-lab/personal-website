import { BOTS, getRandomReaction } from './botPersonalities';
export class SpeechEngine {
    context = null;
    buffers = new Map();
    fallbackUrls = new Map();
    currentAudio = null;
    currentSource = null;
    preloadPromise = null;
    muted = typeof localStorage !== 'undefined' && localStorage.getItem('whot-muted') === 'true';
    getAudioContext() {
        if (typeof window === 'undefined')
            return null;
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor)
            return null;
        return this.context ?? (this.context = new AudioCtor());
    }
    async preload() {
        if (this.preloadPromise)
            return this.preloadPromise;
        const context = this.getAudioContext();
        if (!context || typeof fetch === 'undefined')
            return;
        const files = [...new Set(BOTS.flatMap((bot) => Object.values(bot.reactions).flatMap((items) => items.map((item) => item.audioFile))))];
        this.preloadPromise = Promise.all(files.map(async (audioFile) => {
            try {
                const response = await fetch(`/assets/audio/${audioFile}.webm`);
                if (!response.ok)
                    throw new Error(`HTTP ${response.status}`);
                const data = await response.arrayBuffer();
                try {
                    this.buffers.set(audioFile, await context.decodeAudioData(data.slice(0)));
                }
                catch (decodeError) {
                    // Some browsers can play WebM through HTMLAudioElement but cannot decode
                    // the WebM container through Web Audio's decodeAudioData().
                    console.warn(`[Whot audio] Web Audio could not decode ${audioFile}; using media playback`, decodeError);
                    this.fallbackUrls.set(audioFile, URL.createObjectURL(new Blob([data], { type: 'audio/webm' })));
                }
            }
            catch (error) {
                console.warn(`[Whot audio] Could not preload ${audioFile}`, error);
            }
        })).then(() => undefined);
        return this.preloadPromise;
    }
    resume() {
        const context = this.getAudioContext();
        if (context?.state === 'suspended')
            void context.resume().catch(() => undefined);
    }
    setMuted(muted) {
        this.muted = muted;
        if (typeof localStorage !== 'undefined')
            localStorage.setItem('whot-muted', String(muted));
        if (muted)
            this.stopCurrent();
    }
    toggleMute() {
        this.setMuted(!this.isMuted());
        return this.isMuted();
    }
    isMuted() {
        if (typeof localStorage !== 'undefined')
            this.muted = localStorage.getItem('whot-muted') === 'true';
        return this.muted;
    }
    stopCurrent() {
        if (this.currentSource) {
            try {
                this.currentSource.stop();
            }
            catch { /* already stopped */ }
            this.currentSource.disconnect();
            this.currentSource = null;
        }
        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio.currentTime = 0;
            this.currentAudio.src = '';
            this.currentAudio = null;
        }
    }
    play(reaction) {
        if (this.isMuted())
            return;
        const buffer = this.buffers.get(reaction.audioFile);
        if (!buffer) {
            const url = this.fallbackUrls.get(reaction.audioFile);
            if (!url || typeof Audio === 'undefined')
                return;
            this.stopCurrent();
            const audio = new Audio(url);
            this.currentAudio = audio;
            audio.onended = () => { if (this.currentAudio === audio)
                this.currentAudio = null; };
            audio.play().catch((error) => {
                if (this.currentAudio === audio)
                    this.currentAudio = null;
                console.warn(`[Whot audio] Could not play ${reaction.audioFile}`, error);
            });
            return;
        }
        const context = this.getAudioContext();
        if (!context)
            return;
        if (context.state === 'suspended')
            void context.resume().catch(() => undefined);
        this.stopCurrent();
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        source.connect(gain);
        gain.connect(context.destination);
        source.onended = () => {
            if (this.currentSource === source)
                this.currentSource = null;
            source.disconnect();
            gain.disconnect();
        };
        this.currentSource = source;
        source.start(0);
    }
    speakEvent(botName, event) {
        const reaction = getRandomReaction(botName, event);
        if (!reaction)
            return null;
        const durationMs = this.isMuted()
            ? 1800
            : Math.round((this.buffers.get(reaction.audioFile)?.duration ?? 1.8) * 1000);
        // Start loading on first use; already-decoded buffers play synchronously with no fetch wait.
        if (!this.buffers.has(reaction.audioFile))
            void this.preload().then(() => this.play(reaction));
        else
            this.play(reaction);
        return { subtitle: reaction.subtitle, durationMs };
    }
    playReaction(botName, reaction) {
        if (BOTS.some((bot) => bot.name.toLowerCase() === botName.toLowerCase()))
            this.play(reaction);
        return reaction.subtitle;
    }
    reactionForText(botName, text) {
        const bot = BOTS.find((candidate) => candidate.name.toLowerCase() === botName.toLowerCase());
        return bot ? Object.values(bot.reactions).flat().find((item) => item.subtitle === text || item.audioFile === text) ?? null : null;
    }
}
export const speechEngine = new SpeechEngine();
// Compatibility helpers used by existing game code and integrations.
export function speak(text, botName, _difficulty) {
    const reaction = speechEngine.reactionForText(botName, text);
    if (reaction)
        void speechEngine.preload().then(() => speechEngine.playReaction(botName, reaction));
}
export function speakOnTurn(text, botName, difficulty, isBotTurn) {
    if (isBotTurn)
        speak(text, botName, difficulty);
}
export function speakEvent(reactionOrText, botName, _difficulty, _eventType) {
    if (typeof reactionOrText === 'object' && reactionOrText !== null && 'audioFile' in reactionOrText) {
        if (botName)
            void speechEngine.preload().then(() => speechEngine.playReaction(botName, reactionOrText));
        return reactionOrText.subtitle;
    }
    if (typeof reactionOrText === 'string' && botName) {
        const reaction = speechEngine.reactionForText(botName, reactionOrText);
        if (reaction)
            void speechEngine.preload().then(() => speechEngine.playReaction(botName, reaction));
        return reaction?.subtitle ?? reactionOrText;
    }
    return undefined;
}
