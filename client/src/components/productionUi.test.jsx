import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import Signup from './signup';
import ClipB from './clipboard';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mockLogout = jest.fn();
const mockRefreshSession = jest.fn();
const mockStartSync = jest.fn();
const mockStopSync = jest.fn();
const mockCheckServer = jest.fn();
let mockServerStatus = {
  serverOnline: true,
  isOnline: true,
  isCheckingServer: false,
};
let mockClipboardSyncState = {
  syncError: null,
  syncStatus: 'connected',
  syncStatusLabel: 'Connected',
};

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { name: 'Pocket Mac', email: 'designer@clipsync.local' },
    logout: mockLogout,
    refreshSession: mockRefreshSession,
  }),
}));

jest.mock('../hooks/useAuthSession', () => ({
  __esModule: true,
  default: () => ({
    user: { name: 'Pocket Mac', email: 'designer@clipsync.local' },
    loading: false,
  }),
}));

jest.mock('../hooks/useClipboardSync', () => ({
  __esModule: true,
  default: () => ({
    devices: [
      {
        device_id: 'android-ime',
        deviceName: 'Android emulator',
        deviceType: 'android',
        isMobile: true,
      },
      {
        device_id: 'desktop-mac',
        deviceName: 'Mac desktop',
        deviceType: 'desktop',
        isMobile: false,
      },
    ],
    isRunning: true,
    startSync: mockStartSync,
    stopSync: mockStopSync,
    ...mockClipboardSyncState,
  }),
}));

jest.mock('../hooks/useServerStatus', () => ({
  __esModule: true,
  default: () => ({
    ...mockServerStatus,
    checkServer: mockCheckServer,
  }),
}));

const findByText = (container, matcher, selector = '*') =>
  Array.from(container.querySelectorAll(selector)).find((element) =>
    matcher.test(element.textContent),
  );

