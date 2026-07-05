const pool = require('../db/index');

const createPost = async (req, res) => {
  const userId = req.user.id;
  const { content, type, tags, media_urls, external_link } = req.body;

  if (!content || !type || !['post', 'project'].includes(type)) {
    return res.status(400).json({ message: 'Valid content and type (post, project) are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const postResult = await client.query(
      `INSERT INTO posts (user_id, type, content, media_urls, external_link)
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING id, type, content, created_at, likes_count, comments_count, media_urls, external_link`,
      [
        userId, 
        type, 
        content, 
        media_urls && Array.isArray(media_urls) ? media_urls : [], 
        external_link || null
      ]
    );
    const post = postResult.rows[0];

    const insertedTags = [];
    if (tags && Array.isArray(tags) && tags.length > 0) {
      for (const tag of tags) {
        const trimmed = tag.trim().toLowerCase();
        if (!trimmed) continue;

        let tagId;
        const existingTag = await client.query('SELECT id FROM tags WHERE name = $1', [trimmed]);
        
        if (existingTag.rows.length > 0) {
          tagId = existingTag.rows[0].id;
          await client.query('UPDATE tags SET usage_count = usage_count + 1 WHERE id = $1', [tagId]);
        } else {
          const newTag = await client.query('INSERT INTO tags (name, usage_count) VALUES ($1, 1) RETURNING id', [trimmed]);
          tagId = newTag.rows[0].id;
        }

        await client.query('INSERT INTO post_tags (post_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [post.id, tagId]);
        insertedTags.push(trimmed);
      }
    }

    await client.query('COMMIT');

    const userResult = await client.query(
      `SELECT u.name, p.username, p.avatar_url 
       FROM users u 
       JOIN profiles p ON u.id = p.user_id 
       WHERE u.id = $1`,
      [userId]
    );

    const fullPost = {
      ...post,
      user: userResult.rows[0] || { name: 'Unknown', username: 'unknown' },
      tags: insertedTags,
      time: post.created_at,
      is_saved: false,
      is_liked: false
    };

    res.status(201).json(fullPost);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to create post' });
  } finally {
    client.release();
  }
};

const formatPosts = async (rows) => {
  const posts = rows.map(row => {
    let parsedMedia = [];
    if (Array.isArray(row.media_urls)) {
      parsedMedia = row.media_urls;
    } else if (typeof row.media_urls === 'string') {
      parsedMedia = row.media_urls.replace(/[{}]/g, '').split(',').map(u => u.trim()).filter(Boolean);
    }

    return {
      id: row.id,
      type: row.type,
      content: row.content,
      time: row.time,
      likes: row.likes,
      comments: row.comments,
      views: row.views || 0,
      media_urls: parsedMedia,
      external_link: row.external_link,
      is_saved: row.is_saved,
      is_liked: row.is_liked,
      user: {
        name: row.user_name,
        username: row.user_username,
        avatar_url: row.user_avatar_url
      },
      tags: []
    };
  });

  if (posts.length > 0) {
    const postIds = posts.map(p => p.id);
    const tagsResult = await pool.query(
      `SELECT pt.post_id, t.name 
       FROM post_tags pt
       JOIN tags t ON pt.tag_id = t.id
       WHERE pt.post_id = ANY($1)`,
      [postIds]
    );

    const tagsByPost = {};
    tagsResult.rows.forEach(row => {
      if (!tagsByPost[row.post_id]) tagsByPost[row.post_id] = [];
      tagsByPost[row.post_id].push(row.name);
    });

    posts.forEach(post => {
      post.tags = tagsByPost[post.id] || [];
    });
  }

  return posts;
};

const getFeed = async (req, res) => {
  const userId = req.user.id;
  try {
    const feedResult = await pool.query(
      `SELECT 
        p.id, p.type, p.content, p.created_at as time, p.likes_count as likes, p.comments_count as comments, p.views,
        p.media_urls, p.external_link,
        u.name as user_name, pr.username as user_username, pr.avatar_url as user_avatar_url,
        EXISTS(SELECT 1 FROM bookmarks WHERE user_id = $1 AND post_id = p.id) as is_saved,
        EXISTS(SELECT 1 FROM post_likes WHERE user_id = $1 AND post_id = p.id) as is_liked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       JOIN profiles pr ON u.id = pr.user_id
       WHERE p.is_deleted = FALSE
       ORDER BY p.created_at DESC
       LIMIT 50`,
      [userId]
    );

    const posts = await formatPosts(feedResult.rows);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch feed' });
  }
};

const getSavedPosts = async (req, res) => {
  const userId = req.user.id;
  try {
    const savedResult = await pool.query(
      `SELECT 
        p.id, p.type, p.content, p.created_at as time, p.likes_count as likes, p.comments_count as comments,
        p.media_urls, p.external_link,
        u.name as user_name, pr.username as user_username, pr.avatar_url as user_avatar_url,
        TRUE as is_saved,
        EXISTS(SELECT 1 FROM post_likes WHERE user_id = $1 AND post_id = p.id) as is_liked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       JOIN profiles pr ON u.id = pr.user_id
       JOIN bookmarks b ON p.id = b.post_id
       WHERE b.user_id = $1 AND p.is_deleted = FALSE
       ORDER BY b.created_at DESC`,
      [userId]
    );

    const posts = await formatPosts(savedResult.rows);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch saved posts' });
  }
};

const toggleSavePost = async (req, res) => {
  const userId = req.user.id;
  const { postId } = req.params;
  try {
    const checkResult = await pool.query(
      'SELECT 1 FROM bookmarks WHERE user_id = $1 AND post_id = $2',
      [userId, postId]
    );

    if (checkResult.rows.length > 0) {
      await pool.query('DELETE FROM bookmarks WHERE user_id = $1 AND post_id = $2', [userId, postId]);
      res.json({ is_saved: false });
    } else {
      await pool.query('INSERT INTO bookmarks (user_id, post_id) VALUES ($1, $2)', [userId, postId]);
      res.json({ is_saved: true });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to toggle save post' });
  }
};

const toggleLikePost = async (req, res) => {
  const userId = req.user.id;
  const { postId } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const checkLike = await client.query(
      'SELECT 1 FROM post_likes WHERE user_id = $1 AND post_id = $2',
      [userId, postId]
    );

    let isLiked = false;
    if (checkLike.rows.length > 0) {
      
      await client.query('DELETE FROM post_likes WHERE user_id = $1 AND post_id = $2', [userId, postId]);
      await client.query('UPDATE posts SET likes_count = GREATEST(0, likes_count - 1) WHERE id = $1', [postId]);
    } else {
      
      await client.query('INSERT INTO post_likes (user_id, post_id) VALUES ($1, $2)', [userId, postId]);
      await client.query('UPDATE posts SET likes_count = likes_count + 1 WHERE id = $1', [postId]);
      isLiked = true;

      const postOwnerResult = await client.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
      if (postOwnerResult.rows.length > 0) {
        const postOwnerId = postOwnerResult.rows[0].user_id;
        if (postOwnerId !== userId) {
          
          const userResult = await client.query('SELECT name FROM users WHERE id = $1', [userId]);
          const likingUserName = userResult.rows[0]?.name || 'Someone';
          await client.query(
            `INSERT INTO notifications (user_id, type, content, reference_id)
             VALUES ($1, 'like', $2, $3)`,
            [postOwnerId, `${likingUserName} liked your post`, postId]
          );
        }
      }
    }

    const countResult = await client.query('SELECT likes_count FROM posts WHERE id = $1', [postId]);
    const likesCount = countResult.rows[0]?.likes_count || 0;

    await client.query('COMMIT');
    res.json({ is_liked: isLiked, likesCount });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to toggle like' });
  } finally {
    client.release();
  }
};

const filterPostsByTag = async (req, res) => {
  const userId = req.user.id;
  const { tagName } = req.params;
  try {
    const result = await pool.query(
      `SELECT 
        p.id, p.type, p.content, p.created_at as time, p.likes_count as likes, p.comments_count as comments,
        p.media_urls, p.external_link,
        u.name as user_name, pr.username as user_username, pr.avatar_url as user_avatar_url,
        EXISTS(SELECT 1 FROM bookmarks WHERE user_id = $1 AND post_id = p.id) as is_saved,
        EXISTS(SELECT 1 FROM post_likes WHERE user_id = $1 AND post_id = p.id) as is_liked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       JOIN profiles pr ON u.id = pr.user_id
       JOIN post_tags pt ON p.id = pt.post_id
       JOIN tags t ON pt.tag_id = t.id
       WHERE LOWER(t.name) = LOWER($2) AND p.is_deleted = FALSE
       ORDER BY p.created_at DESC`,
      [userId, tagName]
    );

    const posts = await formatPosts(result.rows);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to filter posts' });
  }
};

const reportPost = async (req, res) => {
  const userId = req.user.id;
  const { postId } = req.params;
  const { reason } = req.body;

  if (!reason) return res.status(400).json({ message: 'Reason is required' });

  try {
    
    const ownerResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (ownerResult.rows.length === 0) return res.status(404).json({ message: 'Post not found' });
    const postOwnerId = ownerResult.rows[0].user_id;

    await pool.query(
      `INSERT INTO reports (reporter_id, reported_user_id, reported_post_id, reason)
       VALUES ($1, $2, $3, $4)`,
      [userId, postOwnerId, postId, reason]
    );

    res.json({ message: 'Post reported successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to report post' });
  }
};

const uploadMediaFile = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    
    const url = req.file.path || req.file.secure_url;
    res.json({ url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Media upload failed' });
  }
};

const deletePost = async (req, res) => {
  const userId = req.user.id;
  const { postId } = req.params;

  try {
    const result = await pool.query(
      'UPDATE posts SET is_deleted = TRUE WHERE id = $1 AND user_id = $2 RETURNING id',
      [postId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ message: 'Unauthorized or post not found' });
    }

    res.json({ message: 'Post deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete post' });
  }
};

const incrementView = async (req, res) => {
  const { postId } = req.params;

  try {
    await pool.query('UPDATE posts SET views = views + 1 WHERE id = $1', [postId]);
    res.json({ message: 'View incremented successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to increment view' });
  }
};

const getPostsByUsername = async (req, res) => {
  const viewerId = req.user.id;
  const { username } = req.params;

  try {
    
    const profileResult = await pool.query(
      'SELECT user_id FROM profiles WHERE username = $1',
      [username]
    );
    if (profileResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    const targetUserId = profileResult.rows[0].user_id;

    const feedResult = await pool.query(
      `SELECT 
        p.id, p.type, p.content, p.created_at as time, p.likes_count as likes, p.comments_count as comments,
        p.media_urls, p.external_link,
        u.name as user_name, pr.username as user_username, pr.avatar_url as user_avatar_url,
        EXISTS(SELECT 1 FROM bookmarks WHERE user_id = $1 AND post_id = p.id) as is_saved,
        EXISTS(SELECT 1 FROM post_likes WHERE user_id = $1 AND post_id = p.id) as is_liked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       JOIN profiles pr ON u.id = pr.user_id
       WHERE p.user_id = $2 AND p.is_deleted = FALSE
       ORDER BY p.created_at DESC
       LIMIT 50`,
      [viewerId, targetUserId]
    );

    const posts = await formatPosts(feedResult.rows);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch user posts' });
  }
};

const getTrending = async (req, res) => {
  const userId = req.user.id;
  try {
    const trendingResult = await pool.query(
      `SELECT 
        p.id, p.type, p.content, p.created_at as time, p.likes_count as likes, p.comments_count as comments, p.views,
        p.media_urls, p.external_link,
        u.name as user_name, pr.username as user_username, pr.avatar_url as user_avatar_url,
        EXISTS(SELECT 1 FROM bookmarks WHERE user_id = $1 AND post_id = p.id) as is_saved,
        EXISTS(SELECT 1 FROM post_likes WHERE user_id = $1 AND post_id = p.id) as is_liked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       JOIN profiles pr ON u.id = pr.user_id
       WHERE p.is_deleted = FALSE
       ORDER BY COALESCE(p.views, 0) DESC, p.created_at DESC
       LIMIT 50`,
      [userId]
    );

    const posts = await formatPosts(trendingResult.rows);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch trending feed' });
  }
};

module.exports = { 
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
};
