const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('--- Shashwat Group CRM Build (client/dist only) ---');
const clientDir = process.cwd();
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

if (!fs.existsSync(path.join(clientDir, 'node_modules'))) {
  console.log('Installing client dependencies...');
  execSync(`${npmCmd} install --legacy-peer-deps`, { cwd: clientDir, stdio: 'inherit' });
}

console.log('Building client with Vite...');
execSync(`${npmCmd} run build`, { cwd: clientDir, stdio: 'inherit' });

// NOTE: duplicate mirroring into root/dist/docs was removed intentionally.
// GitHub Pages (Actions) and Netlify both publish client/dist directly.

console.log('--- Build Completed Successfully (client/dist) ---');
