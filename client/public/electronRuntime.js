const normalizeRemoteClipboardMessage = (message) =>
  typeof message === 'string' ? message : null;

const DEFAULT_STATIC_SERVER_PORT = 7501;

const getStaticServerPort = (
  configuredPort,
  defaultPort = DEFAULT_STATIC_SERVER_PORT
) => {
  if (
    configuredPort === undefined ||
    configuredPort === null ||
    configuredPort === ''
  ) {
    return defaultPort;
  }

  const parsedPort = Number(configuredPort);
  if (
    Number.isInteger(parsedPort) &&
    parsedPort >= 0 &&
    parsedPort <= 65535
  ) {
    return parsedPort;
  }

  return defaultPort;
};

const getStaticServerOrigin = (server, host) => {
  const address = server.address();
  const port = typeof address === 'object' ? address.port : null;

  if (!port) {
    throw new Error('Static server did not expose a bound port');
  }

  return `http://${host}:${port}`;
};

const warnRuntimeFailure = (logger, message, error) => {
  if (logger && typeof logger.warn === 'function') {
    logger.warn(message, error);
  }
};

const readClipboardTextSafely = (electronClipboard, logger = console) => {
  try {
    return { ok: true, text: electronClipboard.readText() };
  } catch (error) {
    warnRuntimeFailure(logger, 'desktop_clipboard_read_failed', error);
    return { ok: false, text: null };
  }
};

const writeClipboardTextSafely = (
  electronClipboard,
  message,
  logger = console
) => {
  try {
    electronClipboard.writeText(message);
    return true;
  } catch (error) {
    warnRuntimeFailure(logger, 'desktop_clipboard_write_failed', error);
    return false;
  }
};

const startClipboardListenerSafely = (
  listener,
  onChange,
  logger = console
) => {
  try {
    listener.startListening();
    listener.on('change', onChange);
    return true;
  } catch (error) {
    warnRuntimeFailure(logger, 'desktop_clipboard_listener_failed', error);
    return false;
  }
};

module.exports = {
  DEFAULT_STATIC_SERVER_PORT,
  getStaticServerPort,
  getStaticServerOrigin,
  normalizeRemoteClipboardMessage,
  readClipboardTextSafely,
  startClipboardListenerSafely,
  writeClipboardTextSafely,
};
