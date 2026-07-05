const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth.middleware');
const { 
  checkUsername, 
  uploadAvatar, 
  setupProfile, 
  getProfile, 
  getProfileByUsername, 
  updateProfile, 
  getExplore, 
  toggleFollowUser,
  searchUsers,
  getFollowers,
  getFollowing,
  reportUser,
  upload 
} = require('../controllers/profile.controller');

router.get('/check-username/:username', verifyToken, checkUsername);
router.post('/upload-avatar', verifyToken, upload.single('avatar'), uploadAvatar);
router.post('/setup', verifyToken, setupProfile);
router.get('/me', verifyToken, getProfile);
router.get('/me/followers', verifyToken, getFollowers);
router.get('/me/following', verifyToken, getFollowing);
router.get('/explore', verifyToken, getExplore);
router.get('/search', verifyToken, searchUsers);
router.get('/view/:username', verifyToken, getProfileByUsername);
router.put('/update', verifyToken, updateProfile);
router.post('/:targetUserId/follow', verifyToken, toggleFollowUser);
router.post('/:username/report', verifyToken, reportUser);

module.exports = router;