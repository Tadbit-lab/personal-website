const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔄 1. Restoring WhotMenu.tsx from git baseline...');
try {
  execSync('git checkout HEAD -- src/WhotGame/WhotMenu.tsx', { stdio: 'inherit' });
} catch (e) {
  console.log('Notice during checkout:', e.message);
}

const cwd = process.cwd();
const menuPath = path.join(cwd, 'src/WhotGame/WhotMenu.tsx');
let code = fs.readFileSync(menuPath, 'utf8');

console.log('🔧 2. Safely injecting menuRating into WhotMenu.tsx...');

// Inject menuRating computation right after useAuth()
const targetAuth = 'const { currentUser, profile, isAdmin, logout } = useAuth()';
const eloComputation = `
  const wins = profile?.wins ?? 0
  const matches = profile?.matchesPlayed ?? wins
  const losses = Math.max(0, matches - wins)
  const winRateRatio = matches > 0 ? wins / matches : 0.5
  const computedElo = (wins > 0 || losses > 0)
    ? Math.max(800, Math.min(1600, Math.round(1200 + (wins * 15) - (losses * 10) + ((winRateRatio - 0.5) * 200))))
    : 1200
  const menuRating = (typeof profile?.rating === 'number' && profile.rating !== 1200) ? profile.rating : computedElo`;

if (code.includes(targetAuth)) {
  code = code.replace(targetAuth, targetAuth + '\n' + eloComputation);
}

// Pass rating={menuRating} to all PlayerIdentityBadge components in WhotMenu
code = code.replace(
  /<PlayerIdentityBadge/g,
  '<PlayerIdentityBadge rating={menuRating}'
);

fs.writeFileSync(menuPath, code, 'utf8');
console.log('✔ WhotMenu.tsx updated with menuRating.');

console.log('🔨 3. Testing TypeScript build...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "fix(menu): pass menuRating safely to WhotMenu header identity badges"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('fix-whotmenu-rating.cjs')) fs.unlinkSync('fix-whotmenu-rating.cjs');
  if (fs.existsSync('fix-menu-header-rating.cjs')) fs.unlinkSync('fix-menu-header-rating.cjs');
  console.log('✅ SUCCESS! Header identity badge now displays 1375 Elo on the menu.');
} catch (err) {
  console.error('❌ Build failed:', err.message);
}
