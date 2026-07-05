const pool = require('../db/index');
const { upload, cloudinary } = require('../utils/cloudinary');

const checkUsername = async (req, res) => {
  const { username } = req.params;
  try {
    const result = await pool.query(
      'SELECT user_id FROM profiles WHERE username = $1',
      [username]
    );
    res.json({ available: result.rows.length === 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Username check failed' });
  }
};

const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    res.json({ url: req.file.path });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Avatar upload failed' });
  }
};

const setupProfile = async (req, res) => {
  const userId = req.user.id;
  const { username, avatar_url, bio, dob, achievements, skills } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query(
      'SELECT user_id FROM profiles WHERE user_id = $1',
      [userId]
    );
    if (existing.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Profile already exists' });
    }

    const taken = await client.query(
      'SELECT user_id FROM profiles WHERE username = $1',
      [username]
    );
    if (taken.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Username already taken' });
    }

    await client.query(
      `INSERT INTO profiles (user_id, username, avatar_url, bio, dob, achievements)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, username, avatar_url || null, bio || null, dob || null, achievements || null]
    );

    if (skills && Array.isArray(skills) && skills.length > 0) {
      for (const skillName of skills) {
        const trimmed = skillName.trim().toLowerCase();
        if (!trimmed) continue;

        let skillResult = await client.query(
          'SELECT id FROM skills WHERE LOWER(name) = $1',
          [trimmed]
        );

        let skillId;
        if (skillResult.rows.length > 0) {
          skillId = skillResult.rows[0].id;
        } else {
          const inserted = await client.query(
            'INSERT INTO skills (name) VALUES ($1) RETURNING id',
            [trimmed]
          );
          skillId = inserted.rows[0].id;
        }

        await client.query(
          'INSERT INTO user_skills (user_id, skill_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [userId, skillId]
        );
      }
    }

    await client.query(
      'UPDATE users SET profile_complete = TRUE WHERE id = $1',
      [userId]
    );

    await client.query('COMMIT');
    res.status(201).json({ message: 'Profile created successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Profile setup failed' });
  } finally {
    client.release();
  }
};

const fetchFullProfile = async (whereClause, params, viewerId = null) => {
  const queryParams = [...params];
  let isFollowingSelect = "FALSE as \"isFollowing\"";
  if (viewerId) {
    queryParams.push(viewerId);
    isFollowingSelect = `EXISTS(SELECT 1 FROM follows WHERE follower_id = $${queryParams.length} AND following_id = p.user_id) as "isFollowing"`;
  }

  const profileQuery = `
    SELECT 
      p.user_id, p.username, p.avatar_url, p.bio, p.dob, p.achievements, p.created_at,
      u.name, u.github_connected, u.github_username,
      (SELECT COUNT(*) FROM follows WHERE following_id = p.user_id) as "followersCount",
      (SELECT COUNT(*) FROM follows WHERE follower_id = p.user_id) as "followingCount",
      ${isFollowingSelect}
    FROM profiles p
    JOIN users u ON p.user_id = u.id
    ${whereClause}
  `;
  
  const profileResult = await pool.query(profileQuery, queryParams);
  if (profileResult.rows.length === 0) return null;
  
  const profile = profileResult.rows[0];
  
  const skillsResult = await pool.query(
    `SELECT s.name FROM skills s
     INNER JOIN user_skills us ON us.skill_id = s.id
     WHERE us.user_id = $1`,
    [profile.user_id]
  );
  
  profile.skills = skillsResult.rows.map(r => r.name);
  profile.followersCount = parseInt(profile.followersCount, 10);
  profile.followingCount = parseInt(profile.followingCount, 10);
  
  return profile;
};

const getProfile = async (req, res) => {
  try {
    const profile = await fetchFullProfile('WHERE p.user_id = $1', [req.user.id], req.user.id);
    if (!profile) return res.status(404).json({ message: 'Profile not found' });
    res.json(profile);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
};

const getProfileByUsername = async (req, res) => {
  try {
    const profile = await fetchFullProfile('WHERE p.username = $1', [req.params.username], req.user.id);
    if (!profile) return res.status(404).json({ message: 'Profile not found' });
    res.json(profile);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
};

const updateProfile = async (req, res) => {
  const userId = req.user.id;
  const { name, bio, dob, achievements, skills, avatar_url } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (name) {
      await client.query('UPDATE users SET name = $1 WHERE id = $2', [name, userId]);
    }

    await client.query(
      `UPDATE profiles SET bio = $1, dob = $2, achievements = $3, avatar_url = $4 WHERE user_id = $5`,
      [bio || null, dob || null, achievements || null, avatar_url || null, userId]
    );

    if (skills && Array.isArray(skills)) {
      
      await client.query('DELETE FROM user_skills WHERE user_id = $1', [userId]);
      
      for (const skillName of skills) {
        const trimmed = skillName.trim().toLowerCase();
        if (!trimmed) continue;

        let skillResult = await client.query('SELECT id FROM skills WHERE LOWER(name) = $1', [trimmed]);
        let skillId;
        if (skillResult.rows.length > 0) {
          skillId = skillResult.rows[0].id;
        } else {
          const inserted = await client.query('INSERT INTO skills (name) VALUES ($1) RETURNING id', [trimmed]);
          skillId = inserted.rows[0].id;
        }
        await client.query('INSERT INTO user_skills (user_id, skill_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, skillId]);
      }
    }

    await client.query('COMMIT');
    res.json({ message: 'Profile updated successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to update profile' });
  } finally {
    client.release();
  }
};

const getExplore = async (req, res) => {
  try {
    const userId = req.user.id;
    const usersResult = await pool.query(
      `SELECT u.name, p.username, p.avatar_url, p.bio, p.user_id,
        (SELECT COUNT(*) FROM user_skills us WHERE us.user_id = p.user_id AND us.skill_id IN (
          SELECT skill_id FROM user_skills WHERE user_id = $1
        )) as matching_skills,
        EXISTS(SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = p.user_id) as "isFollowing"
       FROM users u
       JOIN profiles p ON u.id = p.user_id
       WHERE u.id != $1 AND NOT EXISTS(SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = p.user_id)
       ORDER BY matching_skills DESC, u.created_at DESC
       LIMIT 10`,
      [userId]
    );

    const tagsResult = await pool.query(
      `SELECT t.name, COALESCE(SUM(p.views), 0) as total_views
       FROM tags t
       LEFT JOIN post_tags pt ON t.id = pt.tag_id
       LEFT JOIN posts p ON pt.post_id = p.id AND p.is_deleted = FALSE
       GROUP BY t.id, t.name
       ORDER BY total_views DESC, t.usage_count DESC, t.name ASC
       LIMIT 10`
    );

    res.json({
      people: usersResult.rows,
      topics: tagsResult.rows.map(t => t.name)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch explore data' });
  }
};

const toggleFollowUser = async (req, res) => {
  const followerId = req.user.id;
  const { targetUserId } = req.params;

  if (followerId === targetUserId) {
    return res.status(400).json({ message: 'You cannot follow yourself' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const checkResult = await client.query(
      'SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2',
      [followerId, targetUserId]
    );

    let isFollowing = false;
    if (checkResult.rows.length > 0) {
      await client.query(
        'DELETE FROM follows WHERE follower_id = $1 AND following_id = $2',
        [followerId, targetUserId]
      );
    } else {
      await client.query(
        'INSERT INTO follows (follower_id, following_id) VALUES ($1, $2)',
        [followerId, targetUserId]
      );
      isFollowing = true;

      const followerNameResult = await client.query('SELECT name FROM users WHERE id = $1', [followerId]);
      const followerName = followerNameResult.rows[0]?.name || 'Someone';
      await client.query(
        `INSERT INTO notifications (user_id, type, content, reference_id)
         VALUES ($1, 'follow', $2, $3)`,
        [targetUserId, `${followerName} started following you`, followerId]
      );
    }

    const followersCountResult = await client.query(
      'SELECT COUNT(*) FROM follows WHERE following_id = $1',
      [targetUserId]
    );
    const followersCount = parseInt(followersCountResult.rows[0].count, 10);

    await client.query('COMMIT');
    res.json({ isFollowing, followersCount });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to toggle follow' });
  } finally {
    client.release();
  }
};

const searchUsers = async (req, res) => {
  const { q } = req.query;
  if (!q || !q.trim()) return res.json([]);

  try {
    const result = await pool.query(
      `SELECT u.id, u.name, p.username, p.avatar_url, p.bio
       FROM users u
       JOIN profiles p ON u.id = p.user_id
       WHERE LOWER(u.name) LIKE LOWER($1) OR LOWER(p.username) LIKE LOWER($1)
       LIMIT 10`,
      [`%${q.trim()}%`]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Search failed' });
  }
};

const getFollowers = async (req, res) => {
  const userId = req.user.id;
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, p.username, p.avatar_url, p.bio
       FROM follows f
       JOIN users u ON f.follower_id = u.id
       JOIN profiles p ON u.id = p.user_id
       WHERE f.following_id = $1`,
      [userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch followers' });
  }
};

const getFollowing = async (req, res) => {
  const userId = req.user.id;
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, p.username, p.avatar_url, p.bio
       FROM follows f
       JOIN users u ON f.following_id = u.id
       JOIN profiles p ON u.id = p.user_id
       WHERE f.follower_id = $1`,
      [userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch following list' });
  }
};

const reportUser = async (req, res) => {
  const userId = req.user.id;
  const { username } = req.params;
  const { reason } = req.body;

  if (!reason) return res.status(400).json({ message: 'Reason is required' });

  try {
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS reports (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        reporter_id UUID REFERENCES users(id) ON DELETE CASCADE,
        reported_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    const profileResult = await pool.query('SELECT user_id FROM profiles WHERE username = $1', [username]);
    if (profileResult.rows.length === 0) return res.status(404).json({ message: 'User not found' });
    const targetUserId = profileResult.rows[0].user_id;

    await pool.query(
      `INSERT INTO reports (reporter_id, reported_user_id, reason)
       VALUES ($1, $2, $3)`,
      [userId, targetUserId, reason]
    );

    res.json({ message: 'User reported successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to report user' });
  }
};

module.exports = {
  checkUsername,
  uploadAvatar,
  setupProfile,
  getProfile,
  getProfileByUsername,
  updateProfile,
  getExplore,
  toggleFollowUser,
  searchUsers,
  getFollowers,
  getFollowing,
  reportUser,
  upload
};