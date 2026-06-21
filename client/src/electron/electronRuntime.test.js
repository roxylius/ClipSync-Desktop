const {
  getStaticServerOrigin,
  normalizeRemoteClipboardMessage,
  readClipboardTextSafely,
  startClipboardListenerSafely,
  writeClipboardTextSafely,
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

  it('guards expected native clipboard read, write, and listener failures', () => {
    const logger = { warn: jest.fn() };

    expect(
      readClipboardTextSafely({
        readText: () => {
          throw new Error('clipboard read unavailable');
        },
      }, logger)
    ).toEqual({ ok: false, text: null });

    expect(
      writeClipboardTextSafely(
        {
          writeText: () => {
            throw new Error('clipboard write unavailable');
          },
        },
        'copy me',
        logger
      )
    ).toBe(false);

    expect(
      startClipboardListenerSafely(
        {
          startListening: () => {
            throw new Error('listener unavailable');
          },
          on: jest.fn(),
        },
        jest.fn(),
        logger
      )
    ).toBe(false);

    expect(logger.warn).toHaveBeenCalledTimes(3);
  });
});
