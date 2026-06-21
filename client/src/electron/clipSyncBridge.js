// Fallback for browser dev mode where window.clipSync doesn't exist (only injected by Electron preload)
const isElectron = () =>
  typeof window !== 'undefined' && window.clipSync !== undefined;

const BROWSER_DEVICE_ID_KEY = 'clipsync.desktop.deviceId';
let inMemoryBrowserDeviceId = null;
const noop = () => {};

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

const getFallbackDeviceInfo = () => ({
  deviceId: getBrowserDeviceId(),
  platform:
    typeof window !== 'undefined' && window.navigator?.platform
      ? window.navigator.platform
      : 'browser',
  deviceName: 'ClipSync Browser',
});

const warnBridgeFailure = (method, error) => {
  console.warn(`desktop_bridge_${method}_failed`, error);
};

const getClipSyncApi = () => (isElectron() ? window.clipSync : null);

const callClipSync = (method, ...args) => {
  const api = getClipSyncApi();
  const target = api?.[method];
  if (typeof target !== 'function') return false;

  try {
    const result = target(...args);
    if (result && typeof result.catch === 'function') {
      result.catch((error) => warnBridgeFailure(method, error));
    }
    return true;
  } catch (error) {
    warnBridgeFailure(method, error);
    return false;
  }
};

const clipSyncBridge = {
  onClipboardText(callback) {
    // Return noop unsubscribe in browser so callers don't need to check environment
    const api = getClipSyncApi();
    if (typeof api?.onClipboardText !== 'function') return noop;

    try {
      const unsubscribe = api.onClipboardText(callback);
      return typeof unsubscribe === 'function' ? unsubscribe : noop;
    } catch (error) {
      warnBridgeFailure('onClipboardText', error);
      return noop;
    }
  },

  sendRemoteText(message) {
    return callClipSync('sendRemoteText', message);
  },

  sendUserData({ name, id }) {
    return callClipSync('sendUserData', { name, id });
  },

  removeUser() {
    return callClipSync('removeUser');
  },

  async getDeviceInfo() {
    const api = getClipSyncApi();
    if (typeof api?.getDeviceInfo !== 'function') return getFallbackDeviceInfo();

    try {
      const deviceInfo = await api.getDeviceInfo();
      return deviceInfo && typeof deviceInfo === 'object'
        ? deviceInfo
        : getFallbackDeviceInfo();
    } catch (error) {
      warnBridgeFailure('getDeviceInfo', error);
      return getFallbackDeviceInfo();
    }
  },

  isAvailable() {
    return isElectron();
  },
};

export default clipSyncBridge;
