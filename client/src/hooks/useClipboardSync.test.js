import {
  buildDesktopJoinMetadata,
  applyLegacyDeviceUpdate,
  getClipboardMessage,
  mergeDeviceList,
  removeDeviceFromList,
  snapshotDeviceList,
} from './useClipboardSync';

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
});
