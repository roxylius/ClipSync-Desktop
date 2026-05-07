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
    const req = { isAuthenticated: () => false };
    const json = jest.fn();
    const res = { status: jest.fn(() => ({ json })) };
    const next = jest.fn();

    requireAuth(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ message: 'Authentication required' });
  });
});
