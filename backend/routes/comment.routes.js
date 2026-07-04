const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth.middleware');
const { createComment, getCommentsByPost, toggleLikeComment, deleteComment, reportComment } = require('../controllers/comment.controller');

router.get('/post/:postId', verifyToken, getCommentsByPost);
router.post('/create', verifyToken, createComment);
router.post('/:commentId/like', verifyToken, toggleLikeComment);
router.delete('/:commentId', verifyToken, deleteComment);
router.post('/:commentId/report', verifyToken, reportComment);

module.exports = router;
