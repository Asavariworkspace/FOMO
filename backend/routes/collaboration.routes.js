const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth.middleware');
const {
  createProject,
  getProjects,
  getProjectById,
  sendInvitation,
  acceptInvitation,
  declineInvitation,
  addChatMessage,
  updateChatTitle,
  addTask,
  shiftTask,
  moveTaskOrder
} = require('../controllers/collaboration.controller');

router.post('/', verifyToken, createProject);
router.get('/', verifyToken, getProjects);
router.get('/:projectId', verifyToken, getProjectById);
router.post('/:projectId/invite', verifyToken, sendInvitation);
router.post('/:projectId/accept', verifyToken, acceptInvitation);
router.post('/:projectId/decline', verifyToken, declineInvitation);
router.post('/:projectId/messages', verifyToken, addChatMessage);
router.put('/:projectId/chat-title', verifyToken, updateChatTitle);
router.post('/:projectId/tasks', verifyToken, addTask);
router.put('/:projectId/tasks/:taskId', verifyToken, shiftTask);
router.put('/tasks/:taskId/reorder', verifyToken, moveTaskOrder);

module.exports = router;
