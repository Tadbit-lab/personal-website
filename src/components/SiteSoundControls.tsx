import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { isMuted, playSoftClick, playSoftWhoosh, setMuted } from '../WhotGame/audio/soundEngine'
import './siteSoundControls.css'

export default function SiteSoundControls() {
  const [muted, setMutedState] = useState(isMuted)
  const location = useLocation()
  const previousLocation = useRef(`${location.pathname}${location.hash}`)

  useEffect(() => {
    const currentLocation = `${location.pathname}${location.hash}`
    if (previousLocation.current !== currentLocation) playSoftWhoosh()
    previousLocation.current = currentLocation
  }, [location.pathname, location.hash])

  useEffect(() => {
    const syncMuted = () => setMutedState(isMuted())
    window.addEventListener('whot-sound-change', syncMuted)
    window.addEventListener('storage', syncMuted)
    return () => {
      window.removeEventListener('whot-sound-change', syncMuted)
      window.removeEventListener('storage', syncMuted)
    }
  }, [])

  useEffect(() => {
    const handleControlClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const control = target.closest('button, a, input[type="button"], input[type="submit"]')
      if (!control || control.id === 'site-sound-toggle' || control.hasAttribute('disabled')) return
      // Whot's table already plays its own card and control cues.
      if (control.closest('.whot-page, .online-whot-page, .nf-shell')) return
      if (control.closest('[data-sound-ignore]')) return
      playSoftClick()
    }
    document.addEventListener('click', handleControlClick)
    return () => document.removeEventListener('click', handleControlClick)
  }, [])

  const toggleSound = () => {
    const nextMuted = !muted
    setMuted(nextMuted)
    if (!nextMuted) playSoftClick()
  }

  if (location.pathname.startsWith('/whot')) return null

  return (
    <button
      id="site-sound-toggle"
      className="site-sound-toggle"
      type="button"
      onClick={toggleSound}
      aria-label={muted ? 'Turn sounds on' : 'Turn sounds off'}
      aria-pressed={!muted}
      title={muted ? 'Turn sounds on' : 'Turn sounds off'}
    >
      {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
      <span>Sound {muted ? 'off' : 'on'}</span>
    </button>
  )
}
