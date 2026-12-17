import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { isMuted, playSoftClick, playSoftWhoosh, setMuted } from '../WhotGame/audio/soundEngine'
import './siteSoundControls.css'

export default function SiteSoundControls() {
  const [muted, setMutedState] = useState(isMuted)
  const location = useLocation()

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
      const card = target.closest('.whot-card-wrapper, .whot-card')
      if ((!control && !card) || control?.id === 'site-sound-toggle' || control?.hasAttribute('disabled')) return
      if (control?.matches('.whot-audio-toggle-btn, .whot-sound-toggle-btn, .nf-sound-toggle')) return
      if (control?.closest('[data-sound-ignore]')) return
      playSoftClick()

      const startUrl = window.location.href
      const startScrollY = window.scrollY
      if (control instanceof HTMLAnchorElement) {
        try {
          const destination = new URL(control.href, startUrl)
          if (destination.origin === window.location.origin && destination.href !== startUrl) {
            playSoftWhoosh()
          }
        } catch {
          // Ignore malformed or non-navigation links.
        }
      } else if (control) {
        // Covers buttons that use router navigation or intentionally reveal a section.
        window.setTimeout(() => {
          if (window.location.href !== startUrl || Math.abs(window.scrollY - startScrollY) > 60) {
            playSoftWhoosh()
          }
        }, 120)
      }
    }
    document.addEventListener('click', handleControlClick, true)
    return () => document.removeEventListener('click', handleControlClick, true)
  }, [])

  const toggleSound = () => {
    if (muted) {
      setMuted(false)
      playSoftClick()
    } else {
      playSoftClick()
      setMuted(true)
    }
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
