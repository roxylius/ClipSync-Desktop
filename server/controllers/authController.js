const passport = require('passport');
const User = require('../schema/user');

const signup = async (req, res, next) => {
  const { email, password, name } = req.body;

  try {
    const foundUser = await User.findOne({ email });
    if (foundUser) {
      return res.status(401).json({ message: 'The email already exists!' });
    }

    const newUser = new User({ email, name, provider: 'local' });

    // register() is from passport-local-mongoose — hashes password internally
    User.register(newUser, password, (err, user) => {
      if (err) {
        return res.status(401).json(err);
      }
      // Auto-login after signup so the user doesn't have to authenticate twice
      passport.authenticate('local')(req, res, () => {
        res.status(200).json({ message: 'User Authenticated!' });
      });
    });
  } catch (err) {
    next(err);
  }
};

const login = (req, res, next) => {
  const { email, password } = req.body;
  const user = new User({ email, password });

  req.logIn(user, (err) => {
    if (err) {
      return res.status(403).json(err);
    }
    passport.authenticate('local', {
      failureRedirect: '/api/auth/login/fail',
      successRedirect: '/api/auth/login/success',
    })(req, res);
  });
};

const loginSuccess = (req, res) => {
  res.status(200).json({ message: 'Authentication Successful!' });
};

const loginFail = (req, res) => {
  res.status(401).json({ message: 'Authentication Failed!' });
};

const logout = (req, res) => {
  req.logOut((err) => {
    if (err) {
      return res.status(500).json({ message: 'Unable to Logout' });
    }
    // Destroy session after logout to clear server-side state and prevent reuse
    req.session.destroy((destroyErr) => {
      if (destroyErr) console.error('Session destroy error:', destroyErr);
      res.status(200).json({ message: 'User Logged Out' });
    });
  });
};

// OAuth callbacks redirect to the client app — session cookie is already set by passport
const googleCallback = (req, res) => {
  res.redirect(process.env.CLIENT_URL || '/');
};

const googleFail = (req, res) => {
  res.status(401).json({ message: 'Google authentication failed' });
};

const githubCallback = (req, res) => {
  res.redirect(process.env.CLIENT_URL || '/');
};

const githubFail = (req, res) => {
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
