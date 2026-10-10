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

function MicIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: 4 }}>
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  )
}

function MicOffIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: 4 }}>
      <line x1="2" x2="22" y1="2" y2="22" />
      <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
      <path d="M5 10v2a7 7 0 0 0 12 5" />
      <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  )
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
            {muted ? <><MicOffIcon />Unmute</> : <><MicIcon />Mute</>}
          </button>
          <button type="button" className="vc-stop-btn" onClick={stop} aria-label="Turn voice chat off">Off</button>
        </>
      )}
    </aside>
  )
}
