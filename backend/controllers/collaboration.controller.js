const pool = require('../db/index');

// Create a new Collaboration Project
const createProject = async (req, res) => {
  const ownerId = req.user.id;
  const { title, description, repoUrl } = req.body;

  if (!title || !repoUrl) {
    return res.status(400).json({ message: 'Title and GitHub Repository URL are required' });
  }

  const client = await pool.connect();
  try {
    // Check if user has github token
    const userResult = await client.query('SELECT github_token FROM users WHERE id = $1', [ownerId]);
    const githubToken = userResult.rows[0]?.github_token;
    if (!githubToken) {
      return res.status(403).json({ message: 'GitHub must be connected to create a project' });
    }

    const { extractRepoInfo, verifyAndFetchRepo } = require('../utils/github');
    const repoInfo = extractRepoInfo(repoUrl);
    if (!repoInfo) {
      return res.status(400).json({ message: 'Invalid GitHub Repository URL' });
    }
    
    // Verify repo access
    try {
      await verifyAndFetchRepo(githubToken, repoInfo.owner, repoInfo.repo);
    } catch(err) {
      return res.status(400).json({ message: 'Could not verify repository. Ensure you have admin access.' });
    }

    await client.query('BEGIN');

    // 1. Insert Project
    const projectResult = await client.query(
      `INSERT INTO collaboration_projects (owner_id, title, description, repo_url, github_authorized, chat_title)
       VALUES ($1, $2, $3, $4, TRUE, $5)
       RETURNING *`,
      [ownerId, title, description || '', repoUrl, `${title} Dev Team`]
    );
    const project = projectResult.rows[0];

    // 2. Add Owner as active member
    await client.query(
      `INSERT INTO collaboration_project_members (project_id, user_id, role, status)
       VALUES ($1, $2, 'Owner', 'active')`,
      [project.id, ownerId]
    );

    // 3. Log initial activity
    await client.query(
      `INSERT INTO project_activities (project_id, activity_type, description)
       VALUES ($1, 'create', 'Workspace project created by You')`,
      [project.id]
    );

    await client.query('COMMIT');
    res.status(201).json(project);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to create project workspace' });
  } finally {
    client.release();
  }
};

