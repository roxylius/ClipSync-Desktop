const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../schema/user');

const configurePassport = ({ env }) => {
  passport.use(User.createStrategy({ usernameField: 'email' }));

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id, done) => {
    try {
      const user = await User.findById(id).exec();
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  });

  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          callbackURL: env.CALLBACK_URL_ORIGIN + '/api/auth/google/redirect',
        },
        (accessToken, refreshToken, profile, cb) => {
          User.findOrCreate(
            { googleId: profile.id },
            {
              name: profile.displayName,
              email: profile.emails[0].value,
              provider: 'google',
            },
            (error, user) => cb(error, user)
          );
        }
      )
    );
  }

  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    passport.use(
      new GitHubStrategy(
        {
          clientID: env.GITHUB_CLIENT_ID,
          clientSecret: env.GITHUB_CLIENT_SECRET,
          callbackURL: env.CALLBACK_URL_ORIGIN + '/api/auth/github/redirect',
          passReqToCallback: true,
          scope: ['user:email'],
        },
        (req, accessToken, refreshToken, profile, done) => {
          User.findOrCreate(
            { githubId: profile.id },
            {
              email: profile.emails[0].value,
              name: profile.displayName,
              provider: 'github',
            },
            (err, user) => done(err, user)
          );
        }
      )
    );
  }
};

module.exports = { configurePassport };
