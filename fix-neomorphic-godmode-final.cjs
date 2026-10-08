const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🚀 Restoring clean baseline and applying Neomorphic Dark-Glass God-Mode Panel...');

const frontendDir = process.cwd();
const replayPath = path.join(frontendDir, 'src/WhotGame/replay/MatchReplayPage.tsx');

// 1. Reset file to clean git HEAD
try {
  execSync('git checkout HEAD -- src/WhotGame/replay/MatchReplayPage.tsx', { cwd: frontendDir });
  console.log('✔ Reset MatchReplayPage.tsx to clean git baseline.');
} catch (e) {
  console.warn('Git checkout notice:', e.message);
}

let code = fs.readFileSync(replayPath, 'utf8');

// 2. Strip any old/partial AdminGodModePanel blocks completely using clean string boundaries
const codeLines = code.split('\n');
const cleanLines = [];
let insidePanel = false;

for (let i = 0; i < codeLines.length; i++) {
  const line = codeLines[i];
  if (line.includes('ADMIN GOD-MODE') || line.includes('interface AdminGodModePanelProps') || (line.includes('function AdminGodModePanel') && !line.includes('export default'))) {
    insidePanel = true;
  }
  if (!insidePanel && !line.includes('<AdminGodModePanel')) {
    cleanLines.push(line);
  }
  if (insidePanel && line.trim() === '}' && (i + 1 >= codeLines.length || codeLines[i + 1].includes('export default') || codeLines[i + 1].includes('interface') || codeLines[i + 1].includes('function'))) {
    insidePanel = false;
  }
}

code = cleanLines.join('\n');

// 3. Multi-admin email recognition check
const oldAuth = 'const { currentUser, isAdmin } = useAuth()';
const newAuth = `const { currentUser, isAdmin: authIsAdmin } = useAuth()
  const adminEmails = [(import.meta.env.VITE_ADMIN_EMAIL || '').toLowerCase(), 'vironrazia01@gmail.com', 'oluwatonilobailesanmi0001@gmail.com']
  const isAdmin = authIsAdmin || Boolean(currentUser?.email && adminEmails.includes(currentUser.email.toLowerCase()))`;

if (code.includes(oldAuth)) {
  code = code.replace(oldAuth, newAuth);
}

