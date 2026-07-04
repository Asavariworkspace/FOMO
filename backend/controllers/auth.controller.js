const pool = require('../db/index');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { sendOTPEmail } = require('../utils/mailer');

// Registers a new user, hashes password, generates OTP, sends verification email
const signup = async (req, res) => {
  const { name, email, password } = req.body;
  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) return res.status(400).json({ message: 'Email already registered' });

    const password_hash = await bcrypt.hash(password, 10);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otp_expires = new Date(Date.now() + 10 * 60 * 1000);

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, otp, otp_expires)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email`,
      [name, email, password_hash, otp, otp_expires]
    );

    await sendOTPEmail(email, otp);
    res.status(201).json({ message: 'OTP sent to email', userId: result.rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Signup failed' });
  }
};

// Verifies OTP, marks user as verified
const verifyOTP = async (req, res) => {
  const { userId, otp } = req.body;
  try {
    const result = await pool.query(
      'SELECT otp, otp_expires FROM users WHERE id = $1',
      [userId]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'User not found' });

    const { otp: storedOtp, otp_expires } = result.rows[0];
    if (storedOtp !== otp) return res.status(400).json({ message: 'Invalid OTP' });
    if (new Date() > new Date(otp_expires)) return res.status(400).json({ message: 'OTP expired' });

    await pool.query(
      'UPDATE users SET is_verified = TRUE, otp = NULL, otp_expires = NULL WHERE id = $1',
      [userId]
    );

    res.json({ message: 'Email verified' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Verification failed' });
  }
};

// Logs in user, checks password, returns JWT
const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) return res.status(400).json({ message: 'Invalid credentials' });

    const user = result.rows[0];
    if (!user.is_verified) return res.status(403).json({ message: 'Email not verified' });

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(400).json({ message: 'Invalid credentials' });

    // inside login, after password match, before sending token
    const profile = await pool.query('SELECT user_id, avatar_url FROM profiles WHERE user_id = $1', [user.id]);
    const hasProfile = profile.rows.length > 0;
    const avatarUrl = hasProfile ? profile.rows[0].avatar_url : null;

    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, avatar_url: avatarUrl },
      hasProfile
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Login failed' });
  }
};

// Resends OTP if previous expired or not received
const resendOTP = async (req, res) => {
  const { userId } = req.body;
  try {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otp_expires = new Date(Date.now() + 10 * 60 * 1000);

    const result = await pool.query(
      'UPDATE users SET otp = $1, otp_expires = $2 WHERE id = $3 RETURNING email',
      [otp, otp_expires, userId]
    );

    await sendOTPEmail(result.rows[0].email, otp);
    res.json({ message: 'OTP resent' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Resend failed' });
  }
};

// Fetch account details for settings
const getAccountDetails = async (req, res) => {
  const userId = req.user.id;
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.auth_provider, u.github_username, u.github_connected, u.created_at,
              p.username, p.avatar_url
       FROM users u
       LEFT JOIN profiles p ON u.id = p.user_id
       WHERE u.id = $1`,
      [userId]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Account not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch account details' });
  }
};

// Update account email
const updateEmail = async (req, res) => {
  const userId = req.user.id;
  const { email, password } = req.body;
  
  try {
    // Check if new email is already taken
    const existing = await pool.query('SELECT id FROM users WHERE email = $1 AND id != $2', [email, userId]);
    if (existing.rows.length > 0) return res.status(400).json({ message: 'Email already taken by another account' });

    // Validate password for local login
    const userResult = await pool.query('SELECT password_hash, auth_provider FROM users WHERE id = $1', [userId]);
    const user = userResult.rows[0];
    if (user.auth_provider === 'local') {
      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) return res.status(400).json({ message: 'Incorrect password confirmation' });
    }

    await pool.query('UPDATE users SET email = $1 WHERE id = $2', [email, userId]);
    res.json({ message: 'Email updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update email' });
  }
};

// Change account password
const changePassword = async (req, res) => {
  const userId = req.user.id;
  const { currentPassword, newPassword } = req.body;

  try {
    const userResult = await pool.query('SELECT password_hash, auth_provider FROM users WHERE id = $1', [userId]);
    const user = userResult.rows[0];

    if (user.auth_provider !== 'local') {
      return res.status(400).json({ message: 'Third-party auth accounts cannot change passwords.' });
    }

    const match = await bcrypt.compare(currentPassword, user.password_hash);
    if (!match) return res.status(400).json({ message: 'Incorrect current password' });

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, userId]);
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to change password' });
  }
};

// Delete account permanently
const deleteAccount = async (req, res) => {
  const userId = req.user.id;
  const { password } = req.body;

  try {
    const userResult = await pool.query('SELECT password_hash, auth_provider FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length === 0) return res.status(404).json({ message: 'User not found' });
    const user = userResult.rows[0];

    if (user.auth_provider === 'local') {
      if (!password) return res.status(400).json({ message: 'Password confirmation required to delete account' });
      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) return res.status(400).json({ message: 'Incorrect password confirmation' });
    }

    // Delete user (cascades database-wide)
    await pool.query('DELETE FROM users WHERE id = $1', [userId]);
    res.json({ message: 'Account permanently deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete account' });
  }
};

module.exports = { 
  signup, 
  verifyOTP, 
  login, 
  resendOTP,
  getAccountDetails,
  updateEmail,
  changePassword,
  deleteAccount
};