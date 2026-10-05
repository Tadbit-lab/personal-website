import { type MatchFoundPayload } from './GameSocket'
import VoiceChatUI from './VoiceChatUI'
import PlayerIdentityBadge from '../PlayerIdentityBadge'
import './multiplayer.css'

interface OnlineWhotGameProps {
  matchData: MatchFoundPayload
  localPlayerName: string
  localPlayerUid: string
  localPlayerIsAdmin: boolean
  onLeave: () => void
}

export default function OnlineWhotGame({ matchData, localPlayerName, localPlayerUid, localPlayerIsAdmin, onLeave }: OnlineWhotGameProps) {
  const players = matchData.players || []
  const otherPlayers = players.filter((p) => p.name !== localPlayerName)

  return (
    <div className="online-game-page">
      <div style={{ textAlign: 'center', maxWidth: 640, padding: '2rem', width: '100%' }}>
        <div
          style={{
            display: 'inline-block',
            background: 'linear-gradient(135deg, #10b981, #059669)',
            color: '#fff',
            fontWeight: 800,
            fontSize: '0.7rem',
            letterSpacing: '0.15em',
            padding: '4px 14px',
            borderRadius: 999,
            marginBottom: '1.5rem',
          }}
        >
          MULTIPLAYER ROOM ({players.length} PLAYERS)
        </div>

        <h1
          style={{
            fontSize: '2rem',
            fontWeight: 700,
            color: '#f8fafc',
            margin: '0 0 0.5rem',
          }}
        >
          Whot Match in Progress
        </h1>

        {/* Players lineup */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 20,
            margin: '2rem 0',
          }}
        >
          {players.map((p, idx) => {
            const isLocal = p.name === localPlayerName
            const avatarColor = isLocal
              ? 'linear-gradient(135deg, #10b981, #059669)'
              : idx % 2 === 0
              ? 'linear-gradient(135deg, #8b5cf6, #6d28d9)'
              : 'linear-gradient(135deg, #0ea5e9, #0284c7)'

            return (
              <div
                key={p.uid || idx}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  minWidth: 80,
                }}
              >
                <PlayerIdentityBadge
                  name={p.name}
                  isAdmin={localPlayerIsAdmin && (p.uid === localPlayerUid || isLocal)}
                  className="online-player-identity"
                  avatarStyle={{ background: avatarColor }}
                  suffix={isLocal ? '(You)' : undefined}
                />
                {p.isHost && (
                  <span
                    style={{
                      fontSize: '0.65rem',
                      fontWeight: 800,
                      color: '#fbbf24',
                      background: 'rgba(251, 191, 36, 0.15)',
                      padding: '1px 6px',
                      borderRadius: 4,
                      marginTop: 4,
                    }}
                  >
                    HOST
                  </span>
                )}
              </div>
            )
          })}
        </div>

        <p style={{ color: '#64748b', fontSize: '0.85rem', lineHeight: 1.6 }}>
          Room ID: <code style={{ color: '#10b981' }}>{matchData.roomId}</code>
          {matchData.settings && <><br />{matchData.settings.startingHandSize} starting cards · {matchData.settings.decks} {matchData.settings.decks === 1 ? 'deck' : 'decks'}</>}
        </p>

        <div className="online-deal-table">
          <div className="online-table-meta"><span>MARKET · {matchData.marketCount ?? '—'}</span><span>DISCARD</span></div>
          <div className="online-discard-card">{matchData.discardTop?.label || 'WHOT'}</div>
          <h2>Your hand <span>{matchData.hand?.length ?? 0} cards</span></h2>
          <div className="online-card-hand">
            {matchData.hand?.map((card) => (
              <div className="online-hand-card" key={card.id}>
                <span>{card.suit.toUpperCase()}</span><strong>{card.label}</strong>
              </div>
            ))}
          </div>
        </div>

        <button type="button" className="mm-btn-cancel" style={{ maxWidth: 320, margin: '0 auto' }} onClick={onLeave}>
          Leave Match
        </button>

        {/* Voice chat UI floats in corner */}
        <VoiceChatUI
          roomId={matchData.roomId}
          isInitiator={matchData.startsFirst || (otherPlayers.length > 0 && matchData.players[0]?.name === localPlayerName)}
        />
      </div>
    </div>
  )
}
