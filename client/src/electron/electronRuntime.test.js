const {
  getStaticServerOrigin,
  normalizeRemoteClipboardMessage,
} = require('../../public/electronRuntime');

describe('electron runtime helpers', () => {
  it('derives the packaged UI origin from the actual bound server port', () => {
    const server = {
      address: () => ({ address: '127.0.0.1', port: 53127 }),
    };

    expect(getStaticServerOrigin(server, '127.0.0.1')).toBe(
      'http://127.0.0.1:53127'
    );
  });

  it('rejects non-string remote clipboard payloads before writing to native clipboard', () => {
    expect(normalizeRemoteClipboardMessage('copy me')).toBe('copy me');
    expect(normalizeRemoteClipboardMessage('')).toBe('');
    expect(normalizeRemoteClipboardMessage(null)).toBeNull();
    expect(normalizeRemoteClipboardMessage({ text: 'bad' })).toBeNull();
  });
});
