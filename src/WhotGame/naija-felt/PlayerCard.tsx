import { useState } from 'react'
import PlayerAvatar from '../profile/PlayerAvatar'
import type { AvatarFrameId } from '../profile/cosmeticsCatalog'
import { WhotSuitGlyph } from './WhotCard'

export interface PlayerCardAchievement {
  id: string
  label: string
  tone?: 'gold' | 'mint' | 'ghost'
}

export interface PlayerCardProps {
  name: string
  rankLabel?: string
  subtitle?: string
  photoURL?: string | null
  avatarId?: string | null
  avatarStyle?: 'preset' | 'dicebear' | null
  frameId?: AvatarFrameId | string | null
  rating: number
  wins: number
  matchesPlayed: number
  winRateLabel: string
  achievements?: PlayerCardAchievement[]
  licenseFootLeft?: string
  licenseFootRight?: string
}

/**
 * PlayerCard — flippable 3D Whot player license card.
 * Front: real PlayerAvatar (Cloudinary photoURL -> dicebear/preset -> initial), rank corners, name band.
 * Back: stats grid, achievement chips, license footer.
 */
export default function PlayerCard({
  name,
  rankLabel = '01',
  subtitle = 'Suit of Stars',
  photoURL,
  avatarId = 'avatar_01',
  avatarStyle = 'preset',
  frameId = 'none',
  rating,
  wins,
  matchesPlayed,
  winRateLabel,
  achievements = [],
  licenseFootLeft = 'S1 · Lagos',
  licenseFootRight = '#NW-0001',
}: PlayerCardProps) {
  const [flipped, setFlipped] = useState(false)

  return (
    <div className="nf-pc-stage">
      <div className="nf-ghost-deck g1" aria-hidden="true" />
      <div className="nf-ghost-deck g2" aria-hidden="true" />

      <div
        className={`nf-flip3d ${flipped ? 'is-flipped' : ''}`}
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={`Player card for ${name}. ${flipped ? 'Showing stats back' : 'Showing front'}. Click or hover to flip.`}
        title="Click or hover to flip"
        onClick={() => setFlipped((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setFlipped((prev) => !prev)
          }
        }}
      >
        {/* Front Face */}
        <div className="nf-flip-face nf-flip-front">
          <span className="idx">{rankLabel}</span>
          <WhotSuitGlyph suit="star" className="starpip" />
          <div className="portrait-slot">
            <PlayerAvatar
              name={name}
              photoURL={photoURL}
              avatarId={avatarId}
              avatarStyle={avatarStyle}
              frameId={frameId}
            />
          </div>
          <div className="band">
            <div className="nm">{name}</div>
            <div className="rl">{subtitle}</div>
          </div>
          <span className="idx b">{rankLabel}</span>
          <div className="gloss" />
        </div>

        {/* Back Face */}
        <div className="nf-flip-face nf-flip-back">
          <div className="bk-gloss" />
          <div className="bk-head">
            <div className="k">Player license · back</div>
            <div className="t">The Stats</div>
          </div>
          <div className="bk-stats">
            <div className="s">
              <div className="n gold">{rating}</div>
              <div className="l">Rating</div>
            </div>
            <div className="s">
              <div className="n mint">{wins}</div>
              <div className="l">Wins</div>
            </div>
            <div className="s">
              <div className="n">{matchesPlayed}</div>
              <div className="l">Games</div>
            </div>
            <div className="s">
              <div className="n">{winRateLabel}</div>
              <div className="l">Win rate</div>
            </div>
          </div>
          <div className="bk-ach">
            {achievements.length > 0 ? (
              achievements.slice(0, 4).map((ach, idx) => (
                <span
                  key={ach.id}
                  className={`nf-tag ${ach.tone ?? (idx < 2 ? 'gold' : idx === 2 ? 'mint' : 'ghost')}`}
                >
                  {ach.label}
                </span>
              ))
            ) : (
              <span className="nf-tag ghost">Ranked ready</span>
            )}
          </div>
          <div className="bk-foot">
            <span>{licenseFootLeft}</span>
            <span>{licenseFootRight}</span>
          </div>
        </div>
      </div>

      <div className="nf-flip-hint nf-mono" style={{ fontSize: '8.5px', letterSpacing: '0.28em', color: 'var(--nf-faint)' }}>
        {flipped ? 'Back · tap or hover to flip' : 'Front · hover or tap to flip'}
      </div>
    </div>
  )
}
