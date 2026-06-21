import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import clipSyncBridge from '../electron/clipSyncBridge';
import socketClient from '../socket/socketClient';
import useClipboardSync, {
  SYNC_STATUS,
  getSyncErrorMessage,
  getSyncStatusLabel,
} from './useClipboardSync';
import {
  buildDesktopJoinMetadata,
  applyLegacyDeviceUpdate,
  getClipboardMessage,
  mergeDeviceList,
  removeDeviceFromList,
  snapshotDeviceList,
} from './useClipboardSync';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('../electron/clipSyncBridge', () => ({
  __esModule: true,
  default: {
    getDeviceInfo: jest.fn(),
    onClipboardText: jest.fn(),
    sendRemoteText: jest.fn(),
  },
}));

jest.mock('../socket/socketClient', () => ({
  __esModule: true,
  default: {
    connect: jest.fn(),
    disconnect: jest.fn(),
  },
}));

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('useClipboardSync device helpers', () => {
  it('builds desktop join metadata with stable device id compatibility fields', () => {
    expect(
      buildDesktopJoinMetadata({
        deviceId: 'desktop-123',
        platform: 'darwin',
        deviceName: 'Work Mac',
        appVersion: '1.0.0',
      })
    ).toEqual({
      deviceId: 'desktop-123',
      device_id: 'desktop-123',
      isMobile: false,
      deviceType: 'desktop',
      platform: 'darwin',
      deviceName: 'Work Mac',
      appVersion: '1.0.0',
      syncEnabled: true,
    });
  });

  it('uses snapshot as authoritative list while filtering local device and duplicates', () => {
    const devices = snapshotDeviceList(
      [
        { deviceId: 'desktop-123', deviceName: 'This desktop' },
        { device_id: 'phone-1', deviceName: 'Phone' },
        { deviceId: 'phone-1', deviceName: 'Phone duplicate' },
        { deviceId: 'tablet-1', deviceName: 'Tablet' },
      ],
      'desktop-123'
    );

    expect(devices).toEqual([
      { device_id: 'phone-1', deviceName: 'Phone' },
      { deviceId: 'tablet-1', deviceName: 'Tablet' },
    ]);
  });

  it('deduplicates legacy connected events and ignores the local device', () => {
    const existing = [{ device_id: 'phone-1', deviceName: 'Phone' }];

    expect(
      mergeDeviceList(
        existing,
        { deviceId: 'phone-1', deviceName: 'Updated Phone' },
        'desktop-123'
      )
    ).toEqual([{ device_id: 'phone-1', deviceName: 'Updated Phone' }]);

    expect(
      mergeDeviceList(
        existing,
        { deviceId: 'desktop-123', deviceName: 'This desktop' },
        'desktop-123'
      )
    ).toBe(existing);
  });

  it('allows legacy device events before snapshot mode is active', () => {
    expect(
      applyLegacyDeviceUpdate(
        [],
        { deviceId: 'phone-1', deviceName: 'Phone' },
        'desktop-123',
        false
      )
    ).toEqual([{ deviceId: 'phone-1', deviceName: 'Phone' }]);
  });

  it('ignores legacy device events after snapshot mode is active', () => {
    const snapshotDevices = [{ deviceId: 'phone-1', deviceName: 'Phone' }];

    expect(
      applyLegacyDeviceUpdate(
        snapshotDevices,
        { deviceId: 'tablet-1', deviceName: 'Tablet outside snapshot' },
        'desktop-123',
        true
      )
    ).toBe(snapshotDevices);
  });

  it('removes devices by either stable id field', () => {
    expect(
      removeDeviceFromList(
        [
          { device_id: 'phone-1', deviceName: 'Phone' },
          { deviceId: 'tablet-1', deviceName: 'Tablet' },
        ],
        { device_id: 'tablet-1' }
      )
    ).toEqual([{ device_id: 'phone-1', deviceName: 'Phone' }]);
  });

  it('accepts only string clipboard receive payloads', () => {
    expect(getClipboardMessage({ message: 'desktop text' })).toBe(
      'desktop text'
    );
    expect(getClipboardMessage({ message: '' })).toBe('');
    expect(getClipboardMessage({ message: null })).toBeNull();
    expect(getClipboardMessage(null)).toBeNull();
  });

  it('normalizes sync status labels and error messages for the dashboard', () => {
    expect(getSyncStatusLabel(SYNC_STATUS.CONNECTED)).toBe('Connected');
    expect(getSyncStatusLabel('unexpected')).toBe('Unknown');
    expect(getSyncErrorMessage(new Error('socket refused'))).toBe('socket refused');
    expect(getSyncErrorMessage('socket refused')).toBe('socket refused');
    expect(getSyncErrorMessage(null)).toBeNull();
  });
});

