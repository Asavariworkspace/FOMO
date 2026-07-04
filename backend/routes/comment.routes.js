const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth.middleware');
const { createComment, getCommentsByPost } = require('../controllers/comment.controller');

router.get('/post/:postId', verifyToken, getCommentsByPost);
router.post('/create', verifyToken, createComment);

module.exports = router;
