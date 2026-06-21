const errorHandler = require('../../middleware/errorHandler');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe('errorHandler middleware', () => {
  test('logs the error with request context and returns a safe 500 response', () => {
    const err = new Error('database password leaked in failure detail');
    const req = {
      id: 'req-500',
      method: 'GET',
      originalUrl: '/api/user',
      log: { error: jest.fn() },
    };
    const res = createResponse();

    errorHandler(err, req, res, jest.fn());

    expect(req.log.error).toHaveBeenCalledWith(
      'request_failed',
      expect.objectContaining({
        requestId: 'req-500',
        method: 'GET',
        path: '/api/user',
        statusCode: 500,
        error: err,
      })
    );
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Internal Server Error',
      requestId: 'req-500',
    });
  });

  test('preserves client-safe error messages for 4xx responses', () => {
    const err = Object.assign(new Error('Authentication required'), {
      status: 401,
    });
    const log = { warn: jest.fn(), error: jest.fn() };
    const req = {
      id: 'req-401',
      method: 'GET',
      originalUrl: '/api/user',
      log,
    };
    const res = createResponse();

    errorHandler(err, req, res, jest.fn());

    expect(log.warn).toHaveBeenCalledWith(
      'request_failed',
      expect.objectContaining({
        requestId: 'req-401',
        method: 'GET',
        path: '/api/user',
        statusCode: 401,
        error: err,
      })
    );
    expect(log.error).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Authentication required',
      requestId: 'req-401',
    });
  });

  test('delegates to Express default error handler after headers are sent', () => {
    const err = new Error('late failure');
    const next = jest.fn();
    const req = {
      id: 'req-late',
      method: 'GET',
      originalUrl: '/api/user',
      log: { warn: jest.fn(), error: jest.fn() },
    };
    const res = {
      headersSent: true,
      status: jest.fn(),
      json: jest.fn(),
    };

    errorHandler(err, req, res, next);

    expect(next).toHaveBeenCalledWith(err);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });
});
