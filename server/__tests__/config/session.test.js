jest.mock('express-session', () => jest.fn(() => 'session-middleware'));

jest.mock('connect-mongodb-session', () => () =>
  jest.fn().mockImplementation(() => ({
    on: jest.fn(),
  }))
);

const session = require('express-session');
const { createSessionMiddleware } = require('../../config/session');

describe('config/session', () => {
  beforeEach(() => {
    session.mockClear();
  });

  test('uses a named non-secure local cookie by default', () => {
    const middleware = createSessionMiddleware({
      mongoUri: 'mongodb://localhost/test',
      collectionName: 'sessions',
      secret: 'secret',
    });

    expect(middleware).toBe('session-middleware');
    expect(session).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'clipsync.sid',
        cookie: expect.objectContaining({
          sameSite: 'lax',
          secure: false,
        }),
      })
    );
  });

  test('uses secure cross-site cookie settings when explicitly enabled', () => {
    createSessionMiddleware({
      mongoUri: 'mongodb://localhost/test',
      collectionName: 'sessions',
      secret: 'secret',
      cookieName: 'custom.sid',
      cookieSecure: true,
    });

    expect(session).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'custom.sid',
        cookie: expect.objectContaining({
          sameSite: 'none',
          secure: true,
        }),
      })
    );
  });
});
