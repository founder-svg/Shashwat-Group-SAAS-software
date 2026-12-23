const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

let mainWindow;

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

  // Load the live deployed CRM (custom domain on GitHub Pages)
  const productionUrl = 'https://www.shashwatgroupcrm.online';
  mainWindow.loadURL(productionUrl).catch(() => {
    // Fallback to bundled offline build if offline
    mainWindow.loadFile(fallbackHtml).catch(() => {});
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