describe('useClipboardSync runtime status', () => {
  let container;
  let root;
  let socket;
  let handlers;
  let clipboardHandler;
  let latestState;

  const Harness = ({ user = { id: 'u1', name: 'Pocket' } }) => {
    latestState = useClipboardSync(user);

    return (
      <div>
        <span data-testid="sync-status">{latestState.syncStatus}</span>
        <span data-testid="sync-error">{latestState.syncError || ''}</span>
        <button type="button" onClick={latestState.startSync}>
          start
        </button>
      </div>
    );
  };

  const renderHarness = async () => {
    await act(async () => {
      root.render(<Harness />);
      await flushPromises();
    });
  };

  const startSync = async () => {
    await act(async () => {
      latestState.startSync();
      await flushPromises();
    });
  };

  beforeEach(() => {
    handlers = {};
    clipboardHandler = null;
    latestState = null;
    socket = {
      connected: false,
      disconnect: jest.fn(),
      emit: jest.fn(),
      off: jest.fn(),
      on: jest.fn((event, handler) => {
        handlers[event] = handler;
      }),
    };

    clipSyncBridge.getDeviceInfo.mockResolvedValue({
      deviceId: 'desktop-123',
      platform: 'darwin',
      deviceName: 'Work Mac',
    });
    clipSyncBridge.onClipboardText.mockImplementation((handler) => {
      clipboardHandler = handler;
      return jest.fn();
    });
    socketClient.connect.mockReturnValue(socket);
    socketClient.disconnect.mockImplementation(() => {});

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    jest.clearAllMocks();
  });

  it('reports socket connect, disconnect, and connect_error states', async () => {
    await renderHarness();
    await startSync();

    expect(latestState.syncStatus).toBe(SYNC_STATUS.CONNECTING);

    await act(async () => {
      socket.connected = true;
      handlers.connect();
    });

    expect(latestState.syncStatus).toBe(SYNC_STATUS.CONNECTED);
    expect(latestState.syncError).toBeNull();
    expect(socket.emit).toHaveBeenCalledWith(
      'device:join',
      expect.objectContaining({ deviceId: 'desktop-123' })
    );

    await act(async () => {
      socket.connected = false;
      handlers.disconnect('transport close');
    });

    expect(latestState.syncStatus).toBe(SYNC_STATUS.DISCONNECTED);
    expect(latestState.syncError).toBe('Socket disconnected: transport close');

    await act(async () => {
      handlers.connect_error(new Error('backend unavailable'));
    });

    expect(latestState.syncStatus).toBe(SYNC_STATUS.ERROR);
    expect(latestState.syncError).toBe('backend unavailable');
  });

  it('drops clipboard sends while disconnected and exposes a recoverable status', async () => {
    await renderHarness();
    await startSync();

    await act(async () => {
      clipboardHandler('copy while offline');
    });

    expect(socket.emit).not.toHaveBeenCalledWith(
      'clipboard:send',
      expect.any(Object)
    );
    expect(latestState.syncStatus).toBe(SYNC_STATUS.DISCONNECTED);
    expect(latestState.syncError).toBe(
      'Clipboard copied while sync is disconnected. It was not sent.'
    );
  });
});
