import type { AchievementId } from './cosmeticsCatalog'
import { ACHIEVEMENTS } from './cosmeticsCatalog'
import { AchievementBadgeMark } from './CosmeticIcon'

export default function ProfileShowcase({
  unlockedIds,
  selectedIds,
  onToggle,
}: {
  unlockedIds: string[]
  selectedIds: string[]
  onToggle: (id: AchievementId) => void
}) {
  const unlocked = ACHIEVEMENTS.filter((achievement) => unlockedIds.includes(achievement.id))
  return (
    <section className="profile-cosmetic-section" aria-labelledby="profile-showcase-heading">
      <div className="profile-showcase-heading">
        <div><h2 id="profile-showcase-heading">Achievement showcase</h2><p className="profile-section-copy">Pin up to three earned marks for other players to see.</p></div>
        <span>{selectedIds.length}/3 pinned</span>
      </div>
      {unlocked.length === 0
        ? <p className="profile-empty-state">Your first achievement will appear here after a ranked online match.</p>
        : <div className="profile-option-grid profile-achievement-grid">
          {unlocked.map((achievement) => {
            const selected = selectedIds.includes(achievement.id)
            const disabled = !selected && selectedIds.length >= 3
            return (
              <button type="button" key={achievement.id} className={`profile-option profile-achievement${selected ? ' is-selected' : ''}`} onClick={() => onToggle(achievement.id)} aria-pressed={selected} disabled={disabled}>
                <span className="profile-option-mark"><AchievementBadgeMark achievementId={achievement.id} /></span>
                <strong>{achievement.label}</strong><small>{achievement.description}</small>
                <span className="profile-pin-status">{selected ? 'Pinned' : 'Pin to showcase'}</span>
              </button>
            )
          })}
        </div>}
    </section>
  )
}
