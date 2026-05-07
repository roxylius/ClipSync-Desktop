const express = require('express');
const passport = require('passport');
const {
  signup,
  login,
  loginSuccess,
  loginFail,
  logout,
  googleCallback,
  googleFail,
  githubCallback,
  githubFail,
} = require('../controllers/authController');

const router = express.Router();

router.post('/signup', signup);
router.post('/login', login);
router.get('/login/success', loginSuccess);
router.get('/login/fail', loginFail);
router.delete('/logout', logout);

router.get(
  '/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);
router.get(
  '/google/redirect',
  passport.authenticate('google', { failureRedirect: '/api/auth/google/fail' }),
  googleCallback
);
router.get('/google/fail', googleFail);

router.get('/github', passport.authenticate('github'));
router.get(
  '/github/redirect',
  passport.authenticate('github', {
    failureRedirect: '/api/auth/github/fail',
  }),
  githubCallback
);
router.get('/github/fail', githubFail);

module.exports = router;
