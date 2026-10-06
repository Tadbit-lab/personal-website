import { useEffect, useRef, useState } from 'react'

interface CommandPaletteProps {
  onExecute: (command: string) => void | Promise<void>
}

const COMMANDS = [
  { value: 'inspect ', label: 'Inspect a room', hint: 'Open private room spectator' },
  { value: 'warn ', label: 'Warn a player', hint: 'Send a direct admin notice' },
  { value: 'ban ', label: 'Ban a player', hint: 'Restrict online access' },
  { value: 'kick ', label: 'Kick a player', hint: 'Remove from an active room' },
  { value: 'broadcast ', label: 'Broadcast', hint: 'Send a global announcement' },
  { value: 'happyhour on', label: 'Happy Hour', hint: 'Enable 2x ranking points' },
  { value: 'clear queue', label: 'Clear matchmaking queue', hint: 'Remove all queued players' },
]

export default function CommandPalette({ onExecute }: CommandPaletteProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const filtered = COMMANDS.filter((command) => {
    const search = query.trim().toLowerCase()
    return !search || command.value.toLowerCase().includes(search) || command.label.toLowerCase().includes(search)
  })

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((visible) => !visible)
      } else if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (!open) return
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }, [open])

  if (!open) return null
  const execute = (value: string) => {
    const command = query.trim() || value
    if (!command.trim()) return
    setOpen(false)
    setQuery('')
    void onExecute(command)
  }
  const chooseSuggestion = (value: string) => {
    if (!query.trim() || /\s$/.test(query)) {
      setQuery(value)
      inputRef.current?.focus()
      return
    }
    execute(query)
  }

  return (
    <div className="admin-palette-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setOpen(false)
    }}>
      <section className="admin-command-palette" role="dialog" aria-modal="true" aria-labelledby="admin-palette-title">
        <h2 id="admin-palette-title" className="admin-sr-only">Cyber command palette</h2>
        <div className="admin-palette-search">
          <span aria-hidden="true">CMD</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setSelected(0) }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setSelected((current) => Math.min(filtered.length - 1, current + 1))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setSelected((current) => Math.max(0, current - 1))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                const active = filtered[selected]
                if (query.trim() && !/\s$/.test(query)) execute(query)
                else if (active) chooseSuggestion(active.value)
              }
            }}
            placeholder="Type a command or search..."
            aria-label="Type a command or search"
            autoComplete="off"
          />
          <kbd>ESC</kbd>
        </div>
        <div className="admin-palette-list" role="listbox" aria-label="Available commands">
          {filtered.map((command, index) => (
            <button
              type="button"
              role="option"
              aria-selected={selected === index}
              className={selected === index ? 'is-selected' : ''}
              key={command.value}
              onMouseEnter={() => setSelected(index)}
              onClick={() => chooseSuggestion(command.value)}
            >
              <span><strong>{command.label}</strong><small>{command.hint}</small></span>
              <code>{command.value}</code>
            </button>
          ))}
          {!filtered.length && <p className="admin-palette-empty">No matching commands. Press Enter to run the text as a command.</p>}
        </div>
        <footer><span>UP / DOWN TO NAVIGATE</span><span>ENTER TO EXECUTE</span></footer>
      </section>
    </div>
  )
}
