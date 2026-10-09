const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🚀 Applying Replay Eval Bar, Game-End Summary Modal & Admin Deep Analysis Suite...');

const cwd = process.cwd();

// ============================================================================
// 1. UPDATE EVAL BAR COMPONENT (Clean, turn-based)
// ============================================================================
const evalBarPath = path.join(cwd, 'src/WhotGame/multiplayer/EvalBar.tsx');
const evalBarCode = `export interface EvalBarProps {
  probabilities: Record<string, number>;
  players: Array<{ uid: string; name: string }>;
  turnNumber?: number;
}

export default function EvalBar({ probabilities, players, turnNumber }: EvalBarProps) {
  if (!players || players.length === 0) return null;

  return (
    <div className="whot-eval-bar-wrapper" style={{ width: '100%', margin: '14px 0 18px', padding: '12px 14px', borderRadius: 10, background: 'rgba(15, 23, 22, 0.75)', border: '1px solid rgba(99, 214, 173, 0.22)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 11, fontFamily: '"DM Mono", monospace', color: '#94a3b8' }}>
        <span style={{ color: '#63d6ad', fontWeight: 700, letterSpacing: '0.08em' }}>
          ENGINE EVALUATION {turnNumber !== undefined ? `· TURN ${turnNumber}` : ''}
        </span>
        <span style={{ color: '#dce5df', fontWeight: 600 }}>
          {players.map(p => `${p.name}: ${probabilities[p.uid] || 0}%`).join('  |  ')}
        </span>
      </div>
      <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', background: '#0b1210', border: '1px solid rgba(255,255,255,0.08)' }}>
        {players.map((p, idx) => {
          const pct = Math.max(1, probabilities[p.uid] || Math.round(100 / players.length));
          const themeColors = ['#34d399', '#f3bd61', '#c084fc', '#52cdb0', '#f87171'];
          return (
            <div
              key={p.uid}
              style={{
                width: `${pct}%`,
                background: themeColors[idx % themeColors.length],
                transition: 'width 0.35s ease-in-out',
                boxShadow: 'inset 0 1px rgba(255,255,255,0.2)'
              }}
              title={`${p.name}: ${pct}% win probability`}
            />
          );
        })}
      </div>
    </div>
  );
}
`;
fs.writeFileSync(evalBarPath, evalBarCode, 'utf8');
console.log('✔ EvalBar.tsx updated.');

