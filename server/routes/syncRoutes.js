const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const {
  DEFAULT_SYNC_TOKEN_TTL_MS,
  SYNC_TOKEN_PURPOSE,
  signSyncToken,
  verifySyncToken,
} = require('../services/syncToken');

const getUserId = (user) => user?.id || user?._id;

const createSyncRoutes = ({ secret, ttlMs = DEFAULT_SYNC_TOKEN_TTL_MS } = {}) => {
  const router = express.Router();

  router.get('/token', requireAuth, (req, res) => {
    const userId = getUserId(req.user);
    const now = Date.now();
    const token = signSyncToken({
      userId,
      secret,
      now,
      ttlMs,
    });
    const verified = verifySyncToken(token, { secret, now });

    res.set('Cache-Control', 'no-store');
    res.json({
      token,
      expiresAt: verified.payload.expiresAt,
      purpose: SYNC_TOKEN_PURPOSE,
    });
  });

  return router;
};

module.exports = { createSyncRoutes };
