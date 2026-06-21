const DEFAULT_CLIENT_ORIGINS = Object.freeze([
  'http://localhost:3001',
  'http://localhost:4444',
  'http://localhost:7501',
  'http://127.0.0.1:7501',
]);

const createAllowedOrigins = (env = {}) =>
  Array.from(
    new Set([...DEFAULT_CLIENT_ORIGINS, env.CLIENT_URL].filter(Boolean))
  );

module.exports = {
  DEFAULT_CLIENT_ORIGINS,
  createAllowedOrigins,
};
