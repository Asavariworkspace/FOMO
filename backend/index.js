const express = require('express');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');
require('dotenv').config();

require('./controllers/git.controller');

const pool = require('./db/index');

const authRoutes = require('./routes/auth.routes');
const profileRoutes = require('./routes/profile.routes');
const gitRoutes = require('./routes/git.routes');
const postRoutes = require('./routes/post.routes');
const commentRoutes = require('./routes/comment.routes');
const collaborationRoutes = require('./routes/collaboration.routes');
const messageRoutes = require('./routes/message.routes');

const initDb = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS collaboration_projects (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        repo_url VARCHAR(255) NOT NULL,
        github_authorized BOOLEAN DEFAULT FALSE,
        chat_title VARCHAR(200),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS collaboration_project_members (
        project_id UUID REFERENCES collaboration_projects(id) ON DELETE CASCADE,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        role VARCHAR(50) DEFAULT 'collaborator',
        status VARCHAR(50) DEFAULT 'pending',
        joined_at TIMESTAMPTZ DEFAULT NOW(),
        PRIMARY KEY (project_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS project_tasks (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID REFERENCES collaboration_projects(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        status VARCHAR(50) DEFAULT 'todo',
        display_order INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS project_chat_messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID REFERENCES collaboration_projects(id) ON DELETE CASCADE,
        sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        category VARCHAR(50) DEFAULT 'chat',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS project_activities (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID REFERENCES collaboration_projects(id) ON DELETE CASCADE,
        activity_type VARCHAR(50) NOT NULL,
        description TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      ALTER TABLE project_chat_messages ADD COLUMN IF NOT EXISTS read_by UUID[] DEFAULT '{}';

      CREATE TABLE IF NOT EXISTS direct_conversations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user1_id UUID REFERENCES users(id) ON DELETE CASCADE,
        user2_id UUID REFERENCES users(id) ON DELETE CASCADE,
        status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user1_id, user2_id)
      );

      CREATE TABLE IF NOT EXISTS direct_messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id UUID REFERENCES direct_conversations(id) ON DELETE CASCADE,
        sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
        content TEXT,
        image_url VARCHAR(255),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        read_by UUID[] DEFAULT '{}'
      );
    `);
    console.log('Collaboration tables initialized successfully.');
  } catch (err) {
    console.error('Failed to initialize database tables:', err);
  }
};
initDb();

const app = express();
const server = require('http').createServer(app);
const initSocket = require('./controllers/socket.controller');
initSocket(server);

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());

app.use(session({
  secret: process.env.JWT_SECRET,
  resave: false,
  saveUninitialized: false,
}));
app.use(passport.initialize());
app.use(passport.session());

app.use('/auth', authRoutes);
app.use('/auth', gitRoutes);
app.use('/profile', profileRoutes);
app.use('/posts', postRoutes);
app.use('/comments', commentRoutes);
app.use('/collaborations', collaborationRoutes);
app.use('/messages', messageRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 5001;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));