const express = require('express');
const router = express.Router();
const passport = require('passport');
const { githubCallback, githubConnectInit } = require('../controllers/git.controller');

router.get('/github', passport.authenticate('github', { scope: ['user:email', 'repo'] }));
router.get('/github/connect', githubConnectInit, passport.authenticate('github', { scope: ['user:email', 'repo'] }));
router.get('/github/callback', passport.authenticate('github', { failureRedirect: `${process.env.CLIENT_URL}/auth?error=GitHub+auth+failed` }), githubCallback);

module.exports = router;
