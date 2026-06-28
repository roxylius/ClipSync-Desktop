const fs = require('fs');
const path = require('path');
const packageJson = require('../../package.json');

describe('desktop packaging config', () => {
  it('unpacks native clipboard helper binaries for macOS and Windows', () => {
    expect(packageJson.build.asarUnpack).toEqual(
      expect.arrayContaining([
        'node_modules/clipboard-event/platform/clipboard-event-handler-mac',
        'node_modules/clipboard-event/platform/clipboard-event-handler-win32.exe',
      ])
    );
  });

  it('uses a ClipSync macOS app icon instead of the default Electron icon', () => {
    const macIcon = packageJson.build.mac.icon;
    const macIconPath = path.resolve(__dirname, '../../', macIcon);

    expect(macIcon).toBe('public/icon.icns');
    expect(fs.existsSync(macIconPath)).toBe(true);
  });
});
