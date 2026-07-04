const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const pool = require('../db/index');

let io;
const onlineUsers = new Map(); // Map to track userId -> socketId(s)

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  // Middleware to authenticate socket connection
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication error: No token provided'));
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded; // { id, username }
      next();
    } catch (err) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    
    // Add to online users map
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Join personal room for targeted notifications
    socket.join(`user_${userId}`);

    // Broadcast online status to everyone (or relevant rooms)
    io.emit('user_status_change', { userId, status: 'online' });

    // Join a specific project room
    socket.on('join_project_room', (projectId) => {
      socket.join(`project_${projectId}`);
    });

    // Leave project room
    socket.on('leave_project_room', (projectId) => {
      socket.leave(`project_${projectId}`);
    });

    // Handle incoming chat message
    socket.on('send_message', async (data) => {
      const { projectId, content, category } = data;
      try {
        const result = await pool.query(
          `INSERT INTO project_chat_messages (project_id, sender_id, content, category, read_by) 
           VALUES ($1, $2, $3, $4, $5) RETURNING *`,
          [projectId, userId, content, category || 'chat', [userId]]
        );
        const newMessage = result.rows[0];
        
        // Broadcast to everyone in the project room
        io.to(`project_${projectId}`).emit('receive_message', newMessage);
      } catch (err) {
        console.error('Error saving chat message:', err);
      }
    });

    // Handle read receipt
    socket.on('mark_message_read', async (data) => {
      const { messageId, projectId } = data;
      try {
        // Update DB: array_append if userId is not already in read_by
        const result = await pool.query(
          `UPDATE project_chat_messages 
           SET read_by = array_append(read_by, $1) 
           WHERE id = $2 AND NOT ($1 = ANY(read_by)) 
           RETURNING *`,
          [userId, messageId]
        );
        
        if (result.rowCount > 0) {
          // Broadcast read receipt to project room
          io.to(`project_${projectId}`).emit('message_read', { messageId, userId, read_by: result.rows[0].read_by });
        }
      } catch (err) {
        console.error('Error marking message as read:', err);
      }
    });

    // Generic events to broadcast to project room (tasks, activities)
    socket.on('task_update', (data) => {
      io.to(`project_${data.projectId}`).emit('task_update', data);
    });

    socket.on('activity_update', (data) => {
      io.to(`project_${data.projectId}`).emit('activity_update', data);
    });

    // Send a collaboration request notification
    socket.on('send_collaboration_request', (data) => {
      const { targetUserId, project, sender } = data;
      // Emit to the target user's personal room
      io.to(`user_${targetUserId}`).emit('collaboration_request', {
        project,
        sender,
        message: `${sender.username} has invited you to collaborate on ${project.title}`
      });
    });

    // Handle disconnect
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
