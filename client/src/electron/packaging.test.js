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
});
