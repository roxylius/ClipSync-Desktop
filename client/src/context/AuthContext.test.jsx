import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { authApi } from '../api/authApi';
import clipSyncBridge from '../electron/clipSyncBridge';
import { AuthProvider, useAuth } from './AuthContext';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('../api/authApi', () => ({
  authApi: {
    getUser: jest.fn(),
    logout: jest.fn(),
  },
}));

jest.mock('../electron/clipSyncBridge', () => ({
  __esModule: true,
  default: {
    removeUser: jest.fn(),
    sendUserData: jest.fn(),
  },
}));

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('AuthContext graceful logout', () => {
  let container;
  let root;
  let latestAuth;
  let warnSpy;

  const CaptureAuth = () => {
    latestAuth = useAuth();
    return <span>{latestAuth.user ? latestAuth.user.name : 'signed-out'}</span>;
  };

  beforeEach(() => {
    authApi.getUser.mockResolvedValue({
      status: 200,
      data: { _id: 'u1', name: 'Pocket', email: 'pocket@example.com' },
    });
    authApi.logout.mockRejectedValue(new Error('logout endpoint unavailable'));
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    warnSpy.mockRestore();
    jest.clearAllMocks();
  });

  it('clears local auth state and persisted Electron user when backend logout rejects', async () => {
    await act(async () => {
      root.render(
        <AuthProvider>
          <CaptureAuth />
        </AuthProvider>
      );
      await flushPromises();
    });

    expect(container.textContent).toBe('Pocket');

    await act(async () => {
      await expect(latestAuth.logout()).resolves.toBeUndefined();
      await flushPromises();
    });

    expect(container.textContent).toBe('signed-out');
    expect(clipSyncBridge.removeUser).toHaveBeenCalledTimes(1);
  });
});
