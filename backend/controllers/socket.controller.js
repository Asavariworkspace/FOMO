const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const pool = require('../db/index');

let io;
const onlineUsers = new Map(); 

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication error: No token provided'));
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded; 
      next();
    } catch (err) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;

    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    socket.join(`user_${userId}`);

    io.emit('user_status_change', { userId, status: 'online' });

    socket.on('join_project_room', (projectId) => {
      socket.join(`project_${projectId}`);
    });

    socket.on('leave_project_room', (projectId) => {
      socket.leave(`project_${projectId}`);
    });

    socket.on('send_message', async (data) => {
      const { projectId, content, category } = data;
      try {
        const result = await pool.query(
          `INSERT INTO project_chat_messages (project_id, sender_id, content, category, read_by) 
           VALUES ($1, $2, $3, $4, $5) RETURNING *`,
          [projectId, userId, content, category || 'chat', [userId]]
        );
        const newMessage = result.rows[0];

        io.to(`project_${projectId}`).emit('receive_message', newMessage);
      } catch (err) {
        console.error('Error saving chat message:', err);
      }
    });

    socket.on('mark_message_read', async (data) => {
      const { messageId, projectId } = data;
      try {
        
        const result = await pool.query(
          `UPDATE project_chat_messages 
           SET read_by = array_append(read_by, $1) 
           WHERE id = $2 AND NOT ($1 = ANY(read_by)) 
           RETURNING *`,
          [userId, messageId]
        );
        
        if (result.rowCount > 0) {
          
          io.to(`project_${projectId}`).emit('message_read', { messageId, userId, read_by: result.rows[0].read_by });
        }
      } catch (err) {
        console.error('Error marking message as read:', err);
      }
    });

    socket.on('task_update', (data) => {
      io.to(`project_${data.projectId}`).emit('task_update', data);
    });

    socket.on('activity_update', (data) => {
      io.to(`project_${data.projectId}`).emit('activity_update', data);
    });

    socket.on('send_collaboration_request', (data) => {
      const { targetUserId, project, sender } = data;
      
      io.to(`user_${targetUserId}`).emit('collaboration_request', {
        project,
        sender,
        message: `${sender.username} has invited you to collaborate on ${project.title}`
      });
    });

    socket.on('send_direct_message', (data) => {
      const { targetUserId, message } = data;
      io.to(`user_${targetUserId}`).emit('receive_direct_message', message);
    });

    socket.on('mark_direct_message_read', (data) => {
      const { targetUserId, conversationId, messageId, readerId } = data;
      io.to(`user_${targetUserId}`).emit('direct_message_read', { conversationId, messageId, readerId });
    });

    socket.on('disconnect', () => {
      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
          io.emit('user_status_change', { userId, status: 'offline' });
        }
      }
    });
  });
};

const getIo = () => {
  if (!io) {
    throw new Error("Socket.io not initialized!");
  }
  return io;
};

module.exports = initSocket;
module.exports.getIo = getIo;
