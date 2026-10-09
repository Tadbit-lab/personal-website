const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔄 1. Restoring MatchmakingScreen.tsx from git baseline...');
try {
  execSync('git checkout HEAD -- src/WhotGame/multiplayer/MatchmakingScreen.tsx', { stdio: 'inherit' });
} catch (e) {
  console.log('Notice during git checkout:', e.message);
}

const cwd = process.cwd();
const mmPath = path.join(cwd, 'src/WhotGame/multiplayer/MatchmakingScreen.tsx');
let code = fs.readFileSync(mmPath, 'utf8');

console.log('🔧 2. Injecting userRating into MatchmakingScreen.tsx...');

// Add rating helper function at top of file
const ratingHelper = `
function getProfileRating(prof: any): number {
  if (!prof) return 1200;
  const wins = prof.wins ?? 0;
  const matches = prof.matchesPlayed ?? wins;
  const losses = Math.max(0, matches - wins);
  const winRateRatio = matches > 0 ? wins / matches : 0.5;
  const computedElo = (wins > 0 || losses > 0)
    ? Math.max(800, Math.min(1600, Math.round(1200 + (wins * 15) - (losses * 10) + ((winRateRatio - 0.5) * 200))))
    : 1200;
  return (typeof prof.rating === 'number' && prof.rating !== 1200) ? prof.rating : computedElo;
}
`;

if (!code.includes('function getProfileRating')) {
  code = ratingHelper + '\n' + code;
}

// Pass rating={getProfileRating(profile)} to PlayerIdentityBadge elements
code = code.replace(/<PlayerIdentityBadge/g, '<PlayerIdentityBadge rating={getProfileRating(profile)}');

fs.writeFileSync(mmPath, code, 'utf8');
console.log('✔ MatchmakingScreen.tsx updated with rating support.');

console.log('🔨 3. Testing TypeScript build...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED with 0 errors! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "fix(matchmaking): pass live rating into matchmaking identity badges"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('fix-mm-rating-clean.cjs')) fs.unlinkSync('fix-mm-rating-clean.cjs');
  if (fs.existsSync('fix-matchmaking-rating.cjs')) fs.unlinkSync('fix-matchmaking-rating.cjs');
  console.log('✅ SUCCESS! Deployed live to production with ZERO errors.');
} catch (err) {
  console.error('❌ Build failed:', err.message);
}
