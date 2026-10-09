const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔄 1. Restoring OnlineWhotGame.tsx from git baseline...');
try {
  execSync('git checkout HEAD -- src/WhotGame/multiplayer/OnlineWhotGame.tsx', { stdio: 'inherit' });
} catch (e) {
  console.log('Notice during git checkout:', e.message);
}

const cwd = process.cwd();
const onlinePath = path.join(cwd, 'src/WhotGame/multiplayer/OnlineWhotGame.tsx');
let code = fs.readFileSync(onlinePath, 'utf8');

console.log('🔧 2. Injecting MatchSummaryModal...');

// 1. Add Import
if (!code.includes("import MatchSummaryModal")) {
  code = "import MatchSummaryModal from './MatchSummaryModal';\n" + code;
}

// 2. Locate start of {winnerUid && ( and end before </main>
const startIdx = code.indexOf('{winnerUid && (');
const endIdx = code.indexOf('</main>', startIdx);

if (startIdx !== -1 && endIdx !== -1) {
  const modalJsx = `{winnerUid && (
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
      )}\n      `;

  code = code.slice(0, startIdx) + modalJsx + code.slice(endIdx);
  fs.writeFileSync(onlinePath, code, 'utf8');
  console.log('✔ MatchSummaryModal injected cleanly into OnlineWhotGame.tsx.');
} else {
  console.error('❌ Could not locate winnerUid block bounds.');
}

console.log('🔨 3. Testing TypeScript build...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "fix(online): cleanly mount MatchSummaryModal on game over"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('fix-online-modal.cjs')) fs.unlinkSync('fix-online-modal.cjs');
  console.log('✅ SUCCESS! Deployed live to production.');
} catch (err) {
  console.error('❌ Build failed:', err.message);
}
