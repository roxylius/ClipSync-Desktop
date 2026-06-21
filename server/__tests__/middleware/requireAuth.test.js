const requireAuth = require('../../middleware/requireAuth');

describe('requireAuth middleware', () => {
  test('calls next() when user is authenticated', () => {
    const req = { isAuthenticated: () => true };
    const res = {};
    const next = jest.fn();

    requireAuth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  test('returns 401 JSON when user is not authenticated', () => {
    const req = {
      id: 'req-auth',
      isAuthenticated: () => false,
      method: 'GET',
      originalUrl: '/api/user',
      log: { warn: jest.fn() },
    };
    const json = jest.fn();
    const res = { status: jest.fn(() => ({ json })) };
    const next = jest.fn();

    requireAuth(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(req.log.warn).toHaveBeenCalledWith(
      'auth_required_rejected',
      expect.objectContaining({
        requestId: 'req-auth',
        method: 'GET',
        path: '/api/user',
      })
    );
    expect(res.status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ message: 'Authentication required' });
  });
});
