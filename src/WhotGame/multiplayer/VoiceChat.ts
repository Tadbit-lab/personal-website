import { gameSocket } from './GameSocket'
import { soundEngine } from '../audio/soundEngine'

export type VoiceChatStatus = 'connecting' | 'connected' | 'muted' | 'mic-denied' | 'error' | 'off'

export class VoiceChat {
  private pc: RTCPeerConnection | null = null
  private localStream: MediaStream | null = null
  private remoteAudio: HTMLAudioElement | null = null
  private roomId: string | null = null
  private isMuted = this.readMutedPreference()
  private statusListener: ((status: VoiceChatStatus, message?: string) => void) | null = null
  private removeListeners: Array<() => void> = []
  private pendingCandidates: RTCIceCandidateInit[] = []
  private pendingOffer: RTCSessionDescriptionInit | null = null
  private generation = 0
  private connectionTimeout: number | null = null
  private disconnectedTimeout: number | null = null
  private peerReady = false
  private offerStarted = false
  private audioContext: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private speakingFrame: number | null = null
  private speakingListener: ((speaking: boolean) => void) | null = null
  private incomingAudioContext: AudioContext | null = null
  private incomingAnalyser: AnalyserNode | null = null
  private incomingSpeakingFrame: number | null = null
  private isIncomingSpeaking = false
  private remoteSpeakingListener: ((speaking: boolean) => void) | null = null

