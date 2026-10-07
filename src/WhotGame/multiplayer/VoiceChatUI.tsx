import { useCallback, useEffect, useState } from 'react'
import { voiceChat, type VoiceChatStatus } from './VoiceChat'
import './voicechat.css'

interface VoiceChatUIProps {
  roomId: string
  isInitiator: boolean
}

const statusLabels: Record<VoiceChatStatus, string> = {
  connecting: 'Connecting voice…',
  connected: 'Voice connected',
  muted: 'Microphone muted',
  'mic-denied': 'Mic denied',
  error: 'Voice unavailable',
  off: 'Voice off',
}

export default function VoiceChatUI({ roomId, isInitiator }: VoiceChatUIProps) {
  const [status, setStatus] = useState<VoiceChatStatus>('connecting')
  const [errorMessage, setErrorMessage] = useState('')
  const [muted, setMuted] = useState(voiceChat.muted)
  const [speaking, setSpeaking] = useState(false)

  const start = useCallback(async () => {
    setErrorMessage('')
    setStatus('connecting')
    try {
      await voiceChat.start(roomId, isInitiator, (nextStatus, message) => {
        setStatus(nextStatus)
        if (message) setErrorMessage(message)
      })
      setMuted(voiceChat.muted)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not access the microphone.')
    }
  }, [roomId, isInitiator])

  useEffect(() => {
    const startupTimer = window.setTimeout(() => { void start() }, 0)
    return () => {
      window.clearTimeout(startupTimer)
      if (roomId) {
        voiceChat.destroy()
      }
    }
  }, [roomId, start])

  useEffect(() => voiceChat.subscribeSpeaking(setSpeaking), [])

  useEffect(() => {
    document.documentElement.classList.toggle('whot-voice-speaking', speaking)
    return () => document.documentElement.classList.remove('whot-voice-speaking')
  }, [speaking])

  const toggleMute = () => {
    if (muted) voiceChat.unmute()
    else voiceChat.mute()
    setMuted(voiceChat.muted)
  }

  const stop = () => {
    voiceChat.endCall()
    setStatus('off')
  }

  return (
    <aside className={`vc-container${speaking ? ' is-speaking' : ''}`} role="region" aria-label="Voice chat controls">
      <span className={`vc-status-dot is-${status}`} aria-hidden="true" />
      {speaking && <span className="vc-speaking-label">Speaking</span>}
      <span className="vc-status-text" role="status" title={errorMessage || undefined}>
        {(status === 'error' || status === 'mic-denied') && errorMessage ? errorMessage : statusLabels[status]}
      </span>
      {status === 'off' || status === 'error' || status === 'mic-denied' ? (
        <button type="button" className="vc-action-btn" onClick={() => void start()}>
          {status === 'off' ? 'Enable' : 'Retry'}
        </button>
      ) : (
        <>
          <button
            type="button"
            className={`vc-action-btn${muted ? ' is-muted' : ''}`}
            onClick={toggleMute}
            aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {muted ? 'Unmute' : 'Mute'}
          </button>
          <button type="button" className="vc-stop-btn" onClick={stop} aria-label="Turn voice chat off">Off</button>
        </>
      )}
    </aside>
  )
}
