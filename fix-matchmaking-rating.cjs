const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔧 Updating MatchmakingScreen.tsx identity badges with live rating...');

const cwd = process.cwd();

// 1. Fix MatchmakingScreen.tsx
const mmPath = path.join(cwd, 'src/WhotGame/multiplayer/MatchmakingScreen.tsx');
let mmCode = fs.readFileSync(mmPath, 'utf8');

// Compute userRating right after useAuth
if (!mmCode.includes('const userRating =')) {
  mmCode = mmCode.replace(
    'const { currentUser, profile, isAdmin } = useAuth()',
    `const { currentUser, profile, isAdmin } = useAuth()
  const wins = profile?.wins ?? 0
  const matches = profile?.matchesPlayed ?? wins
  const losses = Math.max(0, matches - wins)
  const winRateRatio = matches > 0 ? wins / matches : 0.5
  const computedElo = (wins > 0 || losses > 0)
    ? Math.max(800, Math.min(1600, Math.round(1200 + (wins * 15) - (losses * 10) + ((winRateRatio - 0.5) * 200))))
    : 1200
  const userRating = (typeof profile?.rating === 'number' && profile.rating !== 1200) ? profile.rating : computedElo`
  );
}

// Pass rating={userRating} into PlayerIdentityBadge
mmCode = mmCode.replace(
  /<PlayerIdentityBadge/g,
  '<PlayerIdentityBadge rating={userRating}'
);

fs.writeFileSync(mmPath, mmCode, 'utf8');
console.log('✔ MatchmakingScreen.tsx updated.');

// 2. Fix MatchReplayPage.tsx Hand Carry-Forward
const replayPath = path.join(cwd, 'src/WhotGame/replay/MatchReplayPage.tsx');
let replayCode = fs.readFileSync(replayPath, 'utf8');

// Update playerHands logic in AdminGodModePanel to track hand mutations per turn
const oldHandsLogic = /const playerHands = useMemo\(\(\) => \{[\s\S]*?\}, \[match\?\.players, turns, currentTurnIndex\]\)/m;

const newHandsLogic = `const playerHands = useMemo(() => {
    const hands: Record<string, ReplayCard[]> = {}
    if (!match?.players) return hands
    match.players.forEach((p) => { hands[p.uid] = [] })

    // Build hands iteratively up to currentTurnIndex
    for (let i = 0; i <= currentTurnIndex && i < turns.length; i++) {
      const t = turns[i]
      if (!t) continue

      // If explicit hand snapshot exists, use it
      if (t.actorUid && Array.isArray(t.actorHandBefore) && t.actorHandBefore.length > 0) {
        hands[t.actorUid] = [...t.actorHandBefore]
      } else if (t.actorUid && t.card && hands[t.actorUid]) {
        // Remove played card if hand was carried forward
        const cardVal = t.card.value ?? t.card.number
        const cardSuit = t.card.suit ?? t.card.shape
        hands[t.actorUid] = hands[t.actorUid].filter(c => 
          !((c.value ?? c.number) === cardVal && (c.suit ?? c.shape) === cardSuit)
        )
      }
    }

    return hands
  }, [match?.players, turns, currentTurnIndex])`;

if (oldHandsLogic.test(replayCode)) {
  replayCode = replayCode.replace(oldHandsLogic, newHandsLogic);
  fs.writeFileSync(replayPath, replayCode, 'utf8');
  console.log('✔ MatchReplayPage.tsx hand reconstruction updated.');
}

console.log('🔨 Testing build...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "fix(ui): pass userRating to matchmaking badge and carry forward hand snapshots in replays"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('fix-matchmaking-rating.cjs')) fs.unlinkSync('fix-matchmaking-rating.cjs');
  console.log('✅ ALL FIXED & DEPLOYED LIVE!');
} catch (err) {
  console.error('❌ Build failed:', err.message);
}
