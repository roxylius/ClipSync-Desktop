const request = require('supertest');
const express = require('express');
const requestContext = require('../../middleware/requestContext');

const createTestApp = (logger) => {
  const app = express();
  app.use(requestContext({ logger }));
  app.get('/health', (req, res) => {
    res.status(204).end();
  });
  return app;
};

describe('requestContext middleware', () => {
  test('uses incoming x-request-id and writes it to the response', async () => {
    const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const app = createTestApp(logger);

    const response = await request(app)
      .get('/health')
      .set('x-request-id', 'incoming-request-id');

    expect(response.headers['x-request-id']).toBe('incoming-request-id');
    expect(logger.info).toHaveBeenCalledWith(
      'http_request_started',
      expect.objectContaining({
        requestId: 'incoming-request-id',
        method: 'GET',
        path: '/health',
      })
    );
    expect(logger.info).toHaveBeenCalledWith(
      'http_request_completed',
      expect.objectContaining({
        requestId: 'incoming-request-id',
        statusCode: 204,
        durationMs: expect.any(Number),
      })
    );
  });

  test('generates a request id when one is missing', async () => {
    const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const app = createTestApp(logger);

    const response = await request(app).get('/health');

    expect(response.headers['x-request-id']).toEqual(expect.any(String));
    expect(response.headers['x-request-id'].length).toBeGreaterThan(8);
  });
});