describe('production UI redesign', () => {
  let container;
  let root;

  beforeEach(() => {
    mockLogout.mockClear();
    mockRefreshSession.mockClear();
    mockStartSync.mockClear();
    mockStopSync.mockClear();
    mockCheckServer.mockClear();
    mockServerStatus = {
      serverOnline: true,
      isOnline: true,
      isCheckingServer: false,
    };
    mockClipboardSyncState = {
      syncError: null,
      syncStatus: 'connected',
      syncStatusLabel: 'Connected',
    };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
    root = null;
  });

  test('signup uses the redesigned account shell and can switch to login', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <Signup />
        </MemoryRouter>,
      );
    });

    const shell = container.querySelector('[data-testid="auth-shell"]');
    expect(shell).not.toBeNull();
    expect(shell.classList.contains('cs-auth-page')).toBe(true);
    expect(container.textContent).toMatch(/create account/i);
    expect(container.textContent).toMatch(/copy here\. paste there\./i);
    expect(container.textContent).toMatch(/shared clipboard/i);
    expect(container.textContent).toMatch(/desktop/i);
    expect(container.textContent).toMatch(/android/i);
    expect(container.textContent).toMatch(/copy and paste anywhere/i);
    expect(container.textContent).not.toMatch(/socket|room|ime|backend/i);

    const loginToggle = Array.from(container.querySelectorAll('button')).find((button) =>
      /login/i.test(button.textContent),
    );
    act(() => {
      loginToggle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(container.textContent).toMatch(/return to sync/i);
  });

  test('clipboard dashboard keeps service controls and device presence in the redesigned shell', () => {
    act(() => {
      root.render(<ClipB />);
    });

    const dashboard = container.querySelector('[data-testid="clipboard-dashboard"]');
    expect(dashboard).not.toBeNull();
    expect(dashboard.classList.contains('cs-dashboard-page')).toBe(true);
    const brandLogo = container.querySelector('.cs-nav-brand img');
    expect(brandLogo).not.toBeNull();
    expect(brandLogo.getAttribute('src')).toMatch(/logo-icon\.png$/);
    expect(container.textContent).toMatch(/stop service/i);
    expect(container.textContent).toMatch(/server status/i);
    expect(container.textContent).toMatch(/sync status/i);
    expect(container.textContent).toMatch(/connected/i);
    expect(container.textContent).toMatch(/android emulator/i);
    expect(container.textContent).toMatch(/mac desktop/i);
    expect(container.textContent).toMatch(/shared clipboard/i);
    expect(container.textContent).toMatch(/copy on one device and paste on another/i);
    expect(container.textContent).toMatch(/sync settings/i);
    expect(container.textContent).not.toMatch(/socket|ime|backend|runtime settings|background path/i);
  });

  test('dashboard actions still call service, profile, and logout handlers', () => {
    act(() => {
      root.render(<ClipB />);
    });

    const stopButton = findByText(container, /stop service/i, 'button');
    act(() => {
      stopButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(mockStopSync).toHaveBeenCalledTimes(1);
    expect(mockStartSync).not.toHaveBeenCalled();

    const profileButton = findByText(container, /profile/i, 'button');
    const profileCard = container.querySelector('#clipsync-profile-card');
    expect(profileButton.getAttribute('aria-controls')).toBe('clipsync-profile-card');
    expect(profileButton.getAttribute('aria-expanded')).toBe('false');
    expect(profileCard.hidden).toBe(true);

    act(() => {
      profileButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(profileButton.getAttribute('aria-expanded')).toBe('true');
    expect(profileCard.hidden).toBe(false);
    expect(container.textContent).toMatch(/signed in as/i);
    expect(container.textContent).toMatch(/designer@clipsync.local/i);

    const logoutLink = findByText(container, /logout/i, 'a');
    act(() => {
      logoutLink.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  test('server recovery controls still call status checks when offline', () => {
    mockServerStatus = {
      serverOnline: null,
      isOnline: false,
      isCheckingServer: false,
    };

    act(() => {
      root.render(<ClipB />);
    });

    const checkStatusButton = findByText(container, /check status/i, 'button');
    act(() => {
      checkStatusButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const retryButton = findByText(container, /retry status/i, 'button');
    act(() => {
      retryButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(mockCheckServer).toHaveBeenCalledTimes(2);
    expect(container.textContent).toMatch(/offline mode/i);
  });

  test('check status button shows a loading animation while checking server status', () => {
    mockServerStatus = {
      serverOnline: null,
      isOnline: true,
      isCheckingServer: true,
    };

    act(() => {
      root.render(<ClipB />);
    });

    const checkStatusButton = findByText(container, /checking/i, 'button');

    expect(checkStatusButton).not.toBeNull();
    expect(checkStatusButton.disabled).toBe(true);
    expect(checkStatusButton.getAttribute('aria-busy')).toBe('true');
    expect(checkStatusButton.classList.contains('is-loading')).toBe(true);
    expect(checkStatusButton.querySelector('.cs-check-status-spinner')).not.toBeNull();
  });

  test('check status button hides after a known server status', () => {
    mockServerStatus = {
      serverOnline: true,
      isOnline: true,
      isCheckingServer: false,
    };

    act(() => {
      root.render(<ClipB />);
    });

    expect(findByText(container, /check status/i, 'button')).toBeUndefined();
    expect(container.textContent).toMatch(/server status/i);
    expect(container.textContent).toMatch(/online/i);
  });

  test('clipboard dashboard surfaces sync transport errors without redesigning the shell', () => {
    mockClipboardSyncState = {
      syncError: 'Clipboard copied while sync is disconnected. It was not sent.',
      syncStatus: 'disconnected',
      syncStatusLabel: 'Disconnected',
    };

    act(() => {
      root.render(<ClipB />);
    });

    expect(container.textContent).toMatch(/sync status/i);
    expect(container.textContent).toMatch(/disconnected/i);
    expect(container.textContent).toMatch(/clipboard copied while sync is disconnected/i);
  });
});
