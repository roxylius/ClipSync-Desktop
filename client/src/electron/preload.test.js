const mockExposeInMainWorld = jest.fn();
const mockIpcRenderer = {
  invoke: jest.fn(),
  on: jest.fn(),
  removeListener: jest.fn(),
  send: jest.fn(),
};

jest.mock('electron', () => ({
  contextBridge: {
    exposeInMainWorld: mockExposeInMainWorld,
  },
  ipcRenderer: mockIpcRenderer,
}));

describe('preload clipSync API', () => {
  let warnSpy;
  let clipSyncApi;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    require('../../public/preload');
    clipSyncApi = mockExposeInMainWorld.mock.calls[0][1];
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('guards IPC send, invoke, and subscribe failures', async () => {
    mockIpcRenderer.send.mockImplementation(() => {
      throw new Error('send unavailable');
    });
    mockIpcRenderer.invoke.mockRejectedValue(new Error('invoke unavailable'));
    mockIpcRenderer.on.mockImplementation(() => {
      throw new Error('listener unavailable');
    });

    expect(() => clipSyncApi.sendRemoteText('copy me')).not.toThrow();
    expect(() => clipSyncApi.sendUserData({ name: 'Pocket', id: 'u1' })).not.toThrow();
    expect(() => clipSyncApi.removeUser()).not.toThrow();
    expect(clipSyncApi.onClipboardText(jest.fn())).toEqual(expect.any(Function));
    await expect(clipSyncApi.getDeviceInfo()).resolves.toBeNull();

    expect(warnSpy).toHaveBeenCalled();
  });
});
