// Fail fast — server can't function without these
const REQUIRED = [
  'MONGODB_ATLAS',
  'MONGODB_SESSION',
  'SESSION_SECRET',
  'CLIENT_URL',
  'CALLBACK_URL_ORIGIN',
];

const missing = REQUIRED.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missing.join(', ')}`
  );
}

const parseBoolean = (value, fallback) => {
  if (value === undefined) return fallback;
  return value === 'true';
};

const env = {
  MONGODB_ATLAS: process.env.MONGODB_ATLAS,
  MONGODB_SESSION: process.env.MONGODB_SESSION,
  SESSION_SECRET: process.env.SESSION_SECRET,
  CLIENT_URL: process.env.CLIENT_URL,
  CALLBACK_URL_ORIGIN: process.env.CALLBACK_URL_ORIGIN,
  PORT: parseInt(process.env.PORT, 10) || 3000,
  SESSION_COOKIE_NAME: process.env.SESSION_COOKIE_NAME || 'clipsync.sid',
  SESSION_COOKIE_SECURE: parseBoolean(
    process.env.SESSION_COOKIE_SECURE,
    process.env.NODE_ENV === 'production'
  ),
  // OAuth keys default to empty — passport skips strategy registration when blank
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID || '',
  GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET || '',
};

module.exports = { env };