// Fetch all project workspaces for the current user
const getProjects = async (req, res) => {
  const userId = req.user.id;
  try {
    // Fetch projects where the user is an active member
    const activeResult = await pool.query(
      `SELECT cp.*, cpm.role, cpm.status,
         (SELECT COUNT(*) FROM collaboration_project_members WHERE project_id = cp.id AND status = 'active') as member_count,
         (SELECT COUNT(*) FROM project_tasks WHERE project_id = cp.id AND status != 'done') as open_tasks
       FROM collaboration_projects cp
       JOIN collaboration_project_members cpm ON cp.id = cpm.project_id
       WHERE cpm.user_id = $1 AND cpm.status = 'active'
       ORDER BY cp.created_at DESC`,
      [userId]
    );

    // Fetch projects where user has a pending invitation
    const pendingResult = await pool.query(
      `SELECT cp.*, cpm.role, cpm.status, u.name as owner_name, pr.username as owner_username, pr.avatar_url as owner_avatar_url
       FROM collaboration_projects cp
       JOIN collaboration_project_members cpm ON cp.id = cpm.project_id
       JOIN users u ON cp.owner_id = u.id
       JOIN profiles pr ON cp.owner_id = pr.user_id
       WHERE cpm.user_id = $1 AND cpm.status = 'pending'
       ORDER BY cp.created_at DESC`,
      [userId]
    );

    res.json({
      active: activeResult.rows,
      pending: pendingResult.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch project workspaces' });
  }
};

// Fetch full details for a specific project workspace
const getProjectById = async (req, res) => {
  const userId = req.user.id;
  const { projectId } = req.params;

  try {
    // Verify membership
    const memberCheck = await pool.query(
      'SELECT 1 FROM collaboration_project_members WHERE project_id = $1 AND user_id = $2 AND status = \'active\'',
      [projectId, userId]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Unauthorized access to project workspace' });
    }

    // 1. Project details
    const projectResult = await pool.query('SELECT * FROM collaboration_projects WHERE id = $1', [projectId]);
    const project = projectResult.rows[0];

    // Try to fetch live github stats
    const ownerCheck = await pool.query('SELECT github_token FROM users WHERE id = $1', [project.owner_id]);
    const ownerGithubToken = ownerCheck.rows[0]?.github_token;
    const { extractRepoInfo, verifyAndFetchRepo } = require('../utils/github');
    const repoInfo = extractRepoInfo(project.repo_url);
    if (repoInfo && ownerGithubToken) {
       try {
         project.github_details = await verifyAndFetchRepo(ownerGithubToken, repoInfo.owner, repoInfo.repo);
       } catch (e) {
         console.error('Failed to fetch live github data', e.message);
       }
    }

    // 2. Members list (with usernames/avatars)
    const membersResult = await pool.query(
      `SELECT cpm.role, cpm.status, cpm.joined_at, u.name, pr.username, pr.avatar_url
       FROM collaboration_project_members cpm
       JOIN users u ON cpm.user_id = u.id
       JOIN profiles pr ON cpm.user_id = pr.user_id
       WHERE cpm.project_id = $1
       ORDER BY cpm.joined_at ASC`,
      [projectId]
    );

    // 3. Tasks list (sorted by display_order)
    const tasksResult = await pool.query(
      'SELECT * FROM project_tasks WHERE project_id = $1 ORDER BY display_order ASC, created_at ASC',
      [projectId]
    );

    // 4. Activity timeline logs
    const activitiesResult = await pool.query(
      'SELECT * FROM project_activities WHERE project_id = $1 ORDER BY created_at DESC LIMIT 50',
      [projectId]
    );

    // 5. Chat messages
    const chatResult = await pool.query(
      `SELECT pcm.*, u.name as sender_name, pr.username as sender_username, pr.avatar_url as sender_avatar_url
       FROM project_chat_messages pcm
       JOIN users u ON pcm.sender_id = u.id
       JOIN profiles pr ON pcm.sender_id = pr.user_id
       WHERE pcm.project_id = $1
       ORDER BY pcm.created_at ASC`,
      [projectId]
    );

    res.json({
      project,
      members: membersResult.rows,
      tasks: tasksResult.rows,
      activities: activitiesResult.rows,
      chatMessages: chatResult.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load project workspace details' });
  }
};

// Send a workspace invite to a user
const sendInvitation = async (req, res) => {
  const { projectId } = req.params;
  const { username } = req.body;

  if (!username) return res.status(400).json({ message: 'Username is required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Verify current user is owner or active member
    const memberCheck = await client.query(
      'SELECT 1 FROM collaboration_project_members WHERE project_id = $1 AND user_id = $2 AND status = \'active\'',
      [projectId, req.user.id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // Resolve username to target user ID and github status
    const targetResult = await client.query(
      'SELECT u.id as user_id, u.github_connected, u.github_username FROM users u JOIN profiles pr ON u.id = pr.user_id WHERE pr.username = $1',
      [username.trim()]
    );
    if (targetResult.rows.length === 0) {
      return res.status(404).json({ message: 'User profile not found' });
    }
    const targetUser = targetResult.rows[0];
    const targetUserId = targetUser.user_id;

    if (!targetUser.github_connected || !targetUser.github_username) {
      return res.status(400).json({ message: 'User has not connected their GitHub account yet.' });
    }

    // Get project owner token and repo url
    const projectCheck = await client.query('SELECT owner_id, repo_url FROM collaboration_projects WHERE id = $1', [projectId]);
    const project = projectCheck.rows[0];
    const ownerCheck = await client.query('SELECT github_token FROM users WHERE id = $1', [project.owner_id]);
    const ownerGithubToken = ownerCheck.rows[0]?.github_token;

    const { extractRepoInfo, inviteCollaborator } = require('../utils/github');
    const repoInfo = extractRepoInfo(project.repo_url);
    if (!repoInfo || !ownerGithubToken) {
      return res.status(500).json({ message: 'Project GitHub integration is missing or invalid.' });
    }

    // Call actual GitHub API to invite the target user
    try {
      await inviteCollaborator(ownerGithubToken, repoInfo.owner, repoInfo.repo, targetUser.github_username);
    } catch (err) {
      return res.status(400).json({ message: 'GitHub API error: ' + err.message });
    }

    // Check if already invited or a member
    const existResult = await client.query(
      'SELECT 1 FROM collaboration_project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, targetUserId]
    );
    if (existResult.rows.length > 0) {
      return res.status(400).json({ message: 'User is already a member or has a pending invitation' });
    }

    // Insert pending invitation member
    await client.query(
      `INSERT INTO collaboration_project_members (project_id, user_id, role, status)
       VALUES ($1, $2, 'collaborator', 'pending')`,
      [projectId, targetUserId]
    );

    // Log Activity
    await client.query(
      `INSERT INTO project_activities (project_id, activity_type, description)
       VALUES ($1, 'join', $2)`,
      [projectId, `Sent collaboration invite to @${username.trim()}`]
    );

    await client.query('COMMIT');
    res.json({ message: 'Invitation sent successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to send invitation' });
  } finally {
    client.release();
  }
};

// Accept collaboration invitation
const acceptInvitation = async (req, res) => {
  const userId = req.user.id;
  const { projectId } = req.params;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Update status to active
    const result = await client.query(
      `UPDATE collaboration_project_members 
       SET status = 'active' 
       WHERE project_id = $1 AND user_id = $2 AND status = 'pending'
       RETURNING *`,
      [projectId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Pending invitation not found' });
    }

    // Fetch user details to log username in timeline
    const userResult = await client.query('SELECT username FROM profiles WHERE user_id = $1', [userId]);
    const username = userResult.rows[0]?.username || 'User';

    // Log Activity
    await client.query(
      `INSERT INTO project_activities (project_id, activity_type, description)
       VALUES ($1, 'join', $2)`,
      [projectId, `@${username} accepted request & joined the workspace`]
    );

    await client.query('COMMIT');
    res.json({ message: 'Invitation accepted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to accept invitation' });
  } finally {
    client.release();
  }
};

// Decline/Cancel collaboration invitation
const declineInvitation = async (req, res) => {
  const userId = req.user.id;
  const { projectId } = req.params;

  try {
    const result = await pool.query(
      `DELETE FROM collaboration_project_members 
       WHERE project_id = $1 AND user_id = $2`,
      [projectId, userId]
    );

    res.json({ message: 'Invitation declined or cancelled' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to decline invitation' });
  }
};

// Add chat message in workspace group chat
const addChatMessage = async (req, res) => {
  const userId = req.user.id;
  const { projectId } = req.params;
  const { content, category } = req.body;

  if (!content) return res.status(400).json({ message: 'Message content is required' });

  try {
    const result = await pool.query(
      `INSERT INTO project_chat_messages (project_id, sender_id, content, category)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [projectId, userId, content, category || 'chat']
    );
    const message = result.rows[0];

    // Fetch sender profile details to return complete object
    const profileResult = await pool.query(
      `SELECT u.name as sender_name, pr.username as sender_username, pr.avatar_url as sender_avatar_url
       FROM users u
       JOIN profiles pr ON u.id = pr.user_id
       WHERE u.id = $1`,
      [userId]
    );
    const details = profileResult.rows[0];

    res.status(201).json({
      ...message,
      ...details
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to send chat message' });
  }
};

// Rename workspace chat group title
const updateChatTitle = async (req, res) => {
  const { projectId } = req.params;
  const { chatTitle } = req.body;

  if (!chatTitle) return res.status(400).json({ message: 'Chat title is required' });

  try {
    await pool.query(
      'UPDATE collaboration_projects SET chat_title = $1 WHERE id = $2',
      [chatTitle.trim(), projectId]
    );
    res.json({ message: 'Chat title updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update chat title' });
  }
};

// Add a Kanban task card
const addTask = async (req, res) => {
  const { projectId } = req.params;
  const { title, status } = req.body;

  if (!title) return res.status(400).json({ message: 'Task title is required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Find current max display_order for this lane to place card at bottom
    const orderResult = await client.query(
      'SELECT COALESCE(MAX(display_order), 0) as max_order FROM project_tasks WHERE project_id = $1 AND status = $2',
      [projectId, status || 'todo']
    );
    const nextOrder = (orderResult.rows[0]?.max_order || 0) + 1;

    // Insert task
    const taskResult = await client.query(
      `INSERT INTO project_tasks (project_id, title, status, display_order)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [projectId, title, status || 'todo', nextOrder]
    );
    const task = taskResult.rows[0];

    // Log Activity
    const columnLabel = status === 'todo' ? 'To Do' : status === 'in-progress' ? 'In Progress' : 'Done';
    await client.query(
      `INSERT INTO project_activities (project_id, activity_type, description)
       VALUES ($1, 'task', $2)`,
      [projectId, `Task "${title}" added to ${columnLabel}`]
    );

    await client.query('COMMIT');
    res.status(201).json(task);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to create task card' });
  } finally {
    client.release();
  }
};

// Shift task status lane
const shiftTask = async (req, res) => {
  const { projectId, taskId } = req.params;
  const { status } = req.body;

  if (!status) return res.status(400).json({ message: 'Target status is required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Get current task details to log
    const taskCheck = await client.query('SELECT title, status FROM project_tasks WHERE id = $1', [taskId]);
    if (taskCheck.rows.length === 0) return res.status(404).json({ message: 'Task not found' });
    
    const task = taskCheck.rows[0];

    // Find current max order for target lane
    const orderResult = await client.query(
      'SELECT COALESCE(MAX(display_order), 0) as max_order FROM project_tasks WHERE project_id = $1 AND status = $2',
      [projectId, status]
    );
    const nextOrder = (orderResult.rows[0]?.max_order || 0) + 1;

    // Update status
    await client.query(
      'UPDATE project_tasks SET status = $1, display_order = $2 WHERE id = $3',
      [status, nextOrder, taskId]
    );

    // Log Activity
    const oldLabel = task.status === 'todo' ? 'To Do' : task.status === 'in-progress' ? 'In Progress' : 'Done';
    const newLabel = status === 'todo' ? 'To Do' : status === 'in-progress' ? 'In Progress' : 'Done';
    await client.query(
      `INSERT INTO project_activities (project_id, activity_type, description)
       VALUES ($1, 'task', $2)`,
      [projectId, `Task "${task.title}" shifted from ${oldLabel} to ${newLabel}`]
    );

    await client.query('COMMIT');
    res.json({ message: 'Task shifted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to shift task' });
  } finally {
    client.release();
  }
};

// Reorder task display sequence Up or Down inside a column
const moveTaskOrder = async (req, res) => {
  const { taskId } = req.params;
  const { direction } = req.body; // 'up' or 'down'

  if (!direction) return res.status(400).json({ message: 'Direction is required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Get current task info
    const taskResult = await client.query('SELECT project_id, status, display_order FROM project_tasks WHERE id = $1', [taskId]);
    if (taskResult.rows.length === 0) return res.status(404).json({ message: 'Task not found' });
    
    const task = taskResult.rows[0];

    // Fetch all tasks in the same column sorted by display_order
    const laneResult = await client.query(
      'SELECT id, display_order FROM project_tasks WHERE project_id = $1 AND status = $2 ORDER BY display_order ASC, created_at ASC',
      [task.project_id, task.status]
    );
    const tasks = laneResult.rows;

    const currentIdx = tasks.findIndex(t => t.id === taskId);
    if (currentIdx === -1) return res.status(404).json({ message: 'Task index mismatch' });

    let swapIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
    if (swapIdx < 0 || swapIdx >= tasks.length) {
      await client.query('ROLLBACK');
      return res.json({ message: 'Task is already at boundary position' });
    }

    const currentTask = tasks[currentIdx];
    const swapTask = tasks[swapIdx];

    // Swap display_orders
    await client.query('UPDATE project_tasks SET display_order = $1 WHERE id = $2', [swapTask.display_order, currentTask.id]);
    await client.query('UPDATE project_tasks SET display_order = $1 WHERE id = $2', [currentTask.display_order, swapTask.id]);

    await client.query('COMMIT');
    res.json({ message: 'Task order updated' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to update task order' });
  } finally {
    client.release();
  }
};

module.exports = {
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
};
