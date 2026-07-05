const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth.middleware');
const { uploadMedia } = require('../utils/cloudinary');
const {
  getConversations,
  getMessages,
  sendMessage,
  acceptRequest,
  declineRequest,
  startConversation
} = require('../controllers/message.controller');

router.use(verifyToken);

router.get('/', getConversations);
router.get('/:conversationId', getMessages);
router.post('/start/:userId', startConversation);
router.post('/:userId', uploadMedia.single('media'), sendMessage);
router.put('/:conversationId/accept', acceptRequest);
router.delete('/:conversationId/decline', declineRequest);

module.exports = router;
