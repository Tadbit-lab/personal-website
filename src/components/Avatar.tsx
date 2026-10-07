import PlayerAvatar from '../WhotGame/profile/PlayerAvatar'
import type { AvatarFrameId } from '../WhotGame/profile/cosmeticsCatalog'

interface AvatarProps {
  name: string
  avatarId?: string | null
  photoURL?: string | null
  frameId?: AvatarFrameId | string | null
  className?: string
}

export default function Avatar({ name, avatarId, photoURL, frameId, className = '' }: AvatarProps) {
  return (
    <span className={`shared-avatar ${className}`.trim()}>
      <PlayerAvatar name={name} avatarId={avatarId} photoURL={photoURL} avatarStyle={photoURL ? 'dicebear' : 'preset'} frameId={frameId} />
    </span>
  )
}
