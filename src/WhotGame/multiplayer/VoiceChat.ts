import { gameSocket } from './GameSocket'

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
  private peerReady = false
  private offerStarted = false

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
      this.setStatus(this.isMuted ? 'muted' : 'connected')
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
      this.pc = pc
      pc.onicecandidate = ({ candidate }) => {
        if (candidate && this.roomId === roomId) {
          gameSocket.emitIceCandidate({ roomId, candidate: candidate.toJSON() })
        }
      }
      pc.ontrack = ({ streams }) => {
        const [remoteStream] = streams
        if (!remoteStream) return
        if (!this.remoteAudio) {
          this.remoteAudio = new Audio()
          this.remoteAudio.autoplay = true
        }
        this.remoteAudio.srcObject = remoteStream
        void this.remoteAudio.play().catch(() => {})
      }
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          this.clearConnectionTimeout()
          this.setStatus(this.isMuted ? 'muted' : 'connected')
        }
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          this.fail(new Error('Voice connection was interrupted. Try reconnecting.'))
          this.cleanupConnection()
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
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !this.isMuted
        pc.addTrack(track, stream)
      })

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
    if (!this.pc?.remoteDescription) {
      this.pendingCandidates.push(candidate)
      return
    }
    try {
      await this.pc.addIceCandidate(candidate)
    } catch (error) {
      this.fail(error)
      this.cleanupConnection()
    }
  }

  private async flushCandidates(): Promise<void> {
    const candidates = this.pendingCandidates.splice(0)
    for (const candidate of candidates) await this.pc?.addIceCandidate(candidate)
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

  private cleanupConnection(): void {
    this.generation += 1
    this.clearConnectionTimeout()
    this.removeListeners.forEach((remove) => remove())
    this.removeListeners = []
    this.localStream?.getTracks().forEach((track) => track.stop())
    this.localStream = null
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
    this.setStatus('muted')
  }

  unmute(): void {
    this.isMuted = false
    this.saveMutedPreference(false)
    this.localStream?.getAudioTracks().forEach((track) => { track.enabled = true })
    this.setStatus(this.pc?.connectionState === 'connected' ? 'connected' : 'connecting')
  }

  get muted(): boolean { return this.isMuted }

  destroy(): void {
    this.cleanupConnection()
    this.roomId = null
    this.statusListener = null
  }

  endCall(): void { this.destroy() }
}

export const voiceChat = new VoiceChat()
