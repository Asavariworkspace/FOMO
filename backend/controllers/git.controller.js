const passport = require('passport');
const GitHubStrategy = require('passport-github2').Strategy;
const pool = require('../db/index');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
require('dotenv').config();

// Minimal serialize/deserialize needed for OAuth session flow
passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));

// Configures GitHub OAuth strategy with client credentials
// Passes the GitHub profile and access token through to the callback handler
passport.use(new GitHubStrategy({
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
  callbackURL: 'http://localhost:5001/auth/github/callback',
  scope: ['user:email', 'repo']
},
  (accessToken, refreshToken, profile, done) => {
    return done(null, { profile, accessToken });
  }
));

// Middleware for the "connect" flow — verifies the user's JWT from the query param,
// stores their userId and intent in the session so the callback knows to link (not login)
const githubConnectInit = (req, res, next) => {
  const token = req.query.token;
  if (!token) return res.status(401).json({ message: 'No token provided' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.session.githubIntent = 'connect';
    req.session.connectUserId = decoded.id;
    req.session.save((err) => {
      if (err) return res.status(500).json({ message: 'Session error' });
      next();
    });
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

// Handles the redirect after GitHub OAuth completes
// Checks session for intent — if 'connect', links GitHub to the existing user and returns to profile-setup
// Otherwise finds existing user by email or creates a new one with auth_provider='github'
// Generates JWT and redirects to frontend with token and user info as query params
const githubCallback = async (req, res) => {
  try {
    const { profile, accessToken } = req.user;
    const githubUsername = profile.username;

    // Connect flow: link GitHub to an already-authenticated user
    if (req.session.githubIntent === 'connect') {
      const userId = req.session.connectUserId;
      delete req.session.githubIntent;
      delete req.session.connectUserId;

      await pool.query(
        'UPDATE users SET github_connected = TRUE, github_username = $1, github_token = $2 WHERE id = $3',
        [githubUsername, accessToken, userId]
      );

      return res.redirect(`${process.env.CLIENT_URL}/profile-setup?github=connected`);
    }

    // Login/signup flow
    const email = profile.emails && profile.emails.length > 0 ? profile.emails[0].value : null;
    const name = profile.displayName || profile.username;

    if (!email) {
      return res.redirect(`${process.env.CLIENT_URL}/auth?error=No public email found on your GitHub account`);
    }

    let userResult = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    let user;
    if (userResult.rows.length > 0) {
      user = userResult.rows[0];
      await pool.query(
        'UPDATE users SET github_connected = TRUE, github_username = $1, github_token = $2 WHERE id = $3',
        [githubUsername, accessToken, user.id]
      );
    } else {
      const randomPass = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomPass, 10);

      const insertResult = await pool.query(
        `INSERT INTO users (name, email, password_hash, is_verified, github_connected, github_username, github_token, auth_provider)
         VALUES ($1, $2, $3, TRUE, TRUE, $4, $5, 'github') RETURNING *`,
        [name, email, passwordHash, githubUsername, accessToken]
      );
      user = insertResult.rows[0];
    }

    const profileResult = await pool.query(
      'SELECT user_id, avatar_url FROM profiles WHERE user_id = $1',
      [user.id]
    );
    const hasProfile = profileResult.rows.length > 0;
    const avatarUrl = hasProfile ? profileResult.rows[0].avatar_url : null;

    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const params = new URLSearchParams({
      token,
      id: user.id,
      name: user.name,
      email: user.email,
      avatar_url: avatarUrl || '',
      hasProfile: hasProfile.toString()
    });

    res.redirect(`${process.env.CLIENT_URL}/auth?${params.toString()}`);
  } catch (err) {
    console.error("GitHub Auth Error:", err);
    res.redirect(`${process.env.CLIENT_URL}/auth?error=GitHub+authentication+failed`);
  }
};

module.exports = { githubCallback, githubConnectInit };