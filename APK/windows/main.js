const { app, BrowserWindow, Menu, shell, session, dialog } = require('electron');
const path = require('path');

let mainWindow;
let currentBundleHash = null;
let updatePromptOpen = false;
let lastUpdateCheck = 0;

const PRODUCTION_URL = 'https://www.shashwatgroupcrm.online';
const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000; // Check every 5 minutes

function extractBundleHash(html) {
  if (!html || typeof html !== 'string') return null;
  const match = html.match(/assets\/index-([A-Za-z0-9_-]+)\.js/);
  return match ? match[1] : null;
}

async function fetchLatestBundleHash() {
  try {
    const res = await fetch(`${PRODUCTION_URL}/index.html?_=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache'
      }
    });
    if (!res.ok) return null;
    const html = await res.text();
    return extractBundleHash(html);
  } catch {
    return null;
  }
}

async function loadFreshProduction() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    // Clear HTTP asset cache only (preserves login session, localStorage, IndexedDB, cookies)
    await session.defaultSession.clearCache();
  } catch {}
  try {
    await mainWindow.loadURL(PRODUCTION_URL, {
      extraHeaders: 'pragma: no-cache\nCache-Control: no-cache, no-store, must-revalidate\n'
    });
    const hash = await fetchLatestBundleHash();
    if (hash) currentBundleHash = hash;
  } catch {
    const fallbackHtml = path.join(__dirname, 'app-dist', 'index.html');
    mainWindow.loadFile(fallbackHtml).catch(() => {});
  }
}

async function checkForLiveUpdate(force = false) {
  if (!mainWindow || mainWindow.isDestroyed() || updatePromptOpen) return;
  const now = Date.now();
  if (!force && now - lastUpdateCheck < 60 * 1000) return;
  lastUpdateCheck = now;

  const latestHash = await fetchLatestBundleHash();
  if (!latestHash) return;

  if (!currentBundleHash) {
    currentBundleHash = latestHash;
    return;
  }

  // Also reconnect automatically if currently on offline fallback file://
  const currentUrl = mainWindow.webContents.getURL() || '';
  if (currentUrl.startsWith('file://')) {
    currentBundleHash = latestHash;
    await loadFreshProduction();
    return;
  }

  if (latestHash !== currentBundleHash) {
    updatePromptOpen = true;
    try {
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Shashwat Group CRM Update Available',
        message: 'A new update for Shashwat Group CRM is ready.',
        detail: 'Click "Update Now" to automatically apply the latest fixes and features without reinstalling.',
        buttons: ['Update Now', 'Later'],
        defaultId: 0,
        cancelId: 1
      });
      if (response === 0) {
        currentBundleHash = latestHash;
        await loadFreshProduction();
      }
    } finally {
      updatePromptOpen = false;
    }
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    title: 'Shashwat Group - SaaS CRM, Billing & Inventory',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Remove default menu for a clean enterprise dashboard feel
  Menu.setApplicationMenu(null);

  // Restore handy refresh shortcuts since default menu is hidden
  mainWindow.webContents.on('before-input-event', (event, input) => {
    const isHardRefresh =
      (input.control && input.shift && input.key.toLowerCase() === 'r') ||
      input.key === 'F5';
    const isSoftRefresh = input.control && !input.shift && input.key.toLowerCase() === 'r';
    if (input.type === 'keyDown' && (isHardRefresh || isSoftRefresh)) {
      event.preventDefault();
      if (isHardRefresh) {
        loadFreshProduction();
      } else {
        mainWindow.webContents.reloadIgnoringCache();
      }
    }
  });

  // Open external WhatsApp / Drive / mailto links in default Windows browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith('https://api.whatsapp.com') ||
      url.startsWith('https://wa.me') ||
      url.startsWith('mailto:') ||
      url.startsWith('https://drive.google.com')
    ) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  const fallbackHtml = path.join(__dirname, 'app-dist', 'index.html');
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _desc, validatedURL) => {
    if (errorCode !== -3 && validatedURL && !validatedURL.startsWith('file://')) {
      mainWindow.loadFile(fallbackHtml).catch(() => {});
    }
  });

  // Always load the latest live build on startup (clears stale HTTP cache, keeps login/data)
  loadFreshProduction();

  // Check for newly pushed updates whenever window regains focus
  mainWindow.on('focus', () => {
    checkForLiveUpdate(false);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  // Background auto-update check every 5 minutes
  setInterval(() => {
    checkForLiveUpdate(true);
  }, UPDATE_CHECK_INTERVAL_MS);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
