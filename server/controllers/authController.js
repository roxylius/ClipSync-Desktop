const passport = require('passport');
const User = require('../schema/user');
const { logger: defaultLogger } = require('../config/logger');

const getLogger = (req) => req.log || defaultLogger;

const signup = async (req, res, next) => {
  const { email, password, name } = req.body;
  const log = getLogger(req);

  try {
    log.info('auth_signup_entered', {
      hasEmail: Boolean(email),
      hasName: Boolean(name),
    });
    const foundUser = await User.findOne({ email });
    if (foundUser) {
      log.warn('auth_signup_conflict', { hasEmail: Boolean(email) });
      return res.status(401).json({ message: 'The email already exists!' });
    }

    const newUser = new User({ email, name, provider: 'local' });

    // register() is from passport-local-mongoose — hashes password internally
    User.register(newUser, password, (err, user) => {
      if (err) {
        log.warn('auth_signup_failed', { error: err });
        return res.status(401).json(err);
      }
      // Auto-login after signup so the user doesn't have to authenticate twice
      passport.authenticate('local')(req, res, () => {
        log.info('auth_signup_exited', { userId: user.id });
        res.status(200).json({ message: 'User Authenticated!' });
      });
    });
  } catch (err) {
    log.error('auth_signup_error', { error: err });
    next(err);
  }
};

const login = (req, res, next) => {
  const { email, password } = req.body;
  const user = new User({ email, password });
  const log = getLogger(req);

  log.info('auth_login_entered', { hasEmail: Boolean(email) });

  req.logIn(user, (err) => {
    if (err) {
      log.warn('auth_login_failed', { error: err });
      return res.status(403).json(err);
    }
    log.info('auth_login_exited');
    passport.authenticate('local', {
      failureRedirect: '/api/auth/login/fail',
      successRedirect: '/api/auth/login/success',
    })(req, res);
  });
};

const loginSuccess = (req, res) => {
  getLogger(req).info('auth_login_success');
  res.status(200).json({ message: 'Authentication Successful!' });
};

const loginFail = (req, res) => {
  getLogger(req).warn('auth_login_rejected');
  res.status(401).json({ message: 'Authentication Failed!' });
};

const logout = (req, res) => {
  const log = getLogger(req);
  log.info('auth_logout_entered');

  req.logOut((err) => {
    if (err) {
      log.warn('auth_logout_failed', { error: err });
      return res.status(500).json({ message: 'Unable to Logout' });
    }
    // Destroy session after logout to clear server-side state and prevent reuse
    req.session.destroy((destroyErr) => {
      if (destroyErr) {
        log.error('auth_logout_session_destroy_failed', { error: destroyErr });
      }
      log.info('auth_logout_exited');
      res.status(200).json({ message: 'User Logged Out' });
    });
  });
};

// OAuth callbacks redirect to the client app — session cookie is already set by passport
const googleCallback = (req, res) => {
  getLogger(req).info('auth_google_callback');
  res.redirect(process.env.CLIENT_URL || '/');
};

const googleFail = (req, res) => {
  getLogger(req).warn('auth_google_failed');
  res.status(401).json({ message: 'Google authentication failed' });
};

const githubCallback = (req, res) => {
  getLogger(req).info('auth_github_callback');
  res.redirect(process.env.CLIENT_URL || '/');
};

const githubFail = (req, res) => {
  getLogger(req).warn('auth_github_failed');
  res.status(401).json({ message: 'GitHub authentication failed' });
};

module.exports = {
  signup,
  login,
  loginSuccess,
  loginFail,
  logout,
  googleCallback,
  googleFail,
  githubCallback,
  githubFail,
};
