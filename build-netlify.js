const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('--- Multi-Target Build & Sync Script Started ---');
console.log('Current working directory:', process.cwd());

// Determine if we are in root or in client
const inClient = fs.existsSync(path.join(process.cwd(), 'src')) && fs.existsSync(path.join(process.cwd(), 'package.json'));
const rootDir = inClient ? path.resolve(process.cwd(), '..') : process.cwd();
const clientDir = inClient ? process.cwd() : path.resolve(process.cwd(), 'client');

console.log('Root Directory:', rootDir);
console.log('Client Directory:', clientDir);

// Detect npm command (Windows vs POSIX)
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

// 1. Build client using Vite
console.log('Building client with Vite...');
execSync(`${npmCmd} run build`, { cwd: clientDir, stdio: 'inherit' });

const clientDist = path.join(clientDir, 'dist');
if (!fs.existsSync(clientDist)) {
  console.error('Build output dist folder not found at:', clientDist);
  process.exit(1);
}

// 2. Mirror dist to Netlify and build targets
const targetDirs = [
  path.join(rootDir, 'dist'),
  path.join(rootDir, 'docs'),
  path.join(rootDir, 'client', 'dist'),
  path.join(clientDir, 'dist')
];

for (const target of targetDirs) {
  try {
    if (target !== clientDist) {
      if (fs.existsSync(target)) {
        fs.rmSync(target, { recursive: true, force: true });
      }
      fs.mkdirSync(target, { recursive: true });
      fs.cpSync(clientDist, target, { recursive: true });
      console.log('Successfully mirrored dist to:', target);
    }
  } catch (err) {
    console.warn('Could not mirror to', target, err.message);
  }
}

// 3. Mirror directly into ROOT for GitHub Pages root deployment (/):
try {
  // Copy index.html to root
  fs.copyFileSync(path.join(clientDist, 'index.html'), path.join(rootDir, 'index.html'));
  // Create 404.html fallback for SPA routes on GitHub Pages
  fs.copyFileSync(path.join(clientDist, 'index.html'), path.join(rootDir, '404.html'));
  // Copy assets folder to root/assets
  const rootAssets = path.join(rootDir, 'assets');
  if (fs.existsSync(rootAssets)) {
    fs.rmSync(rootAssets, { recursive: true, force: true });
  }
  fs.cpSync(path.join(clientDist, 'assets'), rootAssets, { recursive: true });
  
  // Copy logos folder if present
  const distLogos = path.join(clientDist, 'logos');
  if (fs.existsSync(distLogos)) {
    fs.cpSync(distLogos, path.join(rootDir, 'logos'), { recursive: true });
  }
  console.log('Successfully mirrored build to root directory for GitHub Pages (index.html, 404.html, assets, logos)');
} catch (err) {
  console.error('Failed to mirror to root directory:', err);
}

// 4. Ensure _redirects and 404.html in all target directories
for (const target of [...targetDirs, rootDir]) {
  try {
    const redirectsPath = path.join(target, '_redirects');
    fs.writeFileSync(redirectsPath, '/* /index.html 200\n', 'utf8');
    
    const notFoundPath = path.join(target, '404.html');
    if (fs.existsSync(path.join(clientDist, 'index.html'))) {
      fs.copyFileSync(path.join(clientDist, 'index.html'), notFoundPath);
    }
  } catch (err) {}
}

console.log('--- Build & Deployment Sync Completed Successfully ---');
