import type { PersonalityBadgeId } from './cosmeticsCatalog'
import { PERSONALITY_BADGES } from './cosmeticsCatalog'
import { PersonalityBadgeMark } from './CosmeticIcon'

export default function ProfileBadgePicker({
  selected,
  onSelect,
}: {
  selected: PersonalityBadgeId | null
  onSelect: (badge: PersonalityBadgeId | null) => void
}) {
  return (
    <fieldset className="profile-cosmetic-section">
      <legend>Personality badge</legend>
      <p className="profile-section-copy">Choose the monochrome mark shown beside your gamertag.</p>
      <div className="profile-option-grid profile-badge-grid">
        <button type="button" className={`profile-option${selected === null ? ' is-selected' : ''}`} onClick={() => onSelect(null)} aria-pressed={selected === null}>
          <span className="profile-option-mark">—</span><strong>None</strong><small>Keep it clean</small>
        </button>
        {PERSONALITY_BADGES.map((badge) => (
          <button type="button" key={badge.id} className={`profile-option${selected === badge.id ? ' is-selected' : ''}`} onClick={() => onSelect(badge.id)} aria-pressed={selected === badge.id}>
            <span className="profile-option-mark"><PersonalityBadgeMark badgeId={badge.id} /></span>
            <strong>{badge.label}</strong><small>{badge.description}</small>
          </button>
        ))}
      </div>
    </fieldset>
  )
}
