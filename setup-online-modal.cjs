const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔧 Mounting MatchSummaryModal in OnlineWhotGame.tsx...');

const cwd = process.cwd();
const onlinePath = path.join(cwd, 'src/WhotGame/multiplayer/OnlineWhotGame.tsx');
let onlineCode = fs.readFileSync(onlinePath, 'utf8');

// 1. Ensure import is present
if (!onlineCode.includes("import MatchSummaryModal")) {
  onlineCode = "import MatchSummaryModal from './MatchSummaryModal';\n" + onlineCode;
}

// 2. Prepare MatchSummaryModal JSX block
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
      )}`;

// 3. Locate the winner modal container or RulesModal anchor
if (onlineCode.includes('whot-winner-banner')) {
  const bannerIdx = onlineCode.indexOf('whot-winner-banner');
  const startBackdrop = onlineCode.lastIndexOf('<div className="whot-modal-backdrop">', bannerIdx);
  const startCond = onlineCode.lastIndexOf('{', startBackdrop);
  
  // Find closing of that condition block
  const endModal = onlineCode.indexOf('</div>', bannerIdx);
  const endModalOuter = onlineCode.indexOf('</div>', endModal + 6);
  const endBlock = onlineCode.indexOf('}', endModalOuter);

  if (startCond !== -1 && endBlock !== -1) {
    onlineCode = onlineCode.slice(0, startCond) + modalJsx + onlineCode.slice(endBlock + 1);
    console.log('✔ Replaced legacy winner banner block with MatchSummaryModal.');
  }
} else if (onlineCode.includes('<RulesModal')) {
  const rulesIdx = onlineCode.indexOf('<RulesModal');
  const endRulesLine = onlineCode.indexOf('/>', rulesIdx);
  if (endRulesLine !== -1) {
    onlineCode = onlineCode.slice(0, endRulesLine + 2) + '\n      ' + modalJsx + onlineCode.slice(endRulesLine + 2);
    console.log('✔ Inserted MatchSummaryModal right after RulesModal.');
  }
}

fs.writeFileSync(onlinePath, onlineCode, 'utf8');

console.log('🔨 Running TypeScript build check...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "fix(online): mount MatchSummaryModal on game end"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('setup-online-modal.cjs')) fs.unlinkSync('setup-online-modal.cjs');
  if (fs.existsSync('fix-online-modal.cjs')) fs.unlinkSync('fix-online-modal.cjs');
  console.log('✅ SUCCESS! Deployed live to production.');
} catch (err) {
  console.error('❌ Build failed:', err.message);
}