// 4. Site-Native Neomorphic Glass & Gold AdminGodModePanel
const panelComponent = `
/* --- ADMIN GOD-MODE: OMNISCIENT HAND REVEAL & DIAGNOSTIC SUITE (SITE-NATIVE GLASS) --- */
interface AdminGodModePanelProps {
  match: ReplayMatch | null
  turns?: ReplayTurn[]
  currentTurnIndex: number
  evaluatedTurns: EvaluatedTurn[]
  reports: PlayerAnalysis[]
}

function AdminGodModePanel({
  match,
  turns = [],
  currentTurnIndex,
  evaluatedTurns,
  reports,
}: AdminGodModePanelProps) {
  if (!match) return null
  const [downloadMsg, setDownloadMsg] = useState('')

  const currentTurn = turns[currentTurnIndex]
  const activeActorUid = currentTurn?.actorUid

  // 100% Client-Side Hand Reconstruction (0 Firestore Reads)
  const playerHands = useMemo(() => {
    const hands: Record<string, ReplayCard[]> = {}
    if (match.players) {
      match.players.forEach((p) => { hands[p.uid] = [] })
    }

    const activeTurns = turns.slice(0, currentTurnIndex + 1)
    activeTurns.forEach((t) => {
      if (!t.actorUid) return
      if (Array.isArray(t.actorHandBefore) && t.actorHandBefore.length > 0) {
        hands[t.actorUid] = t.actorHandBefore
      }
    })

    return hands
  }, [match?.players, turns, currentTurnIndex])

  const anomalies = evaluatedTurns.filter((t) => t.grade === 'blunder' || (t.penaltyAmount && t.penaltyAmount > 3))

  const exportJSON = () => {
    const payload = {
      matchId: match.id,
      roomId: match.roomId,
      exportedAt: new Date().toISOString(),
      winner: match.winnerUid,
      players: match.players,
      reports,
      turns: evaluatedTurns,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = "admin-analysis-" + match.id + ".json"
    a.click()
    setDownloadMsg('Match analysis JSON exported.')
  }

  return (
    <section className="whot-replay-analysis" style={{ marginTop: '22px', border: '1px solid rgba(212, 175, 55, 0.35)', background: '#151b19', boxShadow: '8px 8px 18px #0b0e0d, -8px -8px 18px #1f2624' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '13px', borderBottom: '1px solid rgba(148, 163, 184, 0.12)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E8C872" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 6px rgba(212, 175, 55, 0.4))' }}>
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <div>
            <span style={{ color: '#E8C872', font: '700 9px/1.2 "DM Mono", monospace', letterSpacing: '.12em', textTransform: 'uppercase', display: 'block' }}>
              ADMIN GOD-MODE · OMNISCIENT VIEW
            </span>
            <h2 style={{ margin: '2px 0 0', color: '#e7eee9', fontSize: '14px', fontWeight: 800 }}>
              All-Seat Hand Reveal (Turn {currentTurnIndex + 1})
            </h2>
          </div>
        </div>

        <button
          type="button"
          className="admin-refresh-btn"
          onClick={exportJSON}
          style={{ border: '1px solid rgba(212, 175, 55, 0.4)', color: '#E8C872', background: 'rgba(212, 175, 55, 0.08)' }}
        >
          Export Analysis JSON
        </button>
      </header>

      <div style={{ padding: '12px' }}>
        {/* ALL SEATS HAND TRAY */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px', marginBottom: '12px' }}>
          {match.players.map((p, idx) => {
            const hand = playerHands[p.uid] || []
            const isActor = p.uid === activeActorUid
            const isWinner = p.uid === match.winnerUid

            return (
              <div
                key={p.uid}
                style={{
                  padding: '12px',
                  borderRadius: '7px',
                  background: '#171d1c',
                  border: isWinner
                    ? '1px solid rgba(212, 175, 55, 0.6)'
                    : isActor
                    ? '1px solid rgba(117, 209, 173, 0.5)'
                    : '1px solid rgba(148, 163, 184, 0.12)',
                  boxShadow: isWinner
                    ? 'inset 3px 0 #d4af37, 0 4px 12px rgba(0,0,0,0.35)'
                    : isActor
                    ? 'inset 2px 0 #75d1ad, 0 4px 10px rgba(0,0,0,0.25)'
                    : 'none',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontWeight: 700, color: isWinner ? '#E8C872' : '#e3ebe6', fontSize: '12px' }}>
                    SEAT {idx + 1} · <strong style={{ color: isWinner ? '#E8C872' : '#f4f4ed', fontWeight: 800 }}>{p.name}</strong> {isWinner ? '👑 (WINNER)' : ''}
                  </span>
                  <span style={{ fontSize: '10px', fontFamily: '"DM Mono", monospace', color: isWinner ? '#E8C872' : '#819087' }}>
                    {currentTurn?.handsCountAfter?.[p.uid] ?? hand.length} CARDS
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', minHeight: '48px', alignItems: 'center' }}>
                  {hand.length > 0 ? (
                    hand.map((c, i) => {
                      const whotCard = toCard(c)
                      return whotCard ? (
                        <Card key={i} card={whotCard} isPlayable={false} className="whot-replay-card" />
                      ) : (
                        <span key={i} style={{ padding: '3px 7px', background: '#101414', border: '1px solid rgba(148,163,184,0.14)', borderRadius: '4px', fontSize: '10px', fontFamily: '"DM Mono", monospace', color: '#cbd5d1' }}>
                          {c.shape || 'card'} {c.number || ''}
                        </span>
                      )
                    })
                  ) : (
                    <span style={{ fontSize: '10px', color: '#78857e', fontFamily: '"DM Mono", monospace' }}>
                      {isActor ? 'Card snapshot loading for action...' : 'Public card count active'}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* ANOMALY FLAGS */}
        {anomalies.length > 0 && (
          <div style={{ background: 'rgba(240, 120, 120, 0.08)', border: '1px solid rgba(240, 120, 120, 0.3)', padding: '8px 12px', borderRadius: '6px', color: '#f0a0a0', fontSize: '11px', fontFamily: '"DM Mono", monospace' }}>
            <strong style={{ color: '#f0a0a0' }}>Tactical Anomaly Flags ({anomalies.length}):</strong> Decision shifts on turns {anomalies.map((a) => a.turnNumber).join(', ')}.
          </div>
        )}

        {downloadMsg && <p style={{ fontSize: '10px', color: '#8cdbba', marginTop: '8px', margin: 0, fontFamily: '"DM Mono", monospace' }}>{downloadMsg}</p>}
      </div>
    </section>
  )
}
`

// Inject single component definition right before export default function MatchReplayPage
code = code.replace('export default function MatchReplayPage() {', panelComponent + '\nexport default function MatchReplayPage() {')

// Inject JSX call ONCE right above {!isAdmin && viewerReport
const targetJsx = '{!isAdmin && viewerReport && <section className="whot-replay-player-summary"'
const replacementJsx = `{isAdmin && match && (
          <AdminGodModePanel match={match} turns={turns} currentTurnIndex={index} evaluatedTurns={evaluatedTurns} reports={reports} />
        )}
        ` + targetJsx

code = code.replace(targetJsx, replacementJsx)

fs.writeFileSync(replayPath, code)
console.log('✔ Patched MatchReplayPage.tsx cleanly with Neomorphic Gold AdminGodModePanel.')

// Test Build
try {
  console.log('🔨 Testing build...')
  execSync('npm run build', { cwd: frontendDir, stdio: 'inherit' })
  console.log('🎉 BUILD PASSED CLEANLY WITH ZERO ERRORS!')
} catch (e) {
  console.error('❌ Build failed!')
  process.exit(1)
}
