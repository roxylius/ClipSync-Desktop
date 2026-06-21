import clipSyncBridge from './clipSyncBridge';

const setClipSyncApi = (api) => {
  Object.defineProperty(window, 'clipSync', {
    configurable: true,
    value: api,
  });
};

describe('clipSyncBridge graceful guards', () => {
  let warnSpy;

  beforeEach(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    window.localStorage.clear();
    delete window.clipSync;
  });

  afterEach(() => {
    warnSpy.mockRestore();
    delete window.clipSync;
  });

  it('uses no-op fallbacks when the Electron surface is unavailable or partial', async () => {
    expect(clipSyncBridge.onClipboardText(jest.fn())).toEqual(expect.any(Function));
    expect(() => clipSyncBridge.sendRemoteText('copy me')).not.toThrow();
    expect(() => clipSyncBridge.sendUserData({ name: 'Pocket', id: 'u1' })).not.toThrow();
    expect(() => clipSyncBridge.removeUser()).not.toThrow();

    setClipSyncApi({});

    expect(clipSyncBridge.onClipboardText(jest.fn())).toEqual(expect.any(Function));
    expect(() => clipSyncBridge.sendRemoteText('copy me')).not.toThrow();
    expect(() => clipSyncBridge.sendUserData({ name: 'Pocket', id: 'u1' })).not.toThrow();
    expect(() => clipSyncBridge.removeUser()).not.toThrow();
    await expect(clipSyncBridge.getDeviceInfo()).resolves.toEqual(
      expect.objectContaining({
        deviceId: expect.any(String),
        deviceName: 'ClipSync Browser',
      })
    );
  });

  it('falls back instead of rejecting when preload IPC calls fail', async () => {
    setClipSyncApi({
      onClipboardText: () => {
        throw new Error('ipc subscribe failed');
      },
      sendRemoteText: () => {
        throw new Error('ipc send failed');
      },
      sendUserData: () => Promise.reject(new Error('ipc user send failed')),
      removeUser: () => {
        throw new Error('ipc remove failed');
      },
      getDeviceInfo: () => Promise.reject(new Error('ipc invoke failed')),
    });

    expect(clipSyncBridge.onClipboardText(jest.fn())).toEqual(expect.any(Function));
    expect(() => clipSyncBridge.sendRemoteText('copy me')).not.toThrow();
    expect(() => clipSyncBridge.sendUserData({ name: 'Pocket', id: 'u1' })).not.toThrow();
    expect(() => clipSyncBridge.removeUser()).not.toThrow();
    await expect(clipSyncBridge.getDeviceInfo()).resolves.toEqual(
      expect.objectContaining({
        deviceId: expect.any(String),
        deviceName: 'ClipSync Browser',
      })
    );
  });
});
