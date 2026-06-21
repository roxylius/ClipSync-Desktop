const { getUser } = require('../../controllers/userController');
const { logout } = require('../../controllers/authController');

describe('userController.getUser', () => {
  test('returns only safe authenticated user fields as JSON', () => {
    const mockUser = {
      _id: 'abc123',
      id: 'abc123',
      name: 'Test',
      email: 'test@test.com',
      provider: 'local',
      hash: 'password-hash',
      salt: 'password-salt',
      data: { secret: 'internal' },
    };
    const log = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const req = {
      isAuthenticated: () => true,
      user: mockUser,
      log,
    };
    const json = jest.fn();
    const res = { status: jest.fn(() => ({ json })) };

    getUser(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({
      _id: 'abc123',
      name: 'Test',
      email: 'test@test.com',
      provider: 'local',
    });
  });
});

describe('authController.logout', () => {
  test('destroys session and returns 200', () => {
    const destroy = jest.fn((cb) => cb(null));
    const log = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const req = {
      logOut: jest.fn((cb) => cb(null)),
      session: { destroy },
      log,
    };
    const json = jest.fn();
    const res = { status: jest.fn(() => ({ json })) };

    logout(req, res);

    expect(req.logOut).toHaveBeenCalled();
    expect(destroy).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ message: 'User Logged Out' });
  });

  test('returns 500 when logOut fails', () => {
    const log = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const req = {
      logOut: jest.fn((cb) => cb(new Error('logout failed'))),
      session: { destroy: jest.fn() },
      log,
    };
    const json = jest.fn();
    const res = { status: jest.fn(() => ({ json })) };

    logout(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ message: 'Unable to Logout' });
  });
});
