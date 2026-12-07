import { useCallback, useEffect, useState } from 'react'
import { Mic, MicOff } from 'lucide-react'
import { voiceChat, type VoiceChatStatus } from './VoiceChat'
import { soundEngine } from '../audio/soundEngine'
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

function NeumorphicSpinner({ size = 28 }: { size?: number }) {
  return (
    <div className="neumorphic-spinner-wrap" role="status" aria-label="Reconnecting voice">
      <svg className="neumorphic-spinner-svg" width={size} height={size} viewBox="0 0 40 40">
        <circle className="spinner-track" cx="20" cy="20" r="16" fill="none" strokeWidth="3.5" />
        <circle
          className="spinner-head"
          cx="20"
          cy="20"
          r="16"
          fill="none"
          strokeWidth="3.5"
          strokeDasharray="25 75"
          strokeLinecap="round"
        />
      </svg>
      <span className="neumorphic-spinnerText">Reconnecting…</span>
    </div>
  )
}

export default function VoiceChatUI({ roomId, isInitiator }: VoiceChatUIProps) {
  const [status, setStatus] = useState<VoiceChatStatus>('connecting')
  const [errorMessage, setErrorMessage] = useState('')
  const [muted, setMuted] = useState(voiceChat.muted)
  const [speaking, setSpeaking] = useState(false)
  const [remoteSpeaking, setRemoteSpeaking] = useState(false)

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
      soundEngine.setVoiceDucking(false)
    }
  }, [roomId, start])

  useEffect(() => voiceChat.subscribeSpeaking(setSpeaking), [])
  useEffect(() => voiceChat.subscribeRemoteSpeaking(setRemoteSpeaking), [])

  useEffect(() => {
    document.documentElement.classList.toggle('whot-voice-speaking', speaking)
    return () => document.documentElement.classList.remove('whot-voice-speaking')
  }, [speaking])

  const toggleMute = () => {
    voiceChat.unlockPlayback()
    if (muted) voiceChat.unmute()
    else voiceChat.mute()
    setMuted(voiceChat.muted)
  }

  const stop = () => {
    voiceChat.endCall()
    soundEngine.setVoiceDucking(false)
    setRemoteSpeaking(false)
    setSpeaking(false)
    setStatus('off')
  }

  return (
    <aside className={`vc-container${speaking ? ' is-speaking' : ''}${remoteSpeaking ? ' is-peer-speaking' : ''}`} role="region" aria-label="Voice chat controls">
      {status === 'connecting' ? (
        <NeumorphicSpinner />
      ) : (
        <>
          <span className={`vc-status-dot is-${status}`} aria-hidden="true" />
          <span className="vc-status-text" role="status" title={errorMessage || undefined}>
            {(status === 'error' || status === 'mic-denied') && errorMessage
              ? errorMessage
              : remoteSpeaking
                ? 'Peer speaking…'
                : statusLabels[status]}
          </span>
          {status === 'off' || status === 'error' || status === 'mic-denied' ? (
            <button type="button" className="vc-action-btn" onClick={() => void start()}>
              {status === 'off' ? 'Enable' : 'Retry'}
            </button>
          ) : (
            <div className="vc-controls-group">
              <button
                type="button"
                className={`vc-mic-circle-btn${muted ? ' is-muted' : ''}${speaking ? ' is-speaking' : ''}`}
                onClick={toggleMute}
                aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                title={muted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {muted ? <MicOff size={18} /> : <Mic size={18} />}
                {speaking && <span className="vc-speaking-pulse-ring" aria-hidden="true" />}
              </button>
              <button type="button" className="vc-stop-btn" onClick={stop} aria-label="Turn voice chat off">Off</button>
            </div>
          )}
        </>
      )}
    </aside>
  )
}
