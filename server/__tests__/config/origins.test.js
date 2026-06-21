const {
  DEFAULT_CLIENT_ORIGINS,
  createAllowedOrigins,
} = require('../../config/origins');

describe('config/origins', () => {
  test('keeps local packaged and dev origins in one shared default list', () => {
    expect(DEFAULT_CLIENT_ORIGINS).toEqual([
      'http://localhost:3001',
      'http://localhost:4444',
      'http://localhost:7501',
      'http://127.0.0.1:7501',
    ]);
  });

  test('adds CLIENT_URL once while preserving shared defaults', () => {
    expect(
      createAllowedOrigins({
        CLIENT_URL: 'http://localhost:3001',
      })
    ).toEqual(DEFAULT_CLIENT_ORIGINS);

    expect(
      createAllowedOrigins({
        CLIENT_URL: 'https://clipsync.example.com',
      })
    ).toEqual([...DEFAULT_CLIENT_ORIGINS, 'https://clipsync.example.com']);
  });
});