  private readonly iceServers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ]

  private readMutedPreference(): boolean {
    try { return localStorage.getItem('whot-voice-muted') === 'true' } catch { return false }
  }

  private saveMutedPreference(value: boolean): void {
    try {
      localStorage.setItem('whot-voice-muted', String(value))
    } catch (error) {
      console.warn('Unable to save the voice mute preference.', error)
    }
  }

  async start(roomId: string, initiator: boolean, onStatus: (status: VoiceChatStatus, message?: string) => void): Promise<void> {
    if (this.roomId === roomId && this.pc && this.localStream) {
      this.statusListener = onStatus
      if (this.pc.connectionState === 'connected') this.setStatus(this.isMuted ? 'muted' : 'connected')
      else {
        this.setStatus('connecting', 'Reconnecting voice…')
        void this.restartIceAndRenegotiate(initiator)
      }
      return
    }

    this.cleanupConnection()
    const generation = this.generation
    this.roomId = roomId
    this.statusListener = onStatus
    this.setStatus('connecting')

    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access is unavailable in this browser.')
      const pc = new RTCPeerConnection({ iceServers: this.iceServers })
      const audioTransceiver = pc.addTransceiver('audio', { direction: 'sendrecv' })
      this.pc = pc
      pc.onicecandidate = ({ candidate }) => {
        if (candidate && this.roomId === roomId) {
          gameSocket.emitIceCandidate({ roomId, candidate: candidate.toJSON() })
        }
      }
      pc.ontrack = ({ streams, track }) => {
        const remoteStream = streams[0] ?? new MediaStream([track])
        if (!remoteStream) return
        if (!this.remoteAudio) {
          this.remoteAudio = new Audio()
          this.remoteAudio.autoplay = true
          this.remoteAudio.setAttribute('playsinline', 'true')
          this.remoteAudio.volume = 1
        }
        this.remoteAudio.srcObject = remoteStream
        void this.remoteAudio.play().catch(() => {})
        this.startIncomingVoiceMonitor(remoteStream)
      }
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          this.clearConnectionTimeout()
          this.clearDisconnectedTimeout()
          this.setStatus(this.isMuted ? 'muted' : 'connected')
        }
        if (pc.connectionState === 'disconnected') {
          this.setStatus('connecting', 'Recovering voice connection…')
          void this.restartIceAndRenegotiate(initiator)
          this.clearDisconnectedTimeout()
          this.disconnectedTimeout = window.setTimeout(() => {
            if (this.pc !== pc || pc.connectionState !== 'disconnected') return
            this.cleanupConnection()
            this.setStatus('error', 'Voice connection is unstable. Retry to reconnect.')
          }, 5000)
        }
        if (pc.connectionState === 'failed') {
          this.setStatus('connecting', 'Restarting the voice connection…')
          void this.restartIceAndRenegotiate(initiator)
          this.clearDisconnectedTimeout()
          this.disconnectedTimeout = window.setTimeout(() => {
            if (this.pc !== pc || pc.connectionState !== 'failed') return
            this.cleanupConnection()
            this.setStatus('error', 'Voice connection failed. Retry to reconnect.')
          }, 4000)
        }
      }

      this.removeListeners = [
        gameSocket.onVoiceOffer((payload) => {
          if (!initiator && payload.roomId === roomId && payload.sdp) {
            if (!this.localStream) this.pendingOffer = payload.sdp
            else void this.answerOffer(payload.sdp).catch((error: unknown) => {
              this.fail(error)
              this.cleanupConnection()
            })
          }
        }),
        gameSocket.onVoiceAnswer((payload) => {
          if (initiator && payload.roomId === roomId && payload.sdp) {
            void pc.setRemoteDescription(payload.sdp).then(() => this.flushCandidates()).catch((error: unknown) => {
              this.fail(error)
              this.cleanupConnection()
            })
          }
        }),
        gameSocket.onVoiceReady((payload) => {
          if (!initiator || payload.roomId !== roomId) return
          this.peerReady = true
          if (this.localStream) void this.createAndSendOffer(pc, roomId).catch((error: unknown) => {
            this.fail(error)
            this.cleanupConnection()
          })
        }),
        gameSocket.onIceCandidate((payload) => {
          if (payload.roomId === roomId && payload.candidate) void this.receiveCandidate(payload.candidate)
        }),
        gameSocket.onDisconnect(() => {
          this.fail(new Error('Voice signaling disconnected.'))
          this.cleanupConnection()
        }),
      ]

      this.connectionTimeout = window.setTimeout(() => {
        if (generation !== this.generation || this.pc !== pc || pc.connectionState === 'connected') return
        this.fail(new Error('Voice connection timed out. Check your microphone and network, then try again.'))
        this.cleanupConnection()
      }, 10_000)

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      if (generation !== this.generation || this.pc !== pc) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      if (stream.getAudioTracks().length === 0) {
        stream.getTracks().forEach((track) => track.stop())
        throw new DOMException('No microphone was found.', 'NotFoundError')
      }
      this.localStream = stream
      const [audioTrack] = stream.getAudioTracks()
      if (!audioTrack) throw new DOMException('No microphone was found.', 'NotFoundError')
      audioTrack.enabled = !this.isMuted
      await audioTransceiver.sender.replaceTrack(audioTrack)
      this.startSpeakingMonitor(stream)

      gameSocket.notifyVoiceReady(roomId)
      if (initiator && this.peerReady) {
        await this.createAndSendOffer(pc, roomId)
      } else if (!initiator && this.pendingOffer) {
        const offer = this.pendingOffer
        this.pendingOffer = null
        await this.answerOffer(offer)
      }
    } catch (error) {
      if (generation === this.generation) {
        this.fail(error)
        this.cleanupConnection()
      }
      throw error
    }
  }

  private async createAndSendOffer(pc: RTCPeerConnection, roomId: string): Promise<void> {
    if (this.offerStarted || this.pc !== pc || this.roomId !== roomId) return
    this.offerStarted = true
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    gameSocket.emitVoiceOffer({ roomId, sdp: offer })
  }

  private async restartIceAndRenegotiate(initiator: boolean): Promise<void> {
    const pc = this.pc
    const roomId = this.roomId
    if (!pc || !roomId || pc.signalingState === 'closed') return
    try {
      pc.restartIce()
      if (initiator) {
        this.offerStarted = false
        await this.createAndSendOffer(pc, roomId)
      }
    } catch (error) {
      this.setStatus('error', error instanceof Error ? error.message : 'Could not restart voice connection.')
    }
  }

  private startSpeakingMonitor(stream: MediaStream): void {
    try {
      const AudioContextConstructor = window.AudioContext
      if (!AudioContextConstructor) return
      this.audioContext = new AudioContextConstructor()
      const source = this.audioContext.createMediaStreamSource(stream)
      this.analyser = this.audioContext.createAnalyser()
      this.analyser.fftSize = 512
      source.connect(this.analyser)
      const samples = new Uint8Array(this.analyser.fftSize)
      const inspectLevel = () => {
        if (!this.analyser) return
        this.analyser.getByteTimeDomainData(samples)
        let energy = 0
        for (const sample of samples) {
          const amplitude = (sample - 128) / 128
          energy += amplitude * amplitude
        }
        this.speakingListener?.(!this.isMuted && Math.sqrt(energy / samples.length) > 0.035)
        this.speakingFrame = window.requestAnimationFrame(inspectLevel)
      }
      void this.audioContext.resume().then(inspectLevel).catch(() => {})
    } catch {
      this.speakingListener?.(false)
    }
  }

  private startIncomingVoiceMonitor(stream: MediaStream): void {
    if (this.incomingSpeakingFrame !== null) {
      window.cancelAnimationFrame(this.incomingSpeakingFrame)
      this.incomingSpeakingFrame = null
    }
    if (this.incomingAudioContext) {
      void this.incomingAudioContext.close().catch(() => {})
      this.incomingAudioContext = null
    }

    try {
      const AudioContextConstructor = window.AudioContext
      if (!AudioContextConstructor) return
      this.incomingAudioContext = new AudioContextConstructor()
      const source = this.incomingAudioContext.createMediaStreamSource(stream)
      this.incomingAnalyser = this.incomingAudioContext.createAnalyser()
      this.incomingAnalyser.fftSize = 512
      source.connect(this.incomingAnalyser)
      const samples = new Uint8Array(this.incomingAnalyser.fftSize)

      const inspectIncomingLevel = () => {
        if (!this.incomingAnalyser) return
        this.incomingAnalyser.getByteTimeDomainData(samples)
        let energy = 0
        for (const sample of samples) {
          const amplitude = (sample - 128) / 128
          energy += amplitude * amplitude
        }
        const isSpeaking = Math.sqrt(energy / samples.length) > 0.035
        if (isSpeaking !== this.isIncomingSpeaking) {
          this.isIncomingSpeaking = isSpeaking
          soundEngine.setVoiceDucking(isSpeaking)
          this.remoteSpeakingListener?.(isSpeaking)
        }
        this.incomingSpeakingFrame = window.requestAnimationFrame(inspectIncomingLevel)
      }
      void this.incomingAudioContext.resume().then(inspectIncomingLevel).catch(() => {})
    } catch {
      if (this.isIncomingSpeaking) {
        this.isIncomingSpeaking = false
        soundEngine.setVoiceDucking(false)
        this.remoteSpeakingListener?.(false)
      }
    }
  }

  subscribeSpeaking(listener: (speaking: boolean) => void): () => void {
    this.speakingListener = listener
    return () => {
      if (this.speakingListener === listener) this.speakingListener = null
    }
  }

  subscribeRemoteSpeaking(listener: (speaking: boolean) => void): () => void {
    this.remoteSpeakingListener = listener
    return () => {
      if (this.remoteSpeakingListener === listener) this.remoteSpeakingListener = null
    }
  }

  private async answerOffer(offer: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.pc
    const roomId = this.roomId
    if (!pc || !roomId) return
    await pc.setRemoteDescription(offer)
    await this.flushCandidates()
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    gameSocket.emitVoiceAnswer({ roomId, sdp: answer })
  }

  private async receiveCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.pc || this.pc.signalingState === 'closed') return
    if (!this.pc.remoteDescription) {
      this.pendingCandidates.push(candidate)
      return
    }
    try {
      await this.pc.addIceCandidate(candidate)
    } catch {
      // Ignore transient ICE candidate mismatches during renegotiation.
    }
  }

  private async flushCandidates(): Promise<void> {
    const candidates = this.pendingCandidates.splice(0)
    for (const candidate of candidates) {
      try {
        if (this.pc && this.pc.signalingState !== 'closed') {
          await this.pc.addIceCandidate(candidate)
        }
      } catch {
        // Ignore stale candidate
      }
    }
  }

  private fail(error: unknown): void {
    const name = error instanceof DOMException ? error.name : ''
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      this.setStatus('mic-denied', 'Microphone permission was denied.')
      return
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      this.setStatus('mic-denied', 'No microphone is available.')
      return
    }
    this.setStatus('error', error instanceof Error ? error.message : 'Voice chat could not connect.')
  }

  private clearConnectionTimeout(): void {
    if (this.connectionTimeout !== null) {
      window.clearTimeout(this.connectionTimeout)
      this.connectionTimeout = null
    }
  }

  private clearDisconnectedTimeout(): void {
    if (this.disconnectedTimeout !== null) {
      window.clearTimeout(this.disconnectedTimeout)
      this.disconnectedTimeout = null
    }
  }

  private cleanupConnection(): void {
    this.generation += 1
    this.clearConnectionTimeout()
    this.clearDisconnectedTimeout()
    this.removeListeners.forEach((remove) => remove())
    this.removeListeners = []
    this.localStream?.getTracks().forEach((track) => track.stop())
    this.localStream = null
    if (this.speakingFrame !== null) window.cancelAnimationFrame(this.speakingFrame)
    this.speakingFrame = null
    this.analyser = null
    if (this.audioContext) void this.audioContext.close().catch(() => {})
    this.audioContext = null
    this.speakingListener?.(false)

    if (this.incomingSpeakingFrame !== null) window.cancelAnimationFrame(this.incomingSpeakingFrame)
    this.incomingSpeakingFrame = null
    this.incomingAnalyser = null
    if (this.incomingAudioContext) void this.incomingAudioContext.close().catch(() => {})
    this.incomingAudioContext = null
    if (this.isIncomingSpeaking) {
      this.isIncomingSpeaking = false
      soundEngine.setVoiceDucking(false)
    }
    this.remoteSpeakingListener?.(false)
    if (this.pc) {
      this.pc.onicecandidate = null
      this.pc.ontrack = null
      this.pc.onconnectionstatechange = null
      this.pc.close()
      this.pc = null
    }
    if (this.remoteAudio) {
      this.remoteAudio.pause()
      this.remoteAudio.srcObject = null
      this.remoteAudio = null
    }
    this.pendingCandidates = []
    this.pendingOffer = null
    this.peerReady = false
    this.offerStarted = false
  }

  private setStatus(status: VoiceChatStatus, message?: string): void {
    this.statusListener?.(status, message)
  }

  mute(): void {
    this.isMuted = true
    this.saveMutedPreference(true)
    this.localStream?.getAudioTracks().forEach((track) => { track.enabled = false })
    this.speakingListener?.(false)
    this.setStatus('muted')
  }

  unmute(): void {
    this.isMuted = false
    this.saveMutedPreference(false)
    this.localStream?.getAudioTracks().forEach((track) => { track.enabled = true })
    // On mobile Safari, enabling the microphone is a user gesture. Re-attempt
    // remote playback here too, since autoplay may have been rejected earlier.
    if (this.remoteAudio) void this.remoteAudio.play().catch(() => {})
    this.setStatus(this.pc?.connectionState === 'connected' ? 'connected' : 'connecting')
  }

  get muted(): boolean { return this.isMuted }

  unlockPlayback(): void {
    if (this.remoteAudio) void this.remoteAudio.play().catch(() => {})
  }

  destroy(): void {
    this.cleanupConnection()
    this.roomId = null
    this.statusListener = null
  }

  endCall(): void { this.destroy() }
}

export const voiceChat = new VoiceChat()