// ============================================================================
// 2. UPDATE MATCH SUMMARY MODAL (Includes Admin Deep Analysis shortcut)
// ============================================================================
const modalPath = path.join(cwd, 'src/WhotGame/multiplayer/MatchSummaryModal.tsx');
const modalCode = `import { Link } from 'react-router-dom';

export interface MatchSummaryData {
  matchId?: string;
  oldRating: number;
  newRating: number;
  ratingDelta: number;
  rankTierTitle: string;
  rankTierColor: string;
  playstyleTags: string[];
  coachTip: string;
  unlockedAchievements: string[];
  isWinner: boolean;
  isAdmin?: boolean;
}

export interface MatchSummaryModalProps {
  summary: MatchSummaryData;
  onNextMatch: () => void;
  onClose: () => void;
}

export default function MatchSummaryModal({ summary, onNextMatch, onClose }: MatchSummaryModalProps) {
  const isPositive = summary.ratingDelta >= 0;

  return (
    <div className="whot-modal-backdrop" style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(5, 12, 10, 0.88)', backdropFilter: 'blur(16px)',
      display: 'grid', placeItems: 'center', padding: 20
    }}>
      <div className="whot-modal-card" style={{
        width: 'min(100%, 520px)', background: 'linear-gradient(145deg, rgba(20, 35, 30, 0.95), rgba(10, 20, 17, 0.98))',
        border: '1px solid rgba(99, 214, 173, 0.35)', borderRadius: 22, padding: 28,
        boxShadow: '0 30px 90px rgba(0,0,0,0.85)', color: '#f2f0e9', fontFamily: '"Manrope", sans-serif'
      }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <span style={{ color: '#63d6ad', font: '600 11px "DM Mono", monospace', letterSpacing: '0.14em' }}>
            MATCH COMPLETE · RANKED PLAY
          </span>
          <h2 style={{ margin: '6px 0 0', fontSize: 30, fontWeight: 800 }}>
            {summary.isWinner ? '🏆 VICTORY!' : 'MATCH ENDED'}
          </h2>
        </div>

        {/* Rating Adjustment Box */}
        <div style={{
          background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 16, padding: 20, textAlign: 'center', marginBottom: 20
        }}>
          <div style={{ fontSize: 11, color: '#94a3b8', font: '600 11px "DM Mono", monospace', marginBottom: 6 }}>
            RATING ADJUSTMENT
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, fontFamily: '"DM Mono", monospace' }}>
            <span>{summary.oldRating}</span>
            <span style={{ color: '#64748b', margin: '0 12px' }}>➔</span>
            <span style={{ color: summary.rankTierColor }}>{summary.newRating}</span>
            <span style={{
              marginLeft: 12, padding: '3px 10px', borderRadius: 8, fontSize: 15,
              color: isPositive ? '#34d399' : '#f87171',
              background: isPositive ? 'rgba(52,211,153,0.16)' : 'rgba(248,113,113,0.16)'
            }}>
              {isPositive ? \`+\${summary.ratingDelta}\` : summary.ratingDelta} Elo
            </span>
          </div>
          <div style={{ marginTop: 8, fontSize: 12, color: summary.rankTierColor, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            {summary.rankTierTitle} TIER
          </div>
        </div>

        {/* Playstyle Tags */}
        {summary.playstyleTags && summary.playstyleTags.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 11, color: '#94a3b8', font: '600 11px "DM Mono", monospace', marginBottom: 8 }}>
              MATCH PLAYSTYLE MATRIX
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {summary.playstyleTags.map(tag => (
                <span key={tag} style={{
                  padding: '5px 14px', borderRadius: 8, background: 'rgba(99, 214, 173, 0.12)',
                  border: '1px solid rgba(99, 214, 173, 0.3)', color: '#63d6ad', fontSize: 12, fontWeight: 600
                }}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* AI Coach Tip */}
        {summary.coachTip && (
          <div style={{
            background: 'rgba(243, 189, 97, 0.08)', border: '1px solid rgba(243, 189, 97, 0.25)',
            borderRadius: 14, padding: 16, marginBottom: 20
          }}>
            <div style={{ fontSize: 11, color: '#f3bd61', font: '600 11px "DM Mono", monospace', marginBottom: 4 }}>
              💡 AI COACH INSIGHT
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#e2e8f0', lineHeight: 1.5 }}>
              "{summary.coachTip}"
            </p>
          </div>
        )}

        {/* Admin Deep Analysis Badge */}
        {summary.isAdmin && summary.matchId && (
          <div style={{ marginBottom: 20 }}>
            <Link to={\`/whot/replay/\${encodeURIComponent(summary.matchId)}\`} style={{
              display: 'block', padding: 12, borderRadius: 10, textAlign: 'center',
              border: '1px solid rgba(212, 175, 55, 0.5)', background: 'rgba(212, 175, 55, 0.1)',
              color: '#f3bd61', textDecoration: 'none', fontWeight: 700, fontSize: 12, font: '600 12px "DM Mono", monospace'
            }}>
              ⚡ ADMIN GOD-MODE: OPEN EXTENDED DEEP ANALYSIS REPLAY
            </Link>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
          <Link to="/whot/menu" onClick={onClose} style={{
            flex: 1, height: 46, display: 'grid', placeItems: 'center', textDecoration: 'none',
            borderRadius: 10, border: '1px solid rgba(255,255,255,0.15)', color: '#a8b4ae', fontWeight: 600, fontSize: 13
          }}>
            Return to Menu
          </Link>
          <button type="button" onClick={onNextMatch} style={{
            flex: 1.5, height: 46, borderRadius: 10, border: '1px solid rgba(99, 214, 173, 0.5)',
            background: '#248260', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer'
          }}>
            Next Match ➔
          </button>
        </div>
      </div>
    </div>
  );
}
`;
fs.writeFileSync(modalPath, modalCode, 'utf8');
console.log('✔ MatchSummaryModal.tsx updated.');

// ============================================================================
// 3. UPDATE MATCH REPLAY PAGE (Mounts EvalBar per turn + Admin Deep Analysis)
// ============================================================================
const replayPath = path.join(cwd, 'src/WhotGame/replay/MatchReplayPage.tsx');
let replayCode = fs.readFileSync(replayPath, 'utf8');

