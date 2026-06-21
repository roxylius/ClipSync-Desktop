const { createLogger, redactSensitive } = require('../../config/logger');

describe('config/logger', () => {
  test('writes structured JSON logs with metadata', () => {
    const writes = [];
    const logger = createLogger({
      service: 'clipsync-test',
      stream: { write: (line) => writes.push(line) },
    });

    logger.info('server_started', { port: 3010, requestId: 'req-123' });

    expect(writes).toHaveLength(1);
    const entry = JSON.parse(writes[0]);
    expect(entry).toEqual(
      expect.objectContaining({
        level: 'info',
        service: 'clipsync-test',
        msg: 'server_started',
        port: 3010,
        requestId: 'req-123',
      })
    );
    expect(entry.time).toEqual(expect.any(String));
  });

  test('redacts auth, cookie, and clipboard fields recursively', () => {
    const redacted = redactSensitive({
      email: 'person@example.com',
      password: 'secret-password',
      headers: {
        authorization: 'Bearer token',
        Authorization: 'Bearer capital-token',
        cookie: 'connect.sid=abc',
        'Set-Cookie': 'connect.sid=def',
      },
      clipboardContent: 'copied secret',
      payload: {
        message: 'clipboard text',
        nested: {
          token: 'nested-token',
        },
      },
    });

    expect(redacted).toEqual({
      email: 'person@example.com',
      password: '[REDACTED]',
      headers: {
        authorization: '[REDACTED]',
        Authorization: '[REDACTED]',
        cookie: '[REDACTED]',
        'Set-Cookie': '[REDACTED]',
      },
      clipboardContent: '[REDACTED]',
      payload: {
        message: '[REDACTED]',
        nested: {
          token: '[REDACTED]',
        },
      },
    });
  });

  test('serializes errors without dropping message and stack', () => {
    const writes = [];
    const logger = createLogger({
      stream: { write: (line) => writes.push(line) },
    });
    const error = new Error('database unavailable');

    logger.error('database_connect_failed', { error });

    const entry = JSON.parse(writes[0]);
    expect(entry.error).toEqual(
      expect.objectContaining({
        name: 'Error',
        message: 'database unavailable',
      })
    );
    expect(entry.error.stack).toEqual(expect.any(String));
  });
});
