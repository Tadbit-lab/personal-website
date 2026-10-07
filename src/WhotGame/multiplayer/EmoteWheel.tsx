import { useState } from 'react'

export type EmoteId = 'laugh' | 'fire' | 'skull' | 'brain' | 'flag' | 'lightning'

const EMOTE_PATHS: Record<EmoteId, string> = {
  laugh: 'M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0Zm5-2h.01M15 10h.01M8 14c1 2 3 3 4 3s3-1 4-3',
  fire: 'M12 22a7 7 0 0 0 7-7c0-4-3-6-3-10-2 2-3 3-3 6-2-2-3-4-3-7-1 4-5 7-5 11a7 7 0 0 0 7 7Z',
  skull: 'M12 3a8 8 0 0 0-5 14v4h10v-4a8 8 0 0 0-5-14Zm-3 8h.01M15 11h.01M10 16h4',
  brain: 'M12 4a3 3 0 0 0-5 2 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 5 2m0-14a3 3 0 0 1 5 2 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-5 2m0-14v16',
  flag: 'M5 21V4m0 1h13l-2 4 2 4H5',
  lightning: 'm13 2-9 12h7l-1 8 10-13h-7l1-7Z',
}

const emotes: Array<{ id: EmoteId; label: string }> = [
  { id: 'laugh', label: 'Laugh' },
  { id: 'fire', label: 'Fire' },
  { id: 'skull', label: 'Skull' },
  { id: 'brain', label: 'Brain' },
  { id: 'flag', label: 'Flag' },
  { id: 'lightning', label: 'Lightning' },
]

export function EmoteGlyph({ id }: { id: EmoteId }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={EMOTE_PATHS[id]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

export default function EmoteWheel({ onSelect }: { onSelect: (id: EmoteId) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="whot-emote-wheel">
      <button className="whot-emote-toggle" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>Emotes</button>
      {open && <div className="whot-emote-options" role="group" aria-label="Choose an emote">
        {emotes.map(({ id, label }) => <button key={id} type="button" aria-label={label} title={label} onClick={() => { onSelect(id); setOpen(false) }}>
          <EmoteGlyph id={id} />
        </button>)}
      </div>}
    </div>
  )
}
