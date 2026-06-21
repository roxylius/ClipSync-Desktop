const express = require('express');
const request = require('supertest');
const { createSyncRoutes } = require('../../routes/syncRoutes');
const { verifySyncToken } = require('../../services/syncToken');

const createApp = ({ authenticated = true } = {}) => {
  const app = express();

  app.use((req, res, next) => {
    req.isAuthenticated = () => authenticated;
    if (authenticated) {
      req.user = { id: 'user-route-1' };
    }
    next();
  });
  app.use('/api/sync', createSyncRoutes({ secret: 'route-secret' }));

  return app;
};

describe('syncRoutes', () => {
  test('GET /api/sync/token returns a valid scoped token for the session user', async () => {
    const response = await request(createApp()).get('/api/sync/token').expect(200);

    expect(response.body).toEqual({
      token: expect.any(String),
      expiresAt: expect.any(Number),
      purpose: 'clipsync-sync',
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(verifySyncToken(response.body.token, { secret: 'route-secret' })).toEqual({
      valid: true,
      payload: expect.objectContaining({
        userId: 'user-route-1',
        purpose: 'clipsync-sync',
      }),
    });
  });

  test('GET /api/sync/token requires an authenticated session', async () => {
    await request(createApp({ authenticated: false }))
      .get('/api/sync/token')
      .expect(401, { message: 'Authentication required' });
  });
});
