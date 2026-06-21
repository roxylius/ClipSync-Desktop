const crypto = require('crypto');

const SYNC_TOKEN_PURPOSE = 'clipsync-sync';
const DEFAULT_SYNC_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_SYNC_TOKEN_LENGTH = 4096;
const MAX_SYNC_TOKEN_PAYLOAD_LENGTH = 2048;
const MAX_SYNC_TOKEN_SIGNATURE_LENGTH = 128;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

const encodeBase64Url = (value) =>
  Buffer.from(value).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

const decodeBase64Url = (value) => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(`${normalized}${padding}`, 'base64').toString('utf8');
};

const signPayload = (encodedPayload, secret) =>
  encodeBase64Url(crypto.createHmac('sha256', secret).update(encodedPayload).digest());

const timingSafeEqualString = (left, right) => {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
};

const signSyncToken = ({
  userId,
  secret,
  now = Date.now(),
  ttlMs = DEFAULT_SYNC_TOKEN_TTL_MS,
  purpose = SYNC_TOKEN_PURPOSE,
}) => {
  if (!secret || typeof secret !== 'string') {
    throw new Error('sync token secret is required');
  }
  if (!userId) {
    throw new Error('sync token userId is required');
  }

  const issuedAt = now;
  const expiresAt = now + ttlMs;
  const payload = {
    userId: String(userId),
    issuedAt,
    expiresAt,
    purpose,
  };
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = signPayload(encodedPayload, secret);

  return `${encodedPayload}.${signature}`;
};

const verifySyncToken = (
  token,
  { secret, now = Date.now(), purpose = SYNC_TOKEN_PURPOSE } = {}
) => {
  if (!secret || typeof secret !== 'string') {
    return { valid: false, reason: 'missing_secret' };
  }
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'malformed' };
  }
  if (token.length > MAX_SYNC_TOKEN_LENGTH) {
    return { valid: false, reason: 'malformed' };
  }

  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: 'malformed' };
  }

  const [encodedPayload, signature] = parts;
  if (
    encodedPayload.length > MAX_SYNC_TOKEN_PAYLOAD_LENGTH ||
    signature.length > MAX_SYNC_TOKEN_SIGNATURE_LENGTH ||
    !BASE64URL_PATTERN.test(encodedPayload) ||
    !BASE64URL_PATTERN.test(signature)
  ) {
    return { valid: false, reason: 'malformed' };
  }

  const expectedSignature = signPayload(encodedPayload, secret);
  if (!timingSafeEqualString(signature, expectedSignature)) {
    return { valid: false, reason: 'bad_signature' };
  }

  let payload;
  try {
    payload = JSON.parse(decodeBase64Url(encodedPayload));
  } catch (error) {
    return { valid: false, reason: 'malformed' };
  }

  if (
    !payload ||
    !payload.userId ||
    typeof payload.issuedAt !== 'number' ||
    typeof payload.expiresAt !== 'number' ||
    typeof payload.purpose !== 'string'
  ) {
    return { valid: false, reason: 'malformed' };
  }

  if (payload.purpose !== purpose) {
    return { valid: false, reason: 'wrong_purpose' };
  }

  if (payload.expiresAt <= now) {
    return { valid: false, reason: 'expired' };
  }

  return {
    valid: true,
    payload,
  };
};

module.exports = {
  DEFAULT_SYNC_TOKEN_TTL_MS,
  SYNC_TOKEN_PURPOSE,
  signSyncToken,
  verifySyncToken,
};
