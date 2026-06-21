const {
  SYNC_TOKEN_PURPOSE,
  signSyncToken,
  verifySyncToken,
} = require('../../services/syncToken');

describe('syncToken service', () => {
  const secret = 'test-session-secret';
  const now = 1_700_000_000_000;

  test('signs and verifies a scoped sync token', () => {
    const token = signSyncToken({
      userId: 'user-123',
      secret,
      now,
      ttlMs: 60_000,
    });

    expect(verifySyncToken(token, { secret, now: now + 1_000 })).toEqual({
      valid: true,
      payload: {
        userId: 'user-123',
        issuedAt: now,
        expiresAt: now + 60_000,
        purpose: SYNC_TOKEN_PURPOSE,
      },
    });
  });

  test('rejects malformed, expired, wrong-purpose, and bad-signature tokens', () => {
    const token = signSyncToken({
      userId: 'user-123',
      secret,
      now,
      ttlMs: 60_000,
    });

    const [encodedPayload] = token.split('.');
    const wrongPurposeToken = signSyncToken({
      userId: 'user-123',
      secret,
      now,
      ttlMs: 60_000,
      purpose: 'wrong-purpose',
    });

    expect(verifySyncToken('not-a-token', { secret, now })).toEqual({
      valid: false,
      reason: 'malformed',
    });
    expect(verifySyncToken(token, { secret, now: now + 60_001 })).toEqual({
      valid: false,
      reason: 'expired',
    });
    expect(verifySyncToken(wrongPurposeToken, { secret, now })).toEqual({
      valid: false,
      reason: 'wrong_purpose',
    });
    expect(verifySyncToken(`${encodedPayload}.bad-signature`, { secret, now })).toEqual({
      valid: false,
      reason: 'bad_signature',
    });
  });

  test('rejects oversized token segments before decoding the payload', () => {
    const oversizedPayload = 'a'.repeat(4097);

    expect(verifySyncToken(`${oversizedPayload}.signature`, { secret, now })).toEqual({
      valid: false,
      reason: 'malformed',
    });
  });

  test('rejects a bad signature before parsing malformed JSON payloads', () => {
    const malformedJsonPayload = Buffer.from('{"userId"', 'utf8').toString('base64url');

    expect(verifySyncToken(`${malformedJsonPayload}.bad-signature`, { secret, now })).toEqual({
      valid: false,
      reason: 'bad_signature',
    });
  });
});
