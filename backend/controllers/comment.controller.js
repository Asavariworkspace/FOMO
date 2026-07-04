const pool = require('../db/index');

// Create a comment
const createComment = async (req, res) => {
  const userId = req.user.id;
  const { post_id, parent_comment_id, content } = req.body;

  if (!post_id || !content) {
    return res.status(400).json({ message: 'Post ID and content are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Insert comment
    const commentResult = await client.query(
      `INSERT INTO comments (post_id, user_id, parent_comment_id, content)
       VALUES ($1, $2, $3, $4)
       RETURNING id, post_id, user_id, parent_comment_id, content, likes_count, created_at`,
      [post_id, userId, parent_comment_id || null, content]
    );
    const comment = commentResult.rows[0];

    // Increment comments_count on post
    await client.query(
      'UPDATE posts SET comments_count = comments_count + 1 WHERE id = $1',
      [post_id]
    );

    await client.query('COMMIT');

    // Get user details
    const userResult = await client.query(
      `SELECT u.name, p.username, p.avatar_url 
       FROM users u 
       JOIN profiles p ON u.id = p.user_id 
       WHERE u.id = $1`,
      [userId]
    );

    const fullComment = {
      ...comment,
      user: userResult.rows[0] || { name: 'Unknown', username: 'unknown' },
      replies: []
    };

    res.status(201).json(fullComment);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to create comment' });
  } finally {
    client.release();
  }
};

// Fetch comments for a post and structure as a tree
const getCommentsByPost = async (req, res) => {
  const { postId } = req.params;
  const userId = req.user.id;
  try {
    // Ensure table comment_likes exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS comment_likes (
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        comment_id UUID REFERENCES comments(id) ON DELETE CASCADE,
        PRIMARY KEY (user_id, comment_id)
      )
    `);

    const commentsResult = await pool.query(
      `SELECT 
        c.id, c.post_id, c.parent_comment_id, c.content, c.likes_count, c.created_at,
        u.name as user_name, pr.username as user_username, pr.avatar_url as user_avatar_url,
        EXISTS(SELECT 1 FROM comment_likes WHERE user_id = $2 AND comment_id = c.id) as is_liked
       FROM comments c
       JOIN users u ON c.user_id = u.id
       JOIN profiles pr ON u.id = pr.user_id
       WHERE c.post_id = $1 AND c.is_deleted = FALSE
       ORDER BY c.created_at ASC`,
      [postId, userId]
    );

    const commentsList = commentsResult.rows.map(row => ({
      id: row.id,
      post_id: row.post_id,
      parent_comment_id: row.parent_comment_id,
      content: row.content,
      likes_count: row.likes_count,
      is_liked: row.is_liked,
      created_at: row.created_at,
      user: {
        name: row.user_name,
        username: row.user_username,
        avatar_url: row.user_avatar_url
      },
      replies: []
    }));

    // Build comment tree
    const commentMap = {};
    const rootComments = [];

    commentsList.forEach(comment => {
      commentMap[comment.id] = comment;
    });

    commentsList.forEach(comment => {
      if (comment.parent_comment_id) {
        const parent = commentMap[comment.parent_comment_id];
        if (parent) {
          parent.replies.push(comment);
        } else {
          // If parent is deleted or not found, treat as root
          rootComments.push(comment);
        }
      } else {
        rootComments.push(comment);
      }
    });

    res.json(rootComments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch comments' });
  }
};

// Toggle like on a comment
const toggleLikeComment = async (req, res) => {
  const userId = req.user.id;
  const { commentId } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Ensure table comment_likes exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS comment_likes (
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        comment_id UUID REFERENCES comments(id) ON DELETE CASCADE,
        PRIMARY KEY (user_id, comment_id)
      )
    `);

    const checkLike = await client.query(
      'SELECT 1 FROM comment_likes WHERE user_id = $1 AND comment_id = $2',
      [userId, commentId]
    );

    let isLiked = false;
    if (checkLike.rows.length > 0) {
      await client.query('DELETE FROM comment_likes WHERE user_id = $1 AND comment_id = $2', [userId, commentId]);
      await client.query('UPDATE comments SET likes_count = GREATEST(0, likes_count - 1) WHERE id = $1', [commentId]);
    } else {
      await client.query('INSERT INTO comment_likes (user_id, comment_id) VALUES ($1, $2)', [userId, commentId]);
      await client.query('UPDATE comments SET likes_count = likes_count + 1 WHERE id = $1', [commentId]);
      isLiked = true;
    }

    const countResult = await client.query('SELECT likes_count FROM comments WHERE id = $1', [commentId]);
    const likesCount = countResult.rows[0]?.likes_count || 0;

    await client.query('COMMIT');
    res.json({ is_liked: isLiked, likesCount });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to toggle comment like' });
  } finally {
    client.release();
  }
};

// Delete a comment
const deleteComment = async (req, res) => {
  const userId = req.user.id;
  const { commentId } = req.params;

  try {
    const result = await pool.query(
      'UPDATE comments SET is_deleted = TRUE WHERE id = $1 AND user_id = $2 RETURNING id, post_id',
      [commentId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ message: 'Unauthorized or comment not found' });
    }

    const postId = result.rows[0].post_id;

    // Decrement comments_count on post
    await pool.query(
      'UPDATE posts SET comments_count = GREATEST(0, comments_count - 1) WHERE id = $1',
      [postId]
    );

    res.json({ message: 'Comment deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete comment' });
  }
};

// Report a comment
const reportComment = async (req, res) => {
  const userId = req.user.id;
  const { commentId } = req.params;
  const { reason } = req.body;

  if (!reason) return res.status(400).json({ message: 'Reason is required' });

  try {
    // Ensure table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS reports (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        reporter_id UUID REFERENCES users(id) ON DELETE CASCADE,
        reported_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        reported_post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await pool.query('ALTER TABLE reports ADD COLUMN IF NOT EXISTS reported_comment_id UUID REFERENCES comments(id) ON DELETE CASCADE');

    // Get comment owner ID
    const ownerResult = await pool.query('SELECT user_id FROM comments WHERE id = $1', [commentId]);
    if (ownerResult.rows.length === 0) return res.status(404).json({ message: 'Comment not found' });
    const commentOwnerId = ownerResult.rows[0].user_id;

    await pool.query(
      `INSERT INTO reports (reporter_id, reported_user_id, reported_comment_id, reason)
       VALUES ($1, $2, $3, $4)`,
      [userId, commentOwnerId, commentId, reason]
    );

    res.json({ message: 'Comment reported successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to report comment' });
  }
};

module.exports = { createComment, getCommentsByPost, toggleLikeComment, deleteComment, reportComment };
