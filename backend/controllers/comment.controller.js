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
  try {
    const commentsResult = await pool.query(
      `SELECT 
        c.id, c.post_id, c.parent_comment_id, c.content, c.likes_count, c.created_at,
        u.name as user_name, pr.username as user_username, pr.avatar_url as user_avatar_url
       FROM comments c
       JOIN users u ON c.user_id = u.id
       JOIN profiles pr ON u.id = pr.user_id
       WHERE c.post_id = $1 AND c.is_deleted = FALSE
       ORDER BY c.created_at ASC`,
      [postId]
    );

    const commentsList = commentsResult.rows.map(row => ({
      id: row.id,
      post_id: row.post_id,
      parent_comment_id: row.parent_comment_id,
      content: row.content,
      likes_count: row.likes_count,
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

module.exports = { createComment, getCommentsByPost };
