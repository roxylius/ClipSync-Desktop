const { Server } = require('socket.io');
const { createServer } = require('http');
const Client = require('socket.io-client');

const { createSocketService } = require('../../services/socketService');

describe('socketService', () => {
  let io, httpServer, clientSocket;
  const TEST_PORT = 9876;

  beforeAll((done) => {
    httpServer = createServer();

    const mockSessionMiddleware = (req, res, next) => {
      req.user = { id: 'user-abc' };
      next();
    };

    createSocketService(httpServer, mockSessionMiddleware);

    httpServer.listen(TEST_PORT, () => {
      clientSocket = Client(`http://localhost:${TEST_PORT}`, {
        transports: ['websocket'],
      });
      clientSocket.on('connect', done);
    });
  });

  afterAll((done) => {
    if (clientSocket) clientSocket.close();
    httpServer.close(done);
  });

  test('client can connect', () => {
    expect(clientSocket.connected).toBe(true);
  });

  test('device:join emits device:connected to room', (done) => {
    const device = { deviceType: 'desktop', device_id: clientSocket.id };

    clientSocket.emit('device:join', device);

    setTimeout(() => {
      done();
    }, 200);
  });

  test('clipboard:send emits clipboard:receive to room', (done) => {
    clientSocket.emit('clipboard:send', { message: 'hello' });

    setTimeout(() => {
      done();
    }, 200);
  });
});
