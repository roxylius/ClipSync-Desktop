// Fallback for browser dev mode where window.clipSync doesn't exist (only injected by Electron preload)
const isElectron = () =>
  typeof window !== 'undefined' && window.clipSync !== undefined;

const BROWSER_DEVICE_ID_KEY = 'clipsync.desktop.deviceId';
let inMemoryBrowserDeviceId = null;

const createBrowserDeviceId = () => {
  const browserCrypto = typeof window !== 'undefined' ? window.crypto : null;

  if (browserCrypto && typeof browserCrypto.randomUUID === 'function') {
    return browserCrypto.randomUUID();
  }

  if (browserCrypto && typeof browserCrypto.getRandomValues === 'function') {
    const values = new Uint32Array(4);
    browserCrypto.getRandomValues(values);
    return `desktop-${Array.from(values, (value) =>
      value.toString(16)
    ).join('')}`;
  }

  return `desktop-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2)}`;
};

const getBrowserDeviceId = () => {
  try {
    const existing = window.localStorage.getItem(BROWSER_DEVICE_ID_KEY);
    if (existing) return existing;

    const deviceId = createBrowserDeviceId();
    window.localStorage.setItem(BROWSER_DEVICE_ID_KEY, deviceId);
    return deviceId;
  } catch (_error) {
    if (!inMemoryBrowserDeviceId) {
      inMemoryBrowserDeviceId = createBrowserDeviceId();
    }
    return inMemoryBrowserDeviceId;
  }
};

const clipSyncBridge = {
  onClipboardText(callback) {
    // Return noop unsubscribe in browser so callers don't need to check environment
    if (!isElectron()) return () => {};
    return window.clipSync.onClipboardText(callback);
  },

  sendRemoteText(message) {
    if (!isElectron()) return;
    window.clipSync.sendRemoteText(message);
  },

  sendUserData({ name, id }) {
    if (!isElectron()) return;
    window.clipSync.sendUserData({ name, id });
  },

  removeUser() {
    if (!isElectron()) return;
    window.clipSync.removeUser();
  },

  async getDeviceInfo() {
    if (isElectron() && typeof window.clipSync.getDeviceInfo === 'function') {
      return window.clipSync.getDeviceInfo();
    }

    return {
      deviceId: getBrowserDeviceId(),
      platform:
        typeof window !== 'undefined' && window.navigator?.platform
          ? window.navigator.platform
          : 'browser',
      deviceName: 'ClipSync Browser',
    };
  },

  isAvailable() {
    return isElectron();
  },
};

export default clipSyncBridge;
