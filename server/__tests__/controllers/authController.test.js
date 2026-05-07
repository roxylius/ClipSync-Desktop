const { getUser } = require('../../controllers/userController');
const { logout } = require('../../controllers/authController');

describe('userController.getUser', () => {
  test('returns authenticated user as JSON', () => {
    const mockUser = { _id: 'abc123', name: 'Test', email: 'test@test.com' };
    const req = {
      isAuthenticated: () => true,
      user: mockUser,
    };
    const json = jest.fn();
    const res = { status: jest.fn(() => ({ json })) };

    getUser(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith(mockUser);
  });
});

describe('authController.logout', () => {
  test('destroys session and returns 200', () => {
    const destroy = jest.fn((cb) => cb(null));
    const req = {
      logOut: jest.fn((cb) => cb(null)),
      session: { destroy },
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
    const req = {
      logOut: jest.fn((cb) => cb(new Error('logout failed'))),
      session: { destroy: jest.fn() },
    };
    const json = jest.fn();
    const res = { status: jest.fn(() => ({ json })) };

    logout(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ message: 'Unable to Logout' });
  });
});
