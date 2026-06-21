const {
  DEFAULT_STATIC_SERVER_PORT,
  getStaticServerPort,
  getStaticServerOrigin,
  normalizeRemoteClipboardMessage,
  readClipboardTextSafely,
  startClipboardListenerSafely,
  writeClipboardTextSafely,
} = require('../../public/electronRuntime');

describe('electron runtime helpers', () => {
  it('defaults packaged UI static server to the backend allowlisted port', () => {
    expect(getStaticServerPort()).toBe(DEFAULT_STATIC_SERVER_PORT);
    expect(getStaticServerPort('')).toBe(DEFAULT_STATIC_SERVER_PORT);
    expect(getStaticServerPort('not-a-port')).toBe(DEFAULT_STATIC_SERVER_PORT);
    expect(getStaticServerPort('65000')).toBe(65000);
    expect(getStaticServerPort('0')).toBe(0);
  });

  it('derives the packaged UI origin from the actual bound server port', () => {
    const server = {
      address: () => ({ address: '127.0.0.1', port: 7501 }),
    };

    expect(getStaticServerOrigin(server, 'localhost')).toBe(
      'http://localhost:7501'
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
