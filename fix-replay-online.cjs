const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔧 Repairing MatchReplayPage.tsx and OnlineWhotGame.tsx...');

const cwd = process.cwd();

// ============================================================================
// 1. FIX MATCH REPLAY PAGE
// ============================================================================
const replayPath = path.join(cwd, 'src/WhotGame/replay/MatchReplayPage.tsx');
let replayCode = fs.readFileSync(replayPath, 'utf8');

// Strip out any broken or misplaced turnProbabilities declarations
replayCode = replayCode.replace(/const turnProbabilities = useMemo[\s\S]*?\n  \}, \[[^\]]*\]\);/g, '');
replayCode = replayCode.replace(/<EvalBar[^>]*\/>/g, '');

// Clean up unused React or duplicate imports
if (!replayCode.includes("import EvalBar")) {
  replayCode = "import EvalBar from '../multiplayer/EvalBar';\n" + replayCode;
}

// Inject turnProbabilities correctly inside MatchReplayPage using `index`
const targetTurnDeclaration = 'const currentTurn = turns[index]';
if (replayCode.includes(targetTurnDeclaration)) {
  replayCode = replayCode.replace(
    targetTurnDeclaration,
    `const currentTurn = turns[index];
  const turnProbabilities = useMemo(() => {
    if (!match?.players) return {};
    const probs: Record<string, number> = {};
    if (match.players.length === 0) return {};

    match.players.forEach((p) => {
      const count = currentTurn?.handsCountAfter?.[p.uid] ?? 5;
      probs[p.uid] = Math.max(1, (15 - count) * 8);
    });

    const sum = Object.values(probs).reduce((a, b) => a + b, 0);
    const finalProbs: Record<string, number> = {};
    Object.keys(probs).forEach((uid) => {
      finalProbs[uid] = Math.round((probs[uid] / Math.max(1, sum)) * 100);
    });
    return finalProbs;
  }, [match?.players, turns, index]);`
  );
}

// Place <EvalBar /> right before <div className="whot-replay-controls">
replayCode = replayCode.replace(
  '<div className="whot-replay-controls">',
  `<EvalBar probabilities={turnProbabilities} players={match?.players || []} turnNumber={index + 1} />\n        <div className="whot-replay-controls">`
);

fs.writeFileSync(replayPath, replayCode, 'utf8');
console.log('✔ MatchReplayPage.tsx repaired.');

// ============================================================================
// 2. FIX ONLINE WHOT GAME (Mount MatchSummaryModal properly)
// ============================================================================
const onlinePath = path.join(cwd, 'src/WhotGame/multiplayer/OnlineWhotGame.tsx');
let onlineCode = fs.readFileSync(onlinePath, 'utf8');

// Ensure import is present
if (!onlineCode.includes("import MatchSummaryModal")) {
  onlineCode = "import MatchSummaryModal from './MatchSummaryModal';\n" + onlineCode;
}

// Mount <MatchSummaryModal /> when winnerUid is truthy
if (!onlineCode.includes('<MatchSummaryModal')) {
  // Find winner banner modal backdrop
  onlineCode = onlineCode.replace(
    /<div className="whot-modal-backdrop">\s*<div className="whot-modal-card glass-panel">[\s\S]*?<\/div>\s*<\/div>/m,
    `<MatchSummaryModal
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
        />`
  );
}

fs.writeFileSync(onlinePath, onlineCode, 'utf8');
console.log('✔ OnlineWhotGame.tsx repaired.');

// ============================================================================
// 3. TEST BUILD & COMMIT
// ============================================================================
console.log('🔨 Running build check...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "fix(replay): resolve turnProbabilities scope and mount MatchSummaryModal in OnlineWhotGame"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('fix-replay-online.cjs')) fs.unlinkSync('fix-replay-online.cjs');
  if (fs.existsSync('setup-ui.cjs')) fs.unlinkSync('setup-ui.cjs');
  console.log('✅ ALL DONE! Deployed live to GitHub.');
} catch (err) {
  console.error('❌ Build failed:', err.message);
}
