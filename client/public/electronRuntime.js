const normalizeRemoteClipboardMessage = (message) =>
  typeof message === 'string' ? message : null;

const getStaticServerOrigin = (server, host) => {
  const address = server.address();
  const port = typeof address === 'object' ? address.port : null;

  if (!port) {
    throw new Error('Static server did not expose a bound port');
  }

  return `http://${host}:${port}`;
};

module.exports = {
  getStaticServerOrigin,
  normalizeRemoteClipboardMessage,
};