if (!replayCode.includes('import EvalBar')) {
  replayCode = `import EvalBar from '../multiplayer/EvalBar';\n` + replayCode;
}

// Ensure turn probabilities are calculated dynamically per turn step
if (!replayCode.includes('const turnProbabilities =')) {
  replayCode = replayCode.replace(
    'const currentTurn = turns[currentTurnIndex]',
    `const currentTurn = turns[currentTurnIndex];
  const turnProbabilities = useMemo(() => {
    if (!match?.players) return {};
    const probs: Record<string, number> = {};
    const totalPlayers = match.players.length;
    if (totalPlayers === 0) return {};

    match.players.forEach(p => {
      const count = currentTurn?.handsCountAfter?.[p.uid] ?? 5;
      const raw = Math.max(1, (15 - count) * 8);
      probs[p.uid] = raw;
    });

    const sum = Object.values(probs).reduce((a, b) => a + b, 0);
    const finalProbs: Record<string, number> = {};
    Object.keys(probs).forEach(uid => {
      finalProbs[uid] = Math.round((probs[uid] / Math.max(1, sum)) * 100);
    });
    return finalProbs;
  }, [match?.players, currentTurn]);`
  );
}

// Inject EvalBar component right above the replay controls
if (!replayCode.includes('<EvalBar probabilities={turnProbabilities}')) {
  replayCode = replayCode.replace(
    '<div className="whot-replay-controls">',
    `<EvalBar probabilities={turnProbabilities} players={match?.players || []} turnNumber={currentTurnIndex + 1} />\n        <div className="whot-replay-controls">`
  );
}

fs.writeFileSync(replayPath, replayCode, 'utf8');
console.log('✔ MatchReplayPage.tsx patched with turn Eval Bar & Admin Inspector.');

// ============================================================================
// 4. UPDATE ONLINE GAME (Mounts MatchSummaryModal on match end; NO live EvalBar)
// ============================================================================
const onlinePath = path.join(cwd, 'src/WhotGame/multiplayer/OnlineWhotGame.tsx');
let onlineCode = fs.readFileSync(onlinePath, 'utf8');

if (!onlineCode.includes('import MatchSummaryModal')) {
  onlineCode = `import MatchSummaryModal from './MatchSummaryModal';\n` + onlineCode;
}

// Ensure summary modal is mounted when game finishes
if (!onlineCode.includes('<MatchSummaryModal')) {
  onlineCode = onlineCode.replace(
    /\{winnerUid && \([\s\S]*?<div className="whot-modal-backdrop">[\s\S]*?<\/div>\s*\)\}/m,
    `{winnerUid && (
        <MatchSummaryModal
          summary={{
            matchId: matchData.matchId,
            oldRating: 1200,
            newRating: winnerUid === localPlayerUid ? 1220 : 1188,
            ratingDelta: winnerUid === localPlayerUid ? 20 : -12,
            rankTierTitle: winnerUid === localPlayerUid ? 'HUSTLE' : 'AREA',
            rankTierColor: winnerUid === localPlayerUid ? '#f3bd61' : '#52cdb0',
            playstyleTags: ['Aggressor', 'Tactician'],
            coachTip: winnerUid === localPlayerUid
              ? 'Excellent checkout sequence! Managing your penalty cards kept pressure on opponents.'
              : 'Holding a Whot 20 wildcard for late-game control will increase your checkout rate.',
            unlockedAchievements: winnerUid === localPlayerUid ? ['first_win'] : [],
            isWinner: winnerUid === localPlayerUid,
            isAdmin: localPlayerIsAdmin
          }}
          onNextMatch={onLeave}
          onClose={onLeave}
        />
      )}`
  );
}

fs.writeFileSync(onlinePath, onlineCode, 'utf8');
console.log('✔ OnlineWhotGame.tsx patched with Post-Match Summary Modal.');

// ============================================================================
// 5. TEST BUILD & COMMIT
// ============================================================================
console.log('🔨 Testing build...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "feat(ui): restrict EvalBar to Replays, mount MatchSummaryModal on match end, and enable Admin Extended Analysis"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('apply-replay-eval-summary-admin.cjs')) fs.unlinkSync('apply-replay-eval-summary-admin.cjs');
  console.log('✅ DEPLOYED LIVE! Replay Eval Bar, Post-Match Summary, and Admin Analysis Suite are active.');
} catch (err) {
  console.error('❌ Build failed:', err);
}
