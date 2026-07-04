# FOMO (DevSpace)

FOMO is a comprehensive collaboration and social networking platform designed specifically for developers. It bridges the gap between social engagement and project execution by combining a community feed with real-time workspace management.

## Tech Stack

### Frontend
* React
* Vite
* Tailwind CSS
* React Router DOM
* Socket.io-client

### Backend
* Node.js
* Express.js
* PostgreSQL (pg)
* Socket.io (Real-time WebSockets)
* JSON Web Tokens (JWT) for authentication
* Cloudinary (Media storage)
* GitHub REST API Integration

## Core Features

* **Authentication & Profiles:** Secure login, personalized profiles with skills and links, and an interconnected follower network.
* **Social Feed:** Share text and media updates, upvote content, and interact via nested comment threads.
* **Real-time Workspaces (Collaborations):**
  * Live Kanban boards for task management with real-time synchronization.
  * Integrated group chat for workspace members.
  * Live presence indicators for online users.
* **GitHub Integration:**
  * OAuth flow for secure repository access.
  * Live fetching of repository statistics (Stars, Forks, Open Issues).
  * Direct backend-to-backend API calls to dispatch official GitHub repository invitations to collaborators.

## How to Run Locally

### Prerequisites
* Node.js (v16 or higher recommended)
* PostgreSQL
* A Cloudinary Account (for media uploads)
* A GitHub OAuth App (for authentication and repo access)

### 1. Database Setup (PostgreSQL)
1. Install and run a PostgreSQL server locally (default port is `5432`).
2. Connect to your server using a tool like pgAdmin or psql and create a new database (e.g., `fomo_db`).
3. Ensure your server is running and accessible via the specified port. 
4. The backend server is configured to automatically initialize all necessary schemas and tables upon its first successful connection to the database. You only need to provide the correct credentials in the `.env` file.

### 2. GitHub OAuth Setup
To enable authentication and repository invitations:
1. Go to your GitHub Settings > Developer Settings > OAuth Apps.
2. Click "New OAuth App".
3. Set the **Homepage URL** to your frontend URL (e.g., `http://localhost:5173`).
4. Set the **Authorization callback URL** to your backend OAuth callback route (e.g., `http://localhost:5001/auth/github/callback`).
5. Generate a new Client Secret. Keep your **Client ID** and **Client Secret** handy for the backend `.env` file.

### 3. Backend Configuration
Navigate to the `backend` directory and install dependencies:
```bash
cd backend
npm install
```

Create a `.env` file in the `backend` directory with the following variables:
```
PORT=5001
DB_USER=your_postgres_username
DB_PASSWORD=your_postgres_password
DB_HOST=localhost
DB_PORT=5432
DB_NAME=your_database_name
JWT_SECRET=your_secure_jwt_secret
CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_key
CLOUDINARY_API_SECRET=your_cloudinary_secret
GITHUB_CLIENT_ID=your_github_oauth_client_id
GITHUB_CLIENT_SECRET=your_github_oauth_client_secret
```

Start the backend development server:
```bash
npm run dev
```

### 4. Frontend Configuration
Open a new terminal window, navigate to the `frontend` directory, and install dependencies:
```bash
cd frontend
npm install
```

Create a `.env` file in the `frontend` directory:
```
VITE_API_URL=http://localhost:5001
```

Start the frontend development server:
```bash
npm run dev
```

The frontend will typically be accessible at `http://localhost:5173`.
