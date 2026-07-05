const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth.middleware');
const { 
  createPost, 
  getFeed, 
  getSavedPosts, 
  toggleSavePost, 
  toggleLikePost, 
  filterPostsByTag, 
  reportPost,
  uploadMediaFile,
  deletePost,
  incrementView,
  getPostsByUsername,
  getTrending
} = require('../controllers/post.controller');
const { uploadMedia } = require('../utils/cloudinary');

router.get('/feed', verifyToken, getFeed);
router.get('/trending', verifyToken, getTrending);
router.post('/create', verifyToken, createPost);
router.get('/saved', verifyToken, getSavedPosts);
router.get('/user/:username', verifyToken, getPostsByUsername);
router.post('/:postId/save', verifyToken, toggleSavePost);
router.post('/:postId/like', verifyToken, toggleLikePost);
router.get('/tag/:tagName', verifyToken, filterPostsByTag);
router.post('/:postId/report', verifyToken, reportPost);
router.post('/upload-media', verifyToken, uploadMedia.single('media'), uploadMediaFile);
router.delete('/:postId', verifyToken, deletePost);
router.post('/:postId/view', verifyToken, incrementView);

module.exports = router;
