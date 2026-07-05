const pool = require('../db/index');

const getConversations = async (req, res) => {
  try {
    const { id: userId } = req.user;

    const result = await pool.query(
      `SELECT 
        dc.id, dc.user1_id, dc.user2_id, dc.status,
        u.id as other_user_id, u.name, u.username, u.avatar_url,
        (SELECT content FROM direct_messages dm WHERE dm.conversation_id = dc.id ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT created_at FROM direct_messages dm WHERE dm.conversation_id = dc.id ORDER BY created_at DESC LIMIT 1) as last_message_time,
        (SELECT COUNT(*) FROM direct_messages dm WHERE dm.conversation_id = dc.id AND dm.sender_id != $1 AND NOT ($1 = ANY(dm.read_by))) as unread_count
      FROM direct_conversations dc
      JOIN users u ON u.id = CASE WHEN dc.user1_id = $1 THEN dc.user2_id ELSE dc.user1_id END
      WHERE dc.user1_id = $1 OR dc.user2_id = $1
      ORDER BY last_message_time DESC NULLS LAST`,
      [userId]
    );

    const inbox = [];
    const requests = [];

    result.rows.forEach(row => {
      const convo = {
        id: row.id,
        user: {
          id: row.other_user_id,
          name: row.name,
          username: row.username,
          avatar_url: row.avatar_url,
          online: false 
        },
        lastMessage: row.last_message,
        time: row.last_message_time,
        unreadCount: parseInt(row.unread_count)
      };

      if (row.status === 'accepted') {
        inbox.push(convo);
      } else {
        if (row.user1_id === userId) {
          inbox.push(convo);
        } else {
          requests.push(convo);
        }
      }
    });

    res.json({ inbox, requests });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch conversations' });
  }
};

const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { id: userId } = req.user;

    const check = await pool.query(
      'SELECT id FROM direct_conversations WHERE id = $1 AND (user1_id = $2 OR user2_id = $2)',
      [conversationId, userId]
    );
    if (check.rows.length === 0) return res.status(403).json({ message: 'Access denied' });

    await pool.query(
      'UPDATE direct_messages SET read_by = array_append(read_by, $1) WHERE conversation_id = $2 AND sender_id != $1 AND NOT ($1 = ANY(read_by))',
      [userId, conversationId]
    );

    const result = await pool.query(
      `SELECT dm.id, dm.content as text, dm.image_url as image, dm.created_at, dm.sender_id, dm.read_by, u.name, u.username, u.avatar_url
       FROM direct_messages dm
       JOIN users u ON u.id = dm.sender_id
       WHERE dm.conversation_id = $1
       ORDER BY dm.created_at ASC`,
      [conversationId]
    );

    const messages = result.rows.map(m => ({
      id: m.id,
      text: m.text,
      image: m.image,
      time: m.created_at,
      isMe: m.sender_id === userId,
      isRead: m.read_by && m.read_by.length > 1,
      sender: { name: m.name, username: m.username, avatar_url: m.avatar_url }
    }));

    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch messages' });
  }
};

const sendMessage = async (req, res) => {
  try {
    const { userId: targetUserId } = req.params; 
    const { id: userId } = req.user;
    const { text } = req.body;
    let imageUrl = null;

    if (req.file && req.file.path) {
      imageUrl = req.file.path;
    }

    if (!text && !imageUrl) return res.status(400).json({ message: 'Message cannot be empty' });

    let convoResult = await pool.query(
      'SELECT id, status FROM direct_conversations WHERE (user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1)',
      [userId, targetUserId]
    );

    let conversationId;
    let isNewConvo = false;

    if (convoResult.rows.length === 0) {
      const followCheck = await pool.query(
        'SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2',
        [userId, targetUserId]
      );
      const isFollowing = followCheck.rows.length > 0;
      
      const reverseFollowCheck = await pool.query(
        'SELECT 1 FROM follows WHERE follower_id = $2 AND following_id = $1',
        [userId, targetUserId]
      );
      const isMutual = isFollowing && reverseFollowCheck.rows.length > 0;

      const initialStatus = isMutual ? 'accepted' : 'pending';

      const newConvo = await pool.query(
        'INSERT INTO direct_conversations (user1_id, user2_id, status) VALUES ($1, $2, $3) RETURNING id, status',
        [userId, targetUserId, initialStatus]
      );
      conversationId = newConvo.rows[0].id;
      isNewConvo = true;
    } else {
      conversationId = convoResult.rows[0].id;
    }

    const msgResult = await pool.query(
      'INSERT INTO direct_messages (conversation_id, sender_id, content, image_url, read_by) VALUES ($1, $2, $3, $4, ARRAY[$2]::uuid[]) RETURNING id, content, image_url, created_at, read_by',
      [conversationId, userId, text, imageUrl]
    );

    res.json({
      messageId: msgResult.rows[0].id,
      conversationId,
      text: msgResult.rows[0].content,
      image: msgResult.rows[0].image_url,
      time: msgResult.rows[0].created_at,
      isRead: false,
      isNewConvo
    });

  } catch (err) {
    res.status(500).json({ message: 'Failed to send message' });
  }
};

const acceptRequest = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { id: userId } = req.user;

    const result = await pool.query(
      'UPDATE direct_conversations SET status = $1 WHERE id = $2 AND user2_id = $3 RETURNING id',
      ['accepted', conversationId, userId]
    );

    if (result.rows.length === 0) return res.status(404).json({ message: 'Conversation not found or unauthorized' });
    res.json({ message: 'Request accepted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to accept request' });
  }
};

const declineRequest = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { id: userId } = req.user;

    const result = await pool.query(
      'DELETE FROM direct_conversations WHERE id = $1 AND user2_id = $2 RETURNING id',
      [conversationId, userId]
    );

    if (result.rows.length === 0) return res.status(404).json({ message: 'Conversation not found or unauthorized' });
    res.json({ message: 'Conversation deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete conversation' });
  }
};

const startConversation = async (req, res) => {
  try {
    const { userId: targetUserId } = req.params;
    const { id: userId } = req.user;

    let convoResult = await pool.query(
      'SELECT id, status FROM direct_conversations WHERE (user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1)',
      [userId, targetUserId]
    );

    let conversationId;
    let status;

    if (convoResult.rows.length === 0) {
      const followCheck = await pool.query(
        'SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2',
        [userId, targetUserId]
      );
      const isFollowing = followCheck.rows.length > 0;
      
      const reverseFollowCheck = await pool.query(
        'SELECT 1 FROM follows WHERE follower_id = $2 AND following_id = $1',
        [userId, targetUserId]
      );
      const isMutual = isFollowing && reverseFollowCheck.rows.length > 0;

      const initialStatus = isMutual ? 'accepted' : 'pending';

      const newConvo = await pool.query(
        'INSERT INTO direct_conversations (user1_id, user2_id, status) VALUES ($1, $2, $3) RETURNING id, status',
        [userId, targetUserId, initialStatus]
      );
      conversationId = newConvo.rows[0].id;
      status = newConvo.rows[0].status;
    } else {
      conversationId = convoResult.rows[0].id;
      status = convoResult.rows[0].status;
    }

    const userResult = await pool.query(
      `SELECT u.id, u.name, pr.username, pr.avatar_url
       FROM users u
       JOIN profiles pr ON u.id = pr.user_id
       WHERE u.id = $1`,
      [targetUserId]
    );

    res.json({ conversationId, status, user: userResult.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to start conversation' });
  }
};

module.exports = { getConversations, getMessages, sendMessage, acceptRequest, declineRequest, startConversation };
