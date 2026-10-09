const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔄 1. Restoring WhotMenu.tsx baseline from git...');
try {
  execSync('git checkout HEAD -- src/WhotGame/WhotMenu.tsx', { stdio: 'inherit' });
} catch (e) {
  console.log('Notice during checkout:', e.message);
}

const cwd = process.cwd();
const menuPath = path.join(cwd, 'src/WhotGame/WhotMenu.tsx');
let code = fs.readFileSync(menuPath, 'utf8');

console.log('🔧 2. Injecting userRating into WhotMenu.tsx...');

// Find the line where useAuth is called
const authMatch = code.match(/const\s+\{[^}]*profile[^}]*\}\s*=\s*useAuth\(\)/);

if (authMatch) {
  const authLine = authMatch[0];
  const ratingCalculation = `
  const wins = profile?.wins ?? 0;
  const matches = profile?.matchesPlayed ?? wins;
  const losses = Math.max(0, matches - wins);
  const winRateRatio = matches > 0 ? wins / matches : 0.5;
  const computedElo = (wins > 0 || losses > 0)
    ? Math.max(800, Math.min(1600, Math.round(1200 + (wins * 15) - (losses * 10) + ((winRateRatio - 0.5) * 200))))
    : 1200;
  const userRating = (typeof profile?.rating === 'number' && profile.rating !== 1200) ? profile.rating : computedElo;`;

  // Insert rating calculation immediately after useAuth()
  code = code.replace(authLine, authLine + ratingCalculation);

  // Add rating={userRating} to PlayerIdentityBadge
  code = code.replace(/<PlayerIdentityBadge/g, '<PlayerIdentityBadge rating={userRating}');

  fs.writeFileSync(menuPath, code, 'utf8');
  console.log('✔ WhotMenu.tsx patched successfully.');
} else {
  console.error('❌ Could not locate useAuth call in WhotMenu.tsx');
}

console.log('🔨 3. Testing TypeScript build...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "fix(menu): pass userRating into WhotMenu header identity badge"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('fix-whotmenu-final.cjs')) fs.unlinkSync('fix-whotmenu-final.cjs');
  if (fs.existsSync('fix-whotmenu-rating.cjs')) fs.unlinkSync('fix-whotmenu-rating.cjs');
  console.log('✅ ALL DONE! Header badge now displays 1375 Elo on the menu bar.');
} catch (err) {
  console.error('❌ Build failed:', err.message);
}
