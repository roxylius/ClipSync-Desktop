const SENSITIVE_KEYS = new Set([
  'authorization',
  'cookie',
  'cookies',
  'set-cookie',
  'password',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'session',
  'clipboard',
  'clipboardContent',
  'content',
  'message',
]);

const LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const serializeError = (error) => ({
  name: error.name,
  message: error.message,
  stack: error.stack,
  status: error.status || error.statusCode,
});

const redactSensitive = (value) => {
  if (value instanceof Error) {
    return serializeError(value);
  }

  if (Array.isArray(value)) {
    return value.map(redactSensitive);
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  return Object.entries(value).reduce((acc, [key, currentValue]) => {
    if (SENSITIVE_KEYS.has(key) || SENSITIVE_KEYS.has(key.toLowerCase())) {
      acc[key] = '[REDACTED]';
      return acc;
    }
    acc[key] = redactSensitive(currentValue);
    return acc;
  }, {});
};

const createLogger = ({
  service = 'clipsync-server',
  level = process.env.LOG_LEVEL || 'info',
  stream = process.stdout,
  errorStream,
  bindings = {},
} = {}) => {
  const minLevel = LEVELS[level] || LEVELS.info;
  const outputStream = stream;
  const failureStream = errorStream || outputStream;

  const write = (entryLevel, msg, meta = {}) => {
    if (LEVELS[entryLevel] < minLevel) return;

    const safeMeta = redactSensitive(meta);
    const entry = {
      time: new Date().toISOString(),
      level: entryLevel,
      service,
      msg,
      ...bindings,
      ...safeMeta,
    };
    const target = entryLevel === 'error' ? failureStream : outputStream;
    target.write(`${JSON.stringify(entry)}\n`);
  };

  return {
    debug: (msg, meta) => write('debug', msg, meta),
    info: (msg, meta) => write('info', msg, meta),
    warn: (msg, meta) => write('warn', msg, meta),
    error: (msg, meta) => write('error', msg, meta),
    child: (childBindings) =>
      createLogger({
        service,
        level,
        stream: outputStream,
        errorStream: failureStream,
        bindings: { ...bindings, ...childBindings },
      }),
  };
};

const logger = createLogger();

module.exports = { createLogger, logger, redactSensitive };
