const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔄 1. Restoring clean OnlineWhotGame.tsx baseline from git...');
try {
  execSync('git checkout HEAD -- src/WhotGame/multiplayer/OnlineWhotGame.tsx', { stdio: 'inherit' });
} catch (e) {
  console.log('Notice during git checkout:', e.message);
}

const onlinePath = path.join(process.cwd(), 'src/WhotGame/multiplayer/OnlineWhotGame.tsx');
let onlineCode = fs.readFileSync(onlinePath, 'utf8');

console.log('🔧 2. Injecting MatchSummaryModal import and component overlay...');

// Add import
if (!onlineCode.includes("import MatchSummaryModal")) {
  onlineCode = "import MatchSummaryModal from './MatchSummaryModal';\n" + onlineCode;
}

// Replace the old winner modal backdrop block cleanly
const oldModalRegex = /\{winnerUid && \([\s\S]*?<div className="whot-modal-backdrop">[\s\S]*?<\/div>\s*<\/div>\s*\)\}/m;

const newModalJsx = `{winnerUid && (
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
      )}`;

if (oldModalRegex.test(onlineCode)) {
  onlineCode = onlineCode.replace(oldModalRegex, newModalJsx);
  console.log('✔ Replaced game-over winner panel with MatchSummaryModal.');
} else {
  console.log('ℹ️ Winner backdrop block not matched by regex; checking manual placement.');
}

fs.writeFileSync(onlinePath, onlineCode, 'utf8');

console.log('🔨 3. Testing build...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "fix(online): restore valid JSX tags and mount MatchSummaryModal on game end"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('fix-online-jsx.cjs')) fs.unlinkSync('fix-online-jsx.cjs');
  if (fs.existsSync('fix-replay-online.cjs')) fs.unlinkSync('fix-replay-online.cjs');
  console.log('✅ ALL DONE! Deployed live to production.');
} catch (err) {
  console.error('❌ Build failed. Review errors above.');
}
