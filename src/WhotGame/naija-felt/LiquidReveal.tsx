import { useEffect, useRef, useState } from 'react'
import hiddenWorldUrl from '../../assets/hidden-world.png'
import { mountFluidReveal } from './fluid'

let activeRevealOwner: symbol | null = null

function shouldDisableOverlay(): boolean {
  if (typeof window === 'undefined') return true
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const coarseOnly =
    window.matchMedia('(pointer: coarse)').matches &&
    !window.matchMedia('(pointer: fine)').matches
  return reduced || coarseOnly
}

/**
 * LiquidReveal — renders the GPU stable-fluids hidden-world tear overlay.
 * Mounts once per Whot screen, auto-disables on touch and prefers-reduced-motion.
 */
export default function LiquidReveal() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [disabled, setDisabled] = useState<boolean>(() => shouldDisableOverlay())

  useEffect(() => {
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mqCoarse = window.matchMedia('(pointer: coarse)')
    const update = () => setDisabled(shouldDisableOverlay())
    mqReduced.addEventListener('change', update)
    mqCoarse.addEventListener('change', update)
    return () => {
      mqReduced.removeEventListener('change', update)
      mqCoarse.removeEventListener('change', update)
    }
  }, [])

  useEffect(() => {
    if (disabled) return
    const canvas = canvasRef.current
    if (!canvas) return
    if (activeRevealOwner !== null) return

    const token = Symbol('LiquidReveal')
    activeRevealOwner = token
    const cleanup = mountFluidReveal(canvas, hiddenWorldUrl)

    return () => {
      cleanup()
      if (activeRevealOwner === token) activeRevealOwner = null
    }
  }, [disabled])

  if (disabled) return null

  return (
    <canvas
      id="reveal"
      ref={canvasRef}
      className="nf-reveal-canvas"
      aria-hidden="true"
    />
  )
}
