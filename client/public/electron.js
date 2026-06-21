const { app, BrowserWindow, clipboard, ipcMain, Tray, Menu } = require('electron');
const clipboardListener = require('clipboard-event');
const Store = require('electron-store');
const path = require('path');
const isDev = require('electron-is-dev');
const express = require('express');
const crypto = require('crypto');
const os = require('os');
const {
  getStaticServerOrigin,
  normalizeRemoteClipboardMessage,
} = require('./electronRuntime');

const COPIED_TEXT_CHANNEL = 'clipboard:copied-text';
const DEVICE_INFO_CHANNEL = 'device-info';
const DEVICE_ID_KEY = 'deviceId';
const STATIC_SERVER_HOST = '127.0.0.1';
const STATIC_SERVER_PORT = Number(process.env.CLIPSYNC_STATIC_PORT) || 0;
const MAC_CLIPBOARD_POLL_MS = 500;
const store = new Store();

let win = null;
let tray = null;
let isQuitting = false;
let staticServer = null;
let staticServerOrigin = null;
let appListenersInitialized = false;
let remoteText = null;
let lastClipboardText = null;
let clipboardPollInterval = null;

const generateDeviceId = () => {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `desktop-${crypto.randomBytes(16).toString('hex')}`;
};

const getOrCreateDeviceId = () => {
  let deviceId = store.get(DEVICE_ID_KEY);

  if (!deviceId) {
    deviceId = generateDeviceId();
    store.set(DEVICE_ID_KEY, deviceId);
  }

  return deviceId;
};

const getDesktopDeviceInfo = () => ({
  deviceId: getOrCreateDeviceId(),
  platform: process.platform || 'desktop',
  deviceName: os.hostname() || 'ClipSync Desktop',
  appVersion: app.getVersion(),
});

// Production build is served via local express — Electron can't load file:// with React Router hash mode
const createStaticServer = () => {
  const expressApp = express();

  expressApp.use(express.static(path.join(__dirname, '../build')));
  expressApp.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../build', 'index.html'));
  });

  return new Promise((resolve, reject) => {
    const server = expressApp.listen(STATIC_SERVER_PORT, STATIC_SERVER_HOST, () => {
      const origin = getStaticServerOrigin(server, STATIC_SERVER_HOST);
      console.log('Static server running at', origin);
      resolve({ server, origin });
    });

    server.on('error', reject);
  });
};

const getBaseUrl = async () => {
  if (isDev) return 'http://localhost:3001';

  if (!staticServer) {
    const createdStaticServer = await createStaticServer();
    staticServer = createdStaticServer.server;
    staticServerOrigin = createdStaticServer.origin;
  }

  return staticServerOrigin;
};

const loadAppRoute = async (route = '') => {
  try {
    const baseUrl = await getBaseUrl();
    if (win && !win.isDestroyed()) {
      await win.loadURL(`${baseUrl}${route}`);
    }
  } catch (error) {
    console.error('Unable to load ClipSync UI:', error);
    if (win && !win.isDestroyed()) {
      const message = encodeURIComponent(
        'ClipSync could not start its local desktop UI. Please restart the app.'
      );
      win.loadURL(`data:text/html;charset=utf-8,<h1>${message}</h1>`);
    }
  }
};

const initializeAppListeners = () => {
  if (appListenersInitialized) return;
  appListenersInitialized = true;

  ipcMain.on('remote_copied_text', (_evt, data) => {
    const message = normalizeRemoteClipboardMessage(data?.message);
    if (message === null) {
      console.warn('desktop_remote_clipboard_rejected', {
        reason: 'message_must_be_string',
      });
      return;
    }

    console.log('desktop_remote_clipboard_apply', {
      contentLength: message.length,
    });
    remoteText = message;
    clipboard.writeText(message);
  });

  ipcMain.on('user-data', (_evt, data) => {
    store.set('userInfo', { name: data.name, id: data.id });
  });

  ipcMain.on('remove_user', () => {
    store.delete('userInfo');
    loadAppRoute();
  });

  ipcMain.handle(DEVICE_INFO_CHANNEL, () => getDesktopDeviceInfo());

  const handleClipboardChange = () => {
    const text = clipboard.readText();

    if (process.platform === 'darwin') {
      lastClipboardText = text;
    }

    if (remoteText === text) {
      remoteText = null;
      return;
    }

    if (win && !win.isDestroyed()) {
      win.webContents.send(COPIED_TEXT_CHANNEL, text);
    }
  };

  if (process.platform === 'darwin') {
    lastClipboardText = clipboard.readText();
    clipboardPollInterval = setInterval(() => {
      const text = clipboard.readText();
      if (text !== lastClipboardText) {
        handleClipboardChange();
      }
    }, MAC_CLIPBOARD_POLL_MS);
    return;
  }

  clipboardListener.startListening();
  clipboardListener.on('change', handleClipboardChange);
};

async function createWindow() {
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

  const hasUser = store.get('userInfo') !== undefined;
  await loadAppRoute(hasUser ? '/#/clipboard' : '');

  win.webContents.on('context-menu', (e) => {
    if (!isDev) e.preventDefault();
  });

  win.webContents.on('console-message', (_event, _level, message) => {
    if (message.startsWith('desktop_clipboard_receive')) {
      console.log(message);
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
          isQuitting = true;
          if (tray) tray.destroy();
          app.quit();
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
    if (isQuitting) return;
    event.preventDefault();
    win.hide();
  });

  win.on('closed', () => {
    win = null;
  });
}

// Prevent multiple instances — second launch focuses the existing window instead
const singleInstanceLock = app.requestSingleInstanceLock();

if (!singleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });
}

app.whenReady().then(() => {
  initializeAppListeners();
  createWindow();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  if (clipboardPollInterval) {
    clearInterval(clipboardPollInterval);
    clipboardPollInterval = null;
  }

  if (
    process.platform !== 'darwin' &&
    typeof clipboardListener.stopListening === 'function'
  ) {
    clipboardListener.stopListening();
  }

  if (staticServer) {
    staticServer.close();
    staticServer = null;
    staticServerOrigin = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    return;
  }
  createWindow();
});
