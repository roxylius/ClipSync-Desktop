const { app, BrowserWindow, clipboard, ipcMain, Tray, Menu } = require('electron');
const clipboardListener = require('clipboard-event');
const Store = require('electron-store');
const path = require('path');
const isDev = require('electron-is-dev');
const express = require('express');
const tcpPortUsed = require('tcp-port-used');

const COPIED_TEXT_CHANNEL = 'clipboard:copied-text';
const store = new Store();

let win = null;
let tray = null;

// Production build is served via local express — Electron can't load file:// with React Router hash mode
const createStaticServer = () => {
  const expressApp = express();
  const PORT = 7501;

  expressApp.use(express.static(path.join(__dirname, '../build')));
  expressApp.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../build', 'index.html'));
  });

  const server = expressApp.listen(PORT, () => {
    console.log('Static server running on port', PORT);
  });

  return server;
};

function createWindow() {
  win = new BrowserWindow({
    width: 800,
    height: 600,
    title: 'ClipSync',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      // sandbox: false required for preload.js to use require() with contextBridge
      sandbox: false,
      devTools: isDev,
    },
  });

  // Avoid starting duplicate static servers if app restarts or port is already bound
  tcpPortUsed
    .check(7501, '127.0.0.1')
    .then((inUse) => {
      if (!inUse) createStaticServer();
    })
    .catch(() => {
      createStaticServer();
    });

  const baseUrl = isDev ? 'http://localhost:3001' : 'http://localhost:7501';
  const hasUser = store.get('userInfo') !== undefined;
  win.loadURL(hasUser ? `${baseUrl}/#/clipboard` : baseUrl);

  win.webContents.on('context-menu', (e) => {
    if (!isDev) e.preventDefault();
  });

  // Clipboard sync — IPC handlers
  // Track last remote text to suppress echo — without this, writing to clipboard triggers change event back to sender
  let remoteText = null;

  ipcMain.on('remote_copied_text', (_evt, data) => {
    remoteText = data.message;
    clipboard.writeText(data.message);
  });

  ipcMain.on('user-data', (_evt, data) => {
    store.set('userInfo', { name: data.name, id: data.id });
  });

  ipcMain.on('remove_user', () => {
    store.delete('userInfo');
    const baseUrl = isDev ? 'http://localhost:3001' : 'http://localhost:7501';
    win.loadURL(baseUrl);
  });

  clipboardListener.startListening();

  clipboardListener.on('change', () => {
    const text = clipboard.readText();
    // Only forward local copies — skip if this change was caused by a remote paste we just wrote
    if (remoteText !== text) {
      win.webContents.send(COPIED_TEXT_CHANNEL, text);
    }
  });

  // Tray
  try {
    const iconPath = isDev
      ? path.join(__dirname, '../public/icon.png')
      : path.join(__dirname, '../build/icon.png');

    tray = new Tray(iconPath);
    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Quit',
        click: () => {
          tray.destroy();
          app.exit();
        },
      },
    ]);
    tray.setToolTip('ClipSync');
    tray.setContextMenu(contextMenu);
    tray.on('click', () => {
      win.isVisible() ? win.hide() : win.show();
    });
  } catch (error) {
    console.error('Tray creation error:', error);
  }

  // Hide instead of quit so clipboard sync keeps running in background via tray
  win.on('close', (event) => {
    event.preventDefault();
    win.hide();
  });
}

// Prevent multiple instances — second launch focuses the existing window instead
const singleInstanceLock = app.requestSingleInstanceLock();

if (!singleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
