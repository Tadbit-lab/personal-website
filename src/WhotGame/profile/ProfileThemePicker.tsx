import type { AvatarFrameId, CardBackId, TableThemeId } from './cosmeticsCatalog'
import { AVATAR_FRAMES, CARD_BACKS, TABLE_THEMES } from './cosmeticsCatalog'

type ThemeOption = { id: string; label: string; description: string }

function ChoiceGrid<T extends string>({
  label,
  options,
  value,
  onChange,
  previewClass,
}: {
  label: string
  options: readonly ThemeOption[]
  value: T
  onChange: (value: T) => void
  previewClass: string
}) {
  return (
    <fieldset className="profile-cosmetic-section">
      <legend>{label}</legend>
      <div className="profile-option-grid">
        {options.map((option) => (
          <button type="button" key={option.id} className={`profile-theme-option${value === option.id ? ' is-selected' : ''}`} onClick={() => onChange(option.id as T)} aria-pressed={value === option.id}>
            <span className={`profile-theme-preview ${previewClass} ${previewClass}-${option.id}`} aria-hidden="true" />
            <strong>{option.label}</strong><small>{option.description}</small>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function CardBackPicker({ value, onChange }: { value: CardBackId; onChange: (value: CardBackId) => void }) {
  return <ChoiceGrid label="Card back" options={CARD_BACKS} value={value} onChange={onChange} previewClass="card-back-preview" />
}

export function TableFeltPicker({ value, onChange }: { value: TableThemeId; onChange: (value: TableThemeId) => void }) {
  return <ChoiceGrid label="Table felt" options={TABLE_THEMES} value={value} onChange={onChange} previewClass="felt-preview" />
}

export function AvatarFramePicker({ value, onChange }: { value: AvatarFrameId; onChange: (value: AvatarFrameId) => void }) {
  return <ChoiceGrid label="Avatar frame" options={AVATAR_FRAMES} value={value} onChange={onChange} previewClass="frame-preview" />
}
