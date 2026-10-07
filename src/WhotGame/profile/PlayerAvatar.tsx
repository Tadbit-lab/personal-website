import { useEffect, useState } from 'react'
import { presetAvatarUrl, dicebearAvatarUrl } from './cosmeticsCatalog'
import type { AvatarFrameId } from './cosmeticsCatalog'

interface PlayerAvatarProps {
  name: string
  avatarId?: string | null
  avatarStyle?: 'preset' | 'dicebear' | null
  photoURL?: string | null
  frameId?: AvatarFrameId | string | null
}

export default function PlayerAvatar({
  name,
  avatarId = 'avatar_01',
  avatarStyle = 'preset',
  photoURL,
  frameId = 'none',
}: PlayerAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false)
  const imageURL = photoURL || (avatarStyle === 'dicebear'
    ? dicebearAvatarUrl(name)
    : presetAvatarUrl(avatarId || 'avatar_01'))

  useEffect(() => setImageFailed(false), [imageURL])

  return (
    <span className={`player-avatar-frame is-${frameId || 'none'}`} aria-hidden="true">
      {!imageFailed
        ? <img className="player-avatar-image" src={imageURL} alt="" onError={() => setImageFailed(true)} />
        : <span className="player-avatar-fallback">{name.trim().charAt(0).toUpperCase() || '?'}</span>}
    </span>
  )
}
