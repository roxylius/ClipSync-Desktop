describe('config/env', () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...ORIGINAL_ENV };
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  test('exports all required env vars when present', () => {
    process.env.MONGODB_ATLAS = 'mongodb://localhost/test';
    process.env.MONGODB_SESSION = 'sessions';
    process.env.SESSION_SECRET = 'secret123';
    process.env.CLIENT_URL = 'http://localhost:3001';
    process.env.CALLBACK_URL_ORIGIN = 'http://localhost:3000';

    const { env } = require('../../config/env');

    expect(env.MONGODB_ATLAS).toBe('mongodb://localhost/test');
    expect(env.MONGODB_SESSION).toBe('sessions');
    expect(env.SESSION_SECRET).toBe('secret123');
    expect(env.CLIENT_URL).toBe('http://localhost:3001');
    expect(env.CALLBACK_URL_ORIGIN).toBe('http://localhost:3000');
    expect(env.PORT).toBe(3000);
    expect(env.SESSION_COOKIE_NAME).toBe('clipsync.sid');
    expect(env.SESSION_COOKIE_SECURE).toBe(false);
  });

  test('throws when required var is missing', () => {
    delete process.env.MONGODB_ATLAS;
    delete process.env.MONGODB_SESSION;
    delete process.env.SESSION_SECRET;
    delete process.env.CLIENT_URL;
    delete process.env.CALLBACK_URL_ORIGIN;

    expect(() => require('../../config/env')).toThrow('Missing required environment variables');
  });

  test('uses PORT from env when provided', () => {
    process.env.MONGODB_ATLAS = 'mongodb://localhost/test';
    process.env.MONGODB_SESSION = 'sessions';
    process.env.SESSION_SECRET = 'secret123';
    process.env.CLIENT_URL = 'http://localhost:3001';
    process.env.CALLBACK_URL_ORIGIN = 'http://localhost:3000';
    process.env.PORT = '4000';

    const { env } = require('../../config/env');

    expect(env.PORT).toBe(4000);
  });

  test('parses session cookie env options', () => {
    process.env.MONGODB_ATLAS = 'mongodb://localhost/test';
    process.env.MONGODB_SESSION = 'sessions';
    process.env.SESSION_SECRET = 'secret123';
    process.env.CLIENT_URL = 'http://localhost:3001';
    process.env.CALLBACK_URL_ORIGIN = 'http://localhost:3000';
    process.env.SESSION_COOKIE_NAME = 'custom.sid';
    process.env.SESSION_COOKIE_SECURE = 'true';

    const { env } = require('../../config/env');

    expect(env.SESSION_COOKIE_NAME).toBe('custom.sid');
    expect(env.SESSION_COOKIE_SECURE).toBe(true);
  });
});
