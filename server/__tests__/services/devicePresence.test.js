const { DevicePresenceRegistry } = require('../../services/devicePresence');

describe('DevicePresenceRegistry', () => {
  let now;
  let registry;

  beforeEach(() => {
    now = 1_000;
    registry = new DevicePresenceRegistry({
      staleMs: 30_000,
      retentionMs: 90_000,
      now: () => now,
    });
  });

  test('marks a connected device stale when heartbeat TTL expires and prunes it after retention TTL', () => {
    registry.join('user:user-1', 'socket-android-native', {
      deviceId: 'android-device-1',
      isMobile: true,
      deviceType: 'android',
      platform: 'android',
    });

    now += 30_001;
    const staleSnapshot = registry.snapshot('user:user-1');

    expect(staleSnapshot.devices).toHaveLength(1);
    expect(staleSnapshot.devices[0]).toEqual(
      expect.objectContaining({
        deviceId: 'android-device-1',
        status: 'stale',
        connectionCount: 1,
      })
    );

    now += 60_000;
    expect(registry.snapshot('user:user-1')).toEqual({ devices: [] });
  });
});
