import { type MatchFoundPayload } from './GameSocket'
import VoiceChatUI from './VoiceChatUI'
import './multiplayer.css'

interface OnlineWhotGameProps {
  matchData: MatchFoundPayload
  localPlayerName: string
}

export default function OnlineWhotGame({ matchData, localPlayerName }: OnlineWhotGameProps) {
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
                <div
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: '50%',
                    background: avatarColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.4rem',
                    fontWeight: 800,
                    color: '#fff',
                    marginBottom: 8,
                    boxShadow: isLocal
                      ? '0 0 0 3px rgba(16,185,129,0.35)'
                      : '0 0 0 3px rgba(255,255,255,0.1)',
                  }}
                >
                  {p.name.charAt(0).toUpperCase()}
                </div>
                <span
                  style={{
                    color: '#f8fafc',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    maxWidth: 100,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {p.name} {isLocal && '(You)'}
                </span>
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
          <br />
          Full real-time gameplay loop sync with server connected.
        </p>

        {/* Voice chat UI floats in corner */}
        <VoiceChatUI
          roomId={matchData.roomId}
          isInitiator={matchData.startsFirst || (otherPlayers.length > 0 && matchData.players[0]?.name === localPlayerName)}
        />
      </div>
    </div>
  )
}
