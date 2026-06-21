import io from 'socket.io-client';
import socketClient from './socketClient';

jest.mock('socket.io-client', () => jest.fn());

describe('socketClient', () => {
  afterEach(() => {
    socketClient.disconnect();
    jest.clearAllMocks();
  });

  it('keeps reconnecting while desktop sync is running', () => {
    io.mockReturnValueOnce({
      connected: false,
      disconnect: jest.fn(),
    });

    socketClient.connect();

    expect(io).toHaveBeenCalledWith(
      process.env.REACT_APP_SERVER_URL,
      expect.objectContaining({
        reconnection: true,
        reconnectionAttempts: Infinity,
      })
    );
  });

  it('disconnects a stale disconnected socket before replacing it', () => {
    const staleSocket = {
      connected: false,
      disconnect: jest.fn(),
    };
    const replacementSocket = {
      connected: false,
      disconnect: jest.fn(),
    };
    io.mockReturnValueOnce(staleSocket).mockReturnValueOnce(replacementSocket);

    expect(socketClient.connect()).toBe(staleSocket);
    expect(socketClient.connect()).toBe(replacementSocket);

    expect(staleSocket.disconnect).toHaveBeenCalledTimes(1);
    expect(io).toHaveBeenCalledTimes(2);
  });

  it('returns null instead of throwing when socket creation fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    io.mockImplementationOnce(() => {
      throw new Error('socket unavailable');
    });

    expect(socketClient.connect()).toBeNull();
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  it('swallows disconnect errors from stale sockets', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const staleSocket = {
      connected: false,
      disconnect: jest.fn(() => {
        throw new Error('disconnect unavailable');
      }),
    };
    const replacementSocket = {
      connected: false,
      disconnect: jest.fn(),
    };
    io.mockReturnValueOnce(staleSocket).mockReturnValueOnce(replacementSocket);

    expect(socketClient.connect()).toBe(staleSocket);
    expect(() => socketClient.connect()).not.toThrow();
    expect(socketClient.getSocket()).toBe(replacementSocket);
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });
});
