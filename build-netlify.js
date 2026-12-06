const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('--- Shashwat Group CRM Build (single output: client/dist) ---');
const rootDir = process.cwd();
const clientDir = path.resolve(rootDir, 'client');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

if (!fs.existsSync(path.join(clientDir, 'node_modules'))) {
  console.log('Installing client dependencies...');
  execSync(`${npmCmd} install --legacy-peer-deps`, { cwd: clientDir, stdio: 'inherit' });
}

console.log('Building client with Vite...');
execSync(`${npmCmd} run build`, { cwd: clientDir, stdio: 'inherit' });

const clientDist = path.join(clientDir, 'dist');
if (!fs.existsSync(clientDist)) {
  console.error('Build output dist folder not found at:', clientDist);
  process.exit(1);
}

// NOTE: older versions mirrored this build into root/, dist/ and docs/ (4 copies committed to git).
// That is intentionally removed - GitHub Pages (Actions) and Netlify both publish client/dist directly.
// _redirects for Netlify is served from client/public/_redirects (copied by Vite).

console.log('--- Build Completed Successfully (client/dist) ---');
