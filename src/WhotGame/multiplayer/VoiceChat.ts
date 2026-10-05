import { gameSocket } from './GameSocket'

/**
 * VoiceChat — WebRTC audio-only peer connection.
 * Uses the existing Socket.io connection (gameSocket) for signaling.
 *
 * Signaling event names (server must relay these between peers in the same room):
 *   emit:   'voice_offer'   { roomId, sdp: RTCSessionDescriptionInit }
 *   emit:   'voice_answer'  { roomId, sdp: RTCSessionDescriptionInit }
 *   emit:   'voice_ice'     { roomId, candidate: RTCIceCandidateInit }
 *   listen: 'voice_offer'   { sdp }
 *   listen: 'voice_answer'  { sdp }
 *   listen: 'voice_ice'     { candidate }
 */
export class VoiceChat {
  private pc: RTCPeerConnection | null = null
  private localStream: MediaStream | null = null
  private remoteAudio: HTMLAudioElement | null = null
  private roomId: string | null = null
  private isMuted = false

  private readonly iceServers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ]

  // ─── Internal helpers ───────────────────────────────────────

  private getSocket() {
    return gameSocket.isConnected ? gameSocket : null
  }

  private createPeerConnection(): RTCPeerConnection {
    const pc = new RTCPeerConnection({ iceServers: this.iceServers })

    pc.onicecandidate = (event) => {
      if (event.candidate && this.roomId) {
        const socket = this.getSocket()
        socket?.['socket']?.emit('voice_ice', {
          roomId: this.roomId,
          candidate: event.candidate.toJSON(),
        })
      }
    }

    pc.ontrack = (event) => {
      if (!this.remoteAudio) {
        this.remoteAudio = new Audio()
        this.remoteAudio.autoplay = true
        document.body.appendChild(this.remoteAudio)
      }
      const [remoteStream] = event.streams
      this.remoteAudio.srcObject = remoteStream
    }

    pc.onconnectionstatechange = () => {
      console.info('[VoiceChat] Connection state:', pc.connectionState)
    }

    this.pc = pc
    return pc
  }

  private async captureLocalAudio(): Promise<MediaStream> {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
    this.localStream = stream
    return stream
  }

  private addLocalTracks(pc: RTCPeerConnection, stream: MediaStream) {
    for (const track of stream.getTracks()) {
      pc.addTrack(track, stream)
    }
  }

  // ─── Public API ─────────────────────────────────────────────

  /**
   * Called by the player who initiates the call (typically the match creator).
   * Creates an offer and sends it via Socket.io signaling.
   */
  async initiateCall(roomId: string): Promise<void> {
    this.roomId = roomId
    const pc = this.createPeerConnection()
    const stream = await this.captureLocalAudio()
    this.addLocalTracks(pc, stream)

    const offer = await pc.createOffer({ offerToReceiveAudio: true })
    await pc.setLocalDescription(offer)

    const socket = this.getSocket()
    socket?.['socket']?.emit('voice_offer', { roomId, sdp: offer })

    // Listen for the answer
    socket?.['socket']?.on('voice_answer', async ({ sdp }: { sdp: RTCSessionDescriptionInit }) => {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp))
    })

    // Listen for ICE candidates from remote
    socket?.['socket']?.on('voice_ice', async ({ candidate }: { candidate: RTCIceCandidateInit }) => {
      await pc.addIceCandidate(new RTCIceCandidate(candidate))
    })
  }

  /**
   * Called by the player who receives the offer.
   */
  async answerCall(offer: RTCSessionDescriptionInit, roomId: string): Promise<void> {
    this.roomId = roomId
    const pc = this.createPeerConnection()
    const stream = await this.captureLocalAudio()
    this.addLocalTracks(pc, stream)

    await pc.setRemoteDescription(new RTCSessionDescription(offer))
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)

    const socket = this.getSocket()
    socket?.['socket']?.emit('voice_answer', { roomId, sdp: answer })

    // Listen for ICE candidates from remote
    socket?.['socket']?.on('voice_ice', async ({ candidate }: { candidate: RTCIceCandidateInit }) => {
      await pc.addIceCandidate(new RTCIceCandidate(candidate))
    })
  }

  mute(): void {
    this.isMuted = true
    this.localStream?.getAudioTracks().forEach((t) => { t.enabled = false })
  }

  unmute(): void {
    this.isMuted = false
    this.localStream?.getAudioTracks().forEach((t) => { t.enabled = true })
  }

  get muted(): boolean {
    return this.isMuted
  }

  endCall(): void {
    this.localStream?.getTracks().forEach((t) => t.stop())
    this.localStream = null
    this.pc?.close()
    this.pc = null
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null
      this.remoteAudio.remove()
      this.remoteAudio = null
    }
    this.roomId = null
    this.isMuted = false
  }
}

export const voiceChat = new VoiceChat()
