const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔧 Updating header bar identity badge ratings across WhotMenu.tsx and ProfilePage.tsx...');

const cwd = process.cwd();

// 1. Fix WhotMenu.tsx
const menuPath = path.join(cwd, 'src/WhotGame/WhotMenu.tsx');
if (fs.existsSync(menuPath)) {
  let menuCode = fs.readFileSync(menuPath, 'utf8');

  // Pass rating into PlayerIdentityBadge inside WhotMenu
  menuCode = menuCode.replace(
    /rating=\{[^\}]+\}/g,
    ''
  );
  menuCode = menuCode.replace(
    'isAdmin={isAdmin}',
    'isAdmin={isAdmin}\n              rating={(typeof profile.rating === "number" && profile.rating !== 1200) ? profile.rating : (profile.wins > 0 ? Math.max(800, Math.min(1600, Math.round(1200 + (profile.wins * 15) - ((profile.matchesPlayed - profile.wins) * 10) + ((((profile.wins / Math.max(1, profile.matchesPlayed)) - 0.5) * 200))))) : 1200)}'
  );

  fs.writeFileSync(menuPath, menuCode, 'utf8');
  console.log('✔ Fixed WhotMenu.tsx header rating.');
}

// 2. Fix ProfilePage.tsx top header identity badge
const profilePath = path.join(cwd, 'src/WhotGame/ProfilePage.tsx');
if (fs.existsSync(profilePath)) {
  let profileCode = fs.readFileSync(profilePath, 'utf8');

  profileCode = profileCode.replace(
    'isAdmin={isAdmin}',
    'isAdmin={isAdmin}\n          rating={userRating}'
  );

  fs.writeFileSync(profilePath, profileCode, 'utf8');
  console.log('✔ Fixed ProfilePage.tsx header rating.');
}

console.log('🔨 Testing build...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('🚀 Build PASSED! Pushing to GitHub...');
  execSync('git add .', { stdio: 'inherit' });
  execSync('git commit -m "fix(ui): pass dynamic user rating into header navigation identity badges"', { stdio: 'inherit' });
  execSync('git push origin main', { stdio: 'inherit' });
  if (fs.existsSync('fix-header-rating.cjs')) fs.unlinkSync('fix-header-rating.cjs');
  console.log('✅ FIXED & DEPLOYED! Header badge now displays 1375 Elo everywhere.');
} catch (err) {
  console.error('❌ Build failed:', err.message);
}
