import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import useServerStatus from './useServerStatus';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('useServerStatus', () => {
  let container;
  let root;
  let currentStatus;
  const originalFetch = global.fetch;

  const Probe = () => {
    currentStatus = useServerStatus();
    return null;
  };

  beforeEach(() => {
    currentStatus = null;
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
    global.fetch = originalFetch;
  });

  test('marks the server online only when the health response is ok', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true });

    act(() => {
      root.render(<Probe />);
    });

    await act(async () => {
      await currentStatus.checkServer();
    });

    expect(global.fetch).toHaveBeenCalledWith(process.env.REACT_APP_SERVER_URL, {
      cache: 'no-store',
    });
    expect(currentStatus.serverOnline).toBe(true);
    expect(currentStatus.isCheckingServer).toBe(false);
  });

  test('marks the server offline when the health response is not ok', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false });

    act(() => {
      root.render(<Probe />);
    });

    await act(async () => {
      await currentStatus.checkServer();
    });

    expect(currentStatus.serverOnline).toBe(false);
    expect(currentStatus.isCheckingServer).toBe(false);
  });
});
