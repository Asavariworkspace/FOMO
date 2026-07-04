import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import Avatar from "../components/Avatar";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

const INITIAL_COLLABORATIONS = [
  {
    id: 101,
    title: "Portfolio Builder Suite",
    description: "A drag-and-drop React dashboard for developers to build clean portfolios and export them as static HTML.",
    repoUrl: "https://github.com/example/portfolio-builder",
    githubAuthorized: true,
    chatTitle: "Portfolio Suite Developers Chat",
    members: [
      { name: "You", username: "currentuser", avatar_url: "", role: "Owner" },
      { name: "Sneha Patel", username: "snehap", avatar_url: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150", role: "Collaborator" }
    ],
    tasks: [
      { id: 1, title: "Design drag-and-drop grid interface", status: "todo" },
      { id: 2, title: "Implement export-to-static HTML engine", status: "in-progress" },
      { id: 3, title: "Setup initial Vite config", status: "done" }
    ],
    timeline: [
      { id: 1, type: "create", text: "Collaboration project created by You", time: "3 days ago" },
      { id: 2, type: "join", text: "Sneha Patel joined the workspace", time: "2 days ago" },
      { id: 3, type: "task", text: "Task 'Setup initial Vite config' moved to Done", time: "Yesterday" }
    ],
    chatMessages: [
      { id: 1, sender: "You", text: "Welcome to the workspace Sneha! Let's use this group chat to coordinate our frontend tasks.", category: "chat", time: "2 days ago" },
      { id: 2, sender: "Sneha Patel", text: "Thanks! I'll start working on the drag-and-drop library integration.", category: "updates", time: "Yesterday" },
      { id: 3, sender: "You", text: "Remember to create a feature branch for grid system updates.", category: "reminders", time: "10h ago" }
    ],
    commits: [
      { hash: "a3f5d12", message: "Initial commit with Vite setup", author: "You", date: "3 days ago" },
      { hash: "8c9e0a2", message: "Add grid workspace canvas component layout", author: "Sneha Patel", date: "Yesterday" }
    ],
    githubDetails: {
      stars: 12,
      forks: 2,
      openIssues: 4,
      contributors: ["You", "snehap"]
    }
  }
];

const CATEGORIES = [
  { id: "chat", label: "Chat", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  { id: "notes", label: "Notes", color: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" },
  { id: "updates", label: "Updates", color: "bg-green-500/10 text-green-400 border-green-500/20" },
  { id: "reminders", label: "Reminders", color: "bg-red-500/10 text-red-400 border-red-500/20" },
  { id: "resources", label: "Resources", color: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
  { id: "media", label: "Media", color: "bg-teal-500/10 text-teal-400 border-teal-500/20" }
];

export default function CollaborationsPage() {
  const { token, user } = useAuth();
  const { socket, onlineUsers } = useSocket() || {};
  const [searchParams, setSearchParams] = useSearchParams();

  const inviteUser = searchParams.get("inviteUser");
  const inviteName = searchParams.get("name") || inviteUser;

  // Projects list
  const [projects, setProjects] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);

  // Active Workspace Detail parameters
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [activeProject, setActiveProject] = useState(null);
  const [activeMembers, setActiveMembers] = useState([]);
  const [activeTasks, setActiveTasks] = useState([]);
  const [activeTimeline, setActiveTimeline] = useState([]);
  const [activeChatMessages, setActiveChatMessages] = useState([]);

  const [workspaceTab, setWorkspaceTab] = useState("overview");

  // Project creation form states
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newRepo, setNewRepo] = useState("");
  const [githubConnected, setGithubConnected] = useState(!!user?.github_connected);

  // Invite Modal State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteUsernameInput, setInviteUsernameInput] = useState("");

  // Chat filter parameters
  const [chatFilter, setChatFilter] = useState("all");
  const [chatInput, setChatInput] = useState("");
  const [selectedChatCategory, setSelectedChatCategory] = useState("chat");
  const [editingChatTitle, setEditingChatTitle] = useState(false);
  const [tempChatTitle, setTempChatTitle] = useState("");

  // Kanban task parameters
  const [newTaskText, setNewTaskText] = useState("");
  const [taskColumnInput, setTaskColumnInput] = useState("");

  const [toastMessage, setToastMessage] = useState("");

  const triggerAlert = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  // Fetch workspaces list on mount
  const fetchWorkspaces = useCallback(async () => {
    try {
      const res = await fetch(`${API}/collaborations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.active || []);
        setPendingRequests(data.pending || []);
      } else {
        throw new Error();
      }
    } catch {
      // Fallback local storage sync
      const saved = localStorage.getItem("collab_projects");
      const list = saved ? JSON.parse(saved) : INITIAL_COLLABORATIONS;
      setProjects(list);
      setPendingRequests([]);
    }
  }, [token]);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  // Fetch active workspace details on selection
  const fetchActiveWorkspaceDetails = useCallback(async (projectId) => {
    try {
      const res = await fetch(`${API}/collaborations/${projectId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setActiveProject(data.project);
        setActiveMembers(data.members || []);
        setActiveTasks(data.tasks || []);
        setActiveTimeline(data.activities || []);
        setActiveChatMessages(data.chatMessages || []);
      } else {
        throw new Error();
      }
    } catch {
      // Fallback local storage query
      const localProj = projects.find(p => p.id === projectId || p.id === Number(projectId));
      if (localProj) {
        setActiveProject(localProj);
        setActiveMembers(localProj.members || []);
        setActiveTasks(localProj.tasks || []);
        setActiveTimeline(localProj.timeline || []);
        setActiveChatMessages(localProj.chatMessages || []);
      }
    }
  }, [token, projects]);

  useEffect(() => {
    if (activeProjectId) {
      fetchActiveWorkspaceDetails(activeProjectId);
    }
  }, [activeProjectId, fetchActiveWorkspaceDetails]);

  // Socket event listeners for active project
  useEffect(() => {
    if (activeProjectId && socket) {
      socket.emit('join_project_room', activeProjectId);
      
      const onReceiveMessage = (msg) => {
        setActiveChatMessages(prev => {
          if (prev.find(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      };
      
      const onMessageRead = ({ messageId, read_by }) => {
        setActiveChatMessages(prev => prev.map(m => m.id === messageId ? { ...m, read_by } : m));
      };
      
      const onTaskUpdate = () => fetchActiveWorkspaceDetails(activeProjectId);
      
      socket.on('receive_message', onReceiveMessage);
      socket.on('message_read', onMessageRead);
      socket.on('task_update', onTaskUpdate);
      socket.on('activity_update', onTaskUpdate);

      return () => {
        socket.emit('leave_project_room', activeProjectId);
        socket.off('receive_message', onReceiveMessage);
        socket.off('message_read', onMessageRead);
        socket.off('task_update', onTaskUpdate);
        socket.off('activity_update', onTaskUpdate);
      };
    }
  }, [activeProjectId, socket, fetchActiveWorkspaceDetails]);

  // Mark messages as read when viewing chat
  useEffect(() => {
    if (workspaceTab === 'chat' && socket && activeChatMessages.length > 0) {
      activeChatMessages.forEach(msg => {
        const isMe = msg.sender === "You" || msg.sender_username === user?.username || msg.sender_id === user?.id;
        const readBy = msg.read_by || [];
        if (!isMe && !readBy.includes(user?.id)) {
          socket.emit('mark_message_read', { messageId: msg.id, projectId: activeProjectId });
        }
      });
    }
  }, [workspaceTab, activeChatMessages, socket, user?.id, activeProjectId]);

  // Accept Invite Action
  const handleAcceptInvite = async (projectId) => {
    try {
      const res = await fetch(`${API}/collaborations/${projectId}/accept`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        triggerAlert("Workspace invitation accepted!");
        fetchWorkspaces();
      }
    } catch {
      triggerAlert("Failed to accept invitation.");
    }
  };

  // Decline Invite Action
  const handleDeclineInvite = async (projectId) => {
    try {
      const res = await fetch(`${API}/collaborations/${projectId}/decline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        triggerAlert("Invitation declined.");
        fetchWorkspaces();
      }
    } catch {
      triggerAlert("Action failed.");
    }
  };

  // Connect GitHub actual OAuth
  const handleConnectGithub = () => {
    window.location.href = `${API}/auth/github/connect?token=${token}`;
  };

  // Submit project creation
  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newRepo.trim()) {
      triggerAlert("Project Title and GitHub Repository URL are required!");
      return;
    }
    if (!user?.github_connected && !githubConnected) {
      triggerAlert("Please authenticate with GitHub first to manage repository permissions.");
      return;
    }

    try {
      const res = await fetch(`${API}/collaborations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim(),
          repoUrl: newRepo.trim()
        })
      });

      if (res.ok) {
        triggerAlert("Project Workspace initialized!");
        setShowCreateForm(false);
        setNewTitle("");
        setNewDesc("");
        setNewRepo("");
        setGithubConnected(false);
        fetchWorkspaces();
      } else {
        throw new Error();
      }
    } catch {
      // Local storage fallback fallback logic
      const createdProject = {
        id: Date.now(),
        title: newTitle.trim(),
        description: newDesc.trim(),
        repoUrl: newRepo.trim(),
        githubAuthorized: true,
        chatTitle: `${newTitle.trim()} Dev Team`,
        members: [{ name: "You", username: "currentuser", avatar_url: "", role: "Owner", status: "active" }],
        tasks: [],
        timeline: [{ id: Date.now(), type: "create", text: "Workspace project created by You", time: "Just now" }],
        chatMessages: [],
        commits: [{ hash: "7f4c3a1", message: "Initial repository setup link", author: "You", date: "Just now" }],
        githubDetails: { stars: 0, forks: 0, openIssues: 0, contributors: ["You"] }
      };

      const updated = [createdProject, ...projects];
      setProjects(updated);
      localStorage.setItem("collab_projects", JSON.stringify(updated));
      setShowCreateForm(false);
      triggerAlert(`Project "${newTitle}" created locally.`);
    }
  };

  // Invite user process
  const handleInviteUser = async (project) => {
    try {
      const res = await fetch(`${API}/collaborations/${project.id}/invite`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ username: inviteUser })
      });

      if (res.ok) {
        triggerAlert(`Invitation request sent to @${inviteUser}!`);
        setSearchParams({});
        fetchWorkspaces();
      } else {
        const errorData = await res.json();
        triggerAlert(errorData.message || "Failed to invite member.");
      }
    } catch {
      // Local storage fallback logic
      const updated = projects.map(p => {
        if (p.id === project.id) {
          if (p.members.some(m => m.username === inviteUser)) return p;
          
          const newMember = {
            name: inviteName,
            username: inviteUser,
            avatar_url: `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150`,
            role: "Collaborator",
            status: "pending"
          };
          return {
            ...p,
            members: [...p.members, newMember],
            timeline: [...p.timeline, { id: Date.now(), type: "join", text: `Sent collaboration invite to ${inviteName} (@${inviteUser})`, time: "Just now" }]
          };
        }
        return p;
      });

      setProjects(updated);
      localStorage.setItem("collab_projects", JSON.stringify(updated));
      triggerAlert(`Invitation sent locally to @${inviteUser}.`);
      setSearchParams({});
    }
  };

  // Invite trigger from within active workspace popup
  const handlePopupInviteSubmit = async (e) => {
    e.preventDefault();
    if (!inviteUsernameInput.trim() || !activeProjectId) return;

    const username = inviteUsernameInput.trim().toLowerCase();

    try {
      const res = await fetch(`${API}/collaborations/${activeProjectId}/invite`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ username })
      });

      if (res.ok) {
        triggerAlert(`Invite sent to @${username}.`);
        setInviteUsernameInput("");
        setShowInviteModal(false);
        fetchActiveWorkspaceDetails(activeProjectId);
      } else {
        const err = await res.json();
        triggerAlert(err.message || "Invite failed.");
      }
    } catch {
      // Local storage fallback logic
      const updated = projects.map(p => {
        if (p.id === activeProjectId) {
          if (p.members.some(m => m.username === username)) return p;
          
          const newMember = {
            name: username.charAt(0).toUpperCase() + username.slice(1),
            username: username,
            avatar_url: "",
            role: "Collaborator",
            status: "pending"
          };
          return {
            ...p,
            members: [...p.members, newMember],
            timeline: [...p.timeline, { id: Date.now(), type: "join", text: `Sent collaboration invite to @${username}`, time: "Just now" }]
          };
        }
        return p;
      });

      setProjects(updated);
      localStorage.setItem("collab_projects", JSON.stringify(updated));
      triggerAlert(`Invite queued locally for @${username}.`);
      setInviteUsernameInput("");
      setShowInviteModal(false);
      fetchActiveWorkspaceDetails(activeProjectId);
    }
  };

  // Chat message submit
  const handleSendChatMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeProjectId) return;

    if (socket) {
      socket.emit('send_message', { projectId: activeProjectId, content: chatInput.trim(), category: selectedChatCategory });
      setChatInput("");
      return;
    }

    try {
      const res = await fetch(`${API}/collaborations/${activeProjectId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ content: chatInput.trim(), category: selectedChatCategory })
      });

      if (res.ok) {
        setChatInput("");
        fetchActiveWorkspaceDetails(activeProjectId);
      }
    } catch {
      // Local storage fallback logic
      const newMessage = {
        id: Date.now(),
        sender: "You",
        text: chatInput.trim(),
        category: selectedChatCategory,
        time: "Just now"
      };

      const updated = projects.map(p => {
        if (p.id === activeProjectId) {
          return { ...p, chatMessages: [...p.chatMessages, newMessage] };
        }
        return p;
      });

      setProjects(updated);
      localStorage.setItem("collab_projects", JSON.stringify(updated));
      setChatInput("");
      fetchActiveWorkspaceDetails(activeProjectId);
    }
  };

  // Rename group chat title
  const handleSaveChatTitle = async () => {
    if (!tempChatTitle.trim()) return;

    try {
      const res = await fetch(`${API}/collaborations/${activeProjectId}/chat-title`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ chatTitle: tempChatTitle.trim() })
      });

      if (res.ok) {
        setEditingChatTitle(false);
        fetchActiveWorkspaceDetails(activeProjectId);
      }
    } catch {
      // Local storage fallback logic
      const updated = projects.map(p => {
        if (p.id === activeProjectId) {
          return { ...p, chatTitle: tempChatTitle.trim() };
        }
        return p;
      });

      setProjects(updated);
      localStorage.setItem("collab_projects", JSON.stringify(updated));
      setEditingChatTitle(false);
      fetchActiveWorkspaceDetails(activeProjectId);
    }
  };

  // Add Kanban task
  const handleAddTask = async (columnId) => {
    if (!newTaskText.trim()) return;

    try {
      const res = await fetch(`${API}/collaborations/${activeProjectId}/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ title: newTaskText.trim(), status: columnId })
      });

      if (res.ok) {
        setNewTaskText("");
        setTaskColumnInput("");
        fetchActiveWorkspaceDetails(activeProjectId);
        if (socket) socket.emit('task_update', { projectId: activeProjectId });
      }
    } catch {
      // Local storage fallback logic
      const newTask = {
        id: Date.now(),
        title: newTaskText.trim(),
        status: columnId
      };

      const updated = projects.map(p => {
        if (p.id === activeProjectId) {
          return {
            ...p,
            tasks: [...p.tasks, newTask],
            timeline: [...p.timeline, { id: Date.now(), type: "task", text: `Task "${newTask.title}" added to To Do`, time: "Just now" }]
          };
        }
        return p;
      });

      setProjects(updated);
      localStorage.setItem("collab_projects", JSON.stringify(updated));
      setNewTaskText("");
      setTaskColumnInput("");
      fetchActiveWorkspaceDetails(activeProjectId);
    }
  };

  // Shift Kanban task status lane
  const handleShiftTask = async (taskId, targetStatus) => {
    try {
      const res = await fetch(`${API}/collaborations/${activeProjectId}/tasks/${taskId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: targetStatus })
      });

      if (res.ok) {
        fetchActiveWorkspaceDetails(activeProjectId);
      }
    } catch {
      // Local storage fallback logic
      const updated = projects.map(p => {
        if (p.id === activeProjectId) {
          const task = p.tasks.find(t => t.id === taskId);
          return {
            ...p,
            tasks: p.tasks.map(t => t.id === taskId ? { ...t, status: targetStatus } : t),
            timeline: [...p.timeline, { id: Date.now(), type: "task", text: `Task "${task.title}" shifted lane`, time: "Just now" }]
          };
        }
        return p;
      });

      setProjects(updated);
      localStorage.setItem("collab_projects", JSON.stringify(updated));
      fetchActiveWorkspaceDetails(activeProjectId);
    }
  };

  // Shift Kanban task order display position
  const handleMoveTaskOrder = async (taskId, direction) => {
    try {
      const res = await fetch(`${API}/collaborations/tasks/${taskId}/reorder`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ direction })
      });

      if (res.ok) {
        fetchActiveWorkspaceDetails(activeProjectId);
      }
    } catch {
      // Local storage fallback logic
      const updated = projects.map(p => {
        if (p.id === activeProjectId) {
          const idx = p.tasks.findIndex(t => t.id === taskId);
          if (idx === -1) return p;

          const updatedTasks = [...p.tasks];
          const targetIdx = direction === "up" ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= updatedTasks.length) return p;

          const temp = updatedTasks[idx];
          updatedTasks[idx] = updatedTasks[targetIdx];
          updatedTasks[targetIdx] = temp;

          return { ...p, tasks: updatedTasks };
        }
        return p;
      });

      setProjects(updated);
      localStorage.setItem("collab_projects", JSON.stringify(updated));
      fetchActiveWorkspaceDetails(activeProjectId);
    }
  };

  // Renders a horizontal contributions graph chart
  const renderGithubContributionGraph = () => {
    const contributions = [
      { name: "You", percentage: 48, count: 32, color: "bg-brand-500" },
      { name: "Sneha Patel", percentage: 34, count: 23, color: "bg-emerald-500" },
      { name: "Arjun Mehta", percentage: 18, count: 12, color: "bg-blue-500" }
    ];

    return (
      <div className="border border-[var(--border-default)] rounded-xl p-5 bg-[var(--surface-primary)] shadow-sm space-y-4">
        <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Repository Contributions</h3>
        <div className="space-y-4">
          {contributions.map(c => (
            <div key={c.name} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[var(--text-primary)]">{c.name}</span>
                <span className="text-[var(--text-muted)]">{c.count} commits ({c.percentage}%)</span>
              </div>
              <div className="w-full bg-[var(--surface-secondary)] rounded-full h-2 overflow-hidden border border-[var(--border-default)]/60">
                <div className={`h-full ${c.color} transition-all duration-500`} style={{ width: `${c.percentage}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full px-4 py-2">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 right-4 p-4 bg-brand-500 text-white rounded-lg shadow-lg z-50 text-xs font-semibold max-w-sm animate-fadeIn">
          {toastMessage}
        </div>
      )}
      {activeProjectId === null ? (
        // ------------------ MAIN COLLABORATIONS PAGE ------------------
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-4">
            <div>
              <h1 className="text-xl font-bold text-[var(--text-primary)]">Collaboration Project Workspaces</h1>
              <p className="text-xs text-[var(--text-muted)] mt-1">Manage private codebases, task boards, and chat logs.</p>
            </div>
            <button
              onClick={() => { setShowCreateForm(true); setGithubConnected(false); }}
              className="px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
            >
              + Initialize Workspace
            </button>
          </div>

          {/* Pending Invitations list banner */}
          {pendingRequests.length > 0 && (
            <div className="border border-brand-500/20 bg-brand-500/5 p-4 rounded-xl space-y-3">
              <h2 className="text-xs font-bold text-brand-400">Pending Collaboration Workspace Invites</h2>
              <div className="space-y-3">
                {pendingRequests.map(req => (
                  <div key={req.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-lg">
                    <div>
                      <h3 className="text-xs font-bold text-[var(--text-primary)]">"{req.title}"</h3>
                      <p className="text-[10px] text-[var(--text-muted)] mt-0.5">Invited by @{req.owner_username} ({req.owner_name}) to repository {req.repo_url}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleDeclineInvite(req.id)}
                        className="px-3 py-1 border border-red-500/20 text-red-500 hover:bg-red-500/5 text-[10px] font-semibold rounded transition-colors"
                      >
                        Decline
                      </button>
                      <button
                        onClick={() => handleAcceptInvite(req.id)}
                        className="px-4.5 py-1 bg-brand-500 hover:bg-brand-600 text-white text-[10px] font-semibold rounded shadow-sm transition-colors"
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Invite User redirect panel */}
          {inviteUser && (
            <div className="p-5 border border-brand-500/20 bg-brand-500/5 rounded-lg space-y-3">
              <h2 className="text-xs font-bold text-brand-400">Invite Developer to Project</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                You want to invite <span className="font-bold text-[var(--text-primary)]">{inviteName} (@{inviteUser})</span>. Select a project:
              </p>
              
              {projects.length === 0 ? (
                <div className="p-4 bg-[var(--surface-primary)] border border-dashed border-[var(--border-default)] rounded text-center">
                  <p className="text-xs text-[var(--text-muted)] mb-3">You don't own any active collaboration projects yet.</p>
                  <button
                    onClick={() => { setShowCreateForm(true); setGithubConnected(false); }}
                    className="px-4 py-1.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold rounded"
                  >
                    Create Project
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {projects.map(p => (
                    <button
                      key={p.id}
                      onClick={() => handleInviteUser(p)}
                      className="px-4 py-2 border border-[var(--border-default)] hover:border-brand-500/50 bg-[var(--surface-primary)] hover:bg-brand-500/5 text-xs text-[var(--text-primary)] font-semibold rounded-lg transition-all"
                    >
                      Invite to "{p.title}"
                    </button>
                  ))}
                  <button 
                    onClick={() => setSearchParams({})}
                    className="px-4 py-2 text-xs border border-transparent hover:border-[var(--border-default)] text-[var(--text-muted)] rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Project creation panel */}
          {showCreateForm && (
            <div className="border border-[var(--border-default)] rounded-xl bg-[var(--surface-primary)] p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">Initialize Collaboration Project</h2>
                <button onClick={() => setShowCreateForm(false)} className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">✕ Close</button>
              </div>

              <form onSubmit={handleCreateProject} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-[var(--text-secondary)] block mb-1">PROJECT TITLE</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Portfolio Builder Suite"
                      value={newTitle}
                      onChange={e => setNewTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[var(--text-secondary)] block mb-1">GITHUB REPOSITORY URL</label>
                    <input
                      type="url"
                      required
                      placeholder="https://github.com/username/repo"
                      value={newRepo}
                      onChange={e => setNewRepo(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[var(--text-secondary)] block mb-1">PROJECT DESCRIPTION</label>
                  <textarea
                    rows="3"
                    placeholder="Provide a detailed description of the project goals, tech stack, and scope..."
                    value={newDesc}
                    onChange={e => setNewDesc(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="p-4 border border-[var(--border-default)] rounded-lg bg-[var(--surface-secondary)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">GitHub Authorization</p>
                    <p className="text-[10px] text-[var(--text-muted)] mt-0.5">Link repository permissions to FOMO so it can manage collaborator invitations.</p>
                  </div>
                  {user?.github_connected || githubConnected ? (
                    <span className="px-3.5 py-1.5 bg-emerald-500/10 text-emerald-500 text-xs font-semibold border border-emerald-500/20 rounded-md">
                      ✓ Connected & Authorized
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleConnectGithub}
                      className="px-4 py-2 bg-[#24292e] text-white hover:bg-black text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors"
                    >
                      <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.11.82-.26.82-.577v-2.234c-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22v3.293c0 .319.22.694.825.576C20.565 21.795 24 17.3 24 12c0-6.63-5.37-12-12-12z"/></svg>
                      Connect GitHub
                    </button>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="px-4 py-2 border border-[var(--border-default)] text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold rounded-lg"
                  >
                    Create Project
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Active Workspaces list */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map(p => (
              <div 
                key={p.id} 
                className="border border-[var(--border-default)] bg-[var(--surface-primary)] hover:border-brand-500/50 rounded-xl p-5 flex flex-col justify-between shadow-sm transition-all"
              >
                <div>
                  <h2 className="text-sm font-bold text-[var(--text-primary)] mb-2">{p.title}</h2>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-3 mb-4 leading-relaxed">{p.description}</p>
                  
                  <div className="space-y-1.5 mb-4">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--text-muted)]">Active Developers</span>
                      <span className="font-semibold text-[var(--text-secondary)]">
                        {p.member_count !== undefined ? p.member_count : (p.members?.filter(m => !m.status || m.status === 'active').length || 1)} members
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--text-muted)]">Open tasks</span>
                      <span className="font-semibold text-[var(--text-secondary)]">
                        {p.open_tasks !== undefined ? p.open_tasks : (p.tasks?.filter(t => t.status !== "done").length || 0)} remaining
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-default)]/60 flex items-center justify-between">
                  <a href={p.repoUrl} target="_blank" rel="noreferrer" className="text-[10px] text-[var(--text-muted)] hover:underline font-mono truncate max-w-[200px]">
                    {p.repoUrl}
                  </a>
                  <button
                    onClick={() => setActiveProjectId(p.id)}
                    className="px-3.5 py-1.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold rounded-md shadow-sm transition-colors"
                  >
                    Open Workspace
                  </button>
                </div>
              </div>
            ))}
            {projects.length === 0 && pendingRequests.length === 0 && (
              <p className="text-xs text-[var(--text-muted)] text-center col-span-2 py-12">
                No active project workspaces yet. Click the top-right button to initialize your first one!
              </p>
            )}
          </div>
        </div>
      ) : (
        // ------------------ WORKSPACE ACTIVE STATE PANEL ------------------
        activeProject && (
          <div className="space-y-4">
            
            {/* Header toolbar */}
            <div className="border border-[var(--border-default)] bg-[var(--surface-primary)] rounded-xl px-4 py-2 flex items-center justify-between shadow-sm animate-fadeIn">
              
              {/* Horizontal Navigation: Small height */}
              <div className="flex gap-1 text-xs font-semibold">
                {[
                  { id: "overview", label: "Overview" },
                  { id: "chat", label: "Group Chat" },
                  { id: "tasks", label: "Task Board" },
                  { id: "timeline", label: "Activity" },
                  { id: "github", label: "GitHub" }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setWorkspaceTab(tab.id)}
                    className={`px-3 py-1.5 rounded-md transition-all ${
                      workspaceTab === tab.id
                        ? "bg-[var(--surface-secondary)] text-[var(--text-primary)] shadow-sm border border-[var(--border-default)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Right Side: Small Title and Exit Cross */}
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-bold text-[var(--text-muted)] tracking-wide">{activeProject.title}</span>
                <button
                  onClick={() => { setActiveProjectId(null); setActiveProject(null); }}
                  className="p-1 rounded hover:bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-danger transition-colors shrink-0"
                  title="Leave Workspace"
                >
                  <svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            </div>

            {/* ACTIVE TAB VIEWS */}
            {workspaceTab === "overview" && (
              <div className="space-y-4 animate-fadeIn">
                {/* Description */}
                <div className="border border-[var(--border-default)] bg-[var(--surface-primary)] rounded-xl p-6 shadow-sm space-y-3">
                  <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Project Description</h3>
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">{activeProject.description || "No project description provided yet."}</p>
                </div>

                {/* Members list */}
                <div className="border border-[var(--border-default)] bg-[var(--surface-primary)] rounded-xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2.5">
                    <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                      Workspace Collaborators ({activeMembers.filter(m => !m.status || m.status === "active").length})
                    </h3>
                    <button 
                      onClick={() => setShowInviteModal(true)}
                      className="px-3 py-1 bg-brand-500 hover:bg-brand-600 text-white text-[10px] font-bold rounded-lg shadow-sm"
                    >
                      + Invite Member
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {activeMembers
                      .filter(m => !m.status || m.status === "active")
                      .map(member => (
                        <div key={member.username} className="flex items-center justify-between p-3 bg-[var(--surface-secondary)]/50 border border-[var(--border-default)]/60 rounded-lg">
                          <div className="flex items-center gap-2.5">
                            <div className="relative">
                              <Avatar name={member.name} src={member.avatar_url} size="sm" />
                              {onlineUsers?.has(member.user_id) && (
                                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-[var(--surface-primary)] rounded-full"></span>
                              )}
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                                {member.name}
                              </p>
                              <p className="text-[9px] text-[var(--text-muted)]">@{member.username}</p>
                            </div>
                          </div>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded border ${
                            member.role === "Owner" 
                              ? "bg-brand-500/10 text-brand-400 border-brand-500/20" 
                              : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                          }`}>
                            {member.role}
                          </span>
                        </div>
                      ))}
                  </div>

                  {activeMembers.some(m => m.status === "pending") && (
                    <div className="pt-4 border-t border-[var(--border-default)]/40 mt-4">
                      <h4 className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">Pending Invitations</h4>
                      <div className="flex flex-wrap gap-2.5">
                        {activeMembers
                          .filter(m => m.status === "pending")
                          .map(member => (
                            <div key={member.username} className="px-3 py-1.5 bg-[var(--surface-secondary)]/30 border border-[var(--border-default)]/40 rounded-lg text-xs text-[var(--text-secondary)] flex items-center gap-1.5 animate-fadeIn">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                              <span>@{member.username}</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {workspaceTab === "chat" && (
              <div className="border border-[var(--border-default)] bg-[var(--surface-primary)] rounded-xl flex flex-col h-[550px] overflow-hidden shadow-sm animate-fadeIn">
                
                {/* Chat Title header bar */}
                <div className="p-3 border-b border-[var(--border-default)] flex items-center justify-between bg-[var(--surface-secondary)]/30">
                  <div className="flex-1 max-w-md">
                    {editingChatTitle ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={tempChatTitle}
                          onChange={e => setTempChatTitle(e.target.value)}
                          className="px-2 py-1 text-xs bg-[var(--surface-primary)] border border-[var(--border-default)] rounded text-[var(--text-primary)] focus:outline-none focus:border-brand-500 flex-1 font-semibold"
                        />
                        <button onClick={handleSaveChatTitle} className="px-2 py-1 bg-brand-500 text-white rounded text-[10px] font-semibold font-semibold">Save</button>
                        <button onClick={() => setEditingChatTitle(false)} className="text-[10px] text-[var(--text-muted)]">Cancel</button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h2 className="text-xs font-bold text-[var(--text-primary)] truncate">{activeProject.chat_title || activeProject.chatTitle}</h2>
                        <button
                          onClick={() => { setEditingChatTitle(true); setTempChatTitle(activeProject.chat_title || activeProject.chatTitle); }}
                          className="text-[10px] text-brand-400 hover:underline"
                        >
                          (rename group)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Category filters */}
                  <div className="flex items-center gap-1 overflow-x-auto max-w-lg">
                    <button
                      onClick={() => setChatFilter("all")}
                      className={`px-2.5 py-0.5 rounded text-[10px] font-semibold transition-all border ${
                        chatFilter === "all"
                          ? "bg-[var(--text-primary)] text-[var(--surface-primary)] border-transparent"
                          : "bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border-default)]"
                      }`}
                    >
                      All
                    </button>
                    {CATEGORIES.map(cat => (
                      <button
                        key={cat.id}
                        onClick={() => setChatFilter(cat.id)}
                        className={`px-2.5 py-0.5 rounded text-[10px] font-semibold transition-all border ${
                          chatFilter === cat.id
                            ? "bg-[var(--text-primary)] text-[var(--surface-primary)] border-transparent"
                            : `${cat.color}`
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                  </div>
                </div>

                {/* Messages feed */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {activeChatMessages
                    .filter(m => chatFilter === "all" || m.category === chatFilter)
                    .map(msg => {
                      const isMe = msg.sender === "You" || msg.sender_username === user?.username;
                      const senderName = isMe ? "You" : msg.sender_name;
                      return (
                        <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"} animate-fadeIn`}>
                          <div className={`flex gap-2.5 max-w-[70%] ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                            <Avatar name={senderName} src={msg.sender_avatar_url} size="sm" />
                            <div className="space-y-1">
                              <div className={`flex items-center gap-1.5 ${isMe ? "justify-end" : "justify-start"}`}>
                                <span className="text-[10px] font-bold text-[var(--text-primary)]">{senderName}</span>
                                <span className="text-[8px] text-[var(--text-muted)]">
                                  {msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : msg.time}
                                </span>
                              </div>
                              
                              {/* Category Bubble */}
                              <div className={`p-2.5 rounded-xl text-xs leading-relaxed break-words border relative ${
                                isMe 
                                  ? "bg-brand-500 text-white rounded-tr-none border-brand-500/30" 
                                  : msg.category === "chat" ? "bg-[var(--surface-secondary)] border-[var(--border-default)] rounded-tl-none" :
                                    msg.category === "notes" ? "bg-yellow-500/5 border-yellow-500/15 text-yellow-300/95 rounded-tl-none" :
                                    msg.category === "updates" ? "bg-green-500/5 border-green-500/15 text-green-300/95 rounded-tl-none" :
                                    msg.category === "reminders" ? "bg-red-500/5 border-red-500/15 text-red-300/95 rounded-tl-none" :
                                    msg.category === "resources" ? "bg-purple-500/5 border-purple-500/15 text-purple-300/95 rounded-tl-none" :
                                    "bg-teal-500/5 border-teal-500/15 text-teal-300/95 rounded-tl-none"
                              }`}>
                                {msg.content || msg.text}
                                {isMe && (
                                  <span className="absolute -bottom-4 right-0 text-[10px] text-brand-400 font-bold whitespace-nowrap">
                                    {(msg.read_by && msg.read_by.length > 1) ? "✓✓" : "✓"}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* Message form */}
                <form onSubmit={handleSendChatMessage} className="p-3 border-t border-[var(--border-default)] flex items-center gap-2 bg-[var(--surface-secondary)]/20">
                  <select
                    value={selectedChatCategory}
                    onChange={e => setSelectedChatCategory(e.target.value)}
                    className="text-xs bg-[var(--surface-primary)] border border-[var(--border-default)] rounded px-2.5 py-1.5 text-[var(--text-secondary)] focus:outline-none focus:border-brand-500 shrink-0"
                  >
                    {CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.label}</option>
                    ))}
                  </select>

                  <input
                    type="text"
                    placeholder="Type a message..."
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 bg-[var(--surface-primary)] border border-[var(--border-default)] rounded text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-brand-500"
                  />

                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    className="px-4 py-1.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-xs font-semibold rounded shadow-sm shrink-0"
                  >
                    Send
                  </button>
                </form>
              </div>
            )}

            {workspaceTab === "tasks" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[460px] w-full animate-fadeIn">
                {["todo", "in-progress", "done"].map(columnId => {
                  const columnTitle = columnId === "todo" ? "To Do" : columnId === "in-progress" ? "In Progress" : "Done";
                  const columnBg = columnId === "todo" ? "bg-blue-500/5 border-blue-500/10" : columnId === "in-progress" ? "bg-yellow-500/5 border-yellow-500/10" : "bg-green-500/5 border-green-500/10";
                  
                  const filteredTasks = activeTasks.filter(t => t.status === columnId);

                  return (
                    <div key={columnId} className={`border rounded-xl flex flex-col justify-between overflow-hidden ${columnBg} shadow-sm h-full`}>
                      {/* Header */}
                      <div className="p-3 border-b border-[var(--border-default)]/60 flex items-center justify-between">
                        <h3 className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                          {columnTitle}
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                            {filteredTasks.length}
                          </span>
                        </h3>
                      </div>

                      {/* Scrollable short cards container */}
                      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                        {filteredTasks.map(task => (
                          <div key={task.id} className="border border-[var(--border-default)] bg-[var(--surface-primary)] p-3 rounded-lg shadow-sm flex flex-col justify-between gap-2.5 animate-fadeIn">
                            <p className="text-xs text-[var(--text-primary)] font-medium leading-relaxed">{task.title}</p>
                            
                            {/* Order shifting and Status shifting toolbar */}
                            <div className="flex items-center justify-between pt-1 border-t border-[var(--border-default)]/40 text-[9px] text-[var(--text-muted)]">
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => handleMoveTaskOrder(task.id, "up")}
                                  className="hover:text-brand-400 font-bold px-0.5"
                                  title="Move task card up"
                                >
                                  ▲ Up
                                </button>
                                <button
                                  onClick={() => handleMoveTaskOrder(task.id, "down")}
                                  className="hover:text-brand-400 font-bold px-0.5"
                                  title="Move task card down"
                                >
                                  ▼ Down
                                </button>
                              </div>

                              <div className="flex items-center gap-1">
                                {columnId !== "todo" && (
                                  <button
                                    onClick={() => handleShiftTask(task.id, columnId === "in-progress" ? "todo" : "in-progress")}
                                    className="hover:text-brand-400 px-0.5"
                                  >
                                    ← Back
                                  </button>
                                )}
                                {columnId !== "done" && (
                                  <button
                                    onClick={() => handleShiftTask(task.id, columnId === "todo" ? "in-progress" : "done")}
                                    className="hover:text-brand-400 px-0.5"
                                  >
                                    Next →
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Quick Task Add */}
                      <div className="p-2 border-t border-[var(--border-default)] bg-[var(--surface-primary)]">
                        {taskColumnInput === columnId ? (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              placeholder="Task name..."
                              value={newTaskText}
                              onChange={e => setNewTaskText(e.target.value)}
                              className="w-full px-2.5 py-1 text-xs bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded text-[var(--text-primary)] focus:outline-none"
                            />
                            <div className="flex justify-end gap-1">
                              <button onClick={() => setTaskColumnInput("")} className="px-2 py-0.5 text-[9px] text-[var(--text-muted)]">Cancel</button>
                              <button onClick={() => handleAddTask(columnId)} className="px-2 py-0.5 bg-brand-500 text-white rounded text-[9px] font-semibold font-semibold">Add</button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setTaskColumnInput(columnId); setNewTaskText(""); }}
                            className="w-full text-left py-1 px-2.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] rounded transition-colors"
                          >
                            + Add Task Card
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {workspaceTab === "timeline" && (
              <div className="border border-[var(--border-default)] bg-[var(--surface-primary)] rounded-xl p-6 shadow-sm animate-fadeIn">
                <h2 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-6">Workspace Activity Timeline</h2>
                
                <div className="space-y-5 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-[2px] before:bg-[var(--border-default)]/60">
                  {activeTimeline.map((event, idx) => {
                    let iconBg = "bg-blue-500";
                    if (event.activity_type === "join" || event.type === "join") iconBg = "bg-purple-500";
                    if (event.activity_type === "task" || event.type === "task") iconBg = "bg-amber-500";

                    return (
                      <div key={event.id || idx} className="flex gap-4 items-start relative animate-fadeIn">
                        <span className={`w-2.5 h-2.5 rounded-full ${iconBg} ring-4 ring-[var(--surface-primary)] shrink-0 ml-1.5 mt-1.5 z-10`} />
                        <div>
                          <p className="text-xs text-[var(--text-primary)] font-medium">{event.description || event.text}</p>
                          <span className="text-[10px] text-[var(--text-muted)] mt-0.5 block">
                            {event.created_at ? new Date(event.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : event.time}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {workspaceTab === "github" && (
              <div className="space-y-4 animate-fadeIn">
                {/* Graph */}
                {renderGithubContributionGraph()}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Commits */}
                  <div className="md:col-span-2 border border-[var(--border-default)] bg-[var(--surface-primary)] rounded-xl p-5 shadow-sm space-y-4">
                    <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider border-b border-[var(--border-default)] pb-2">Recent Commits</h3>
                    <div className="divide-y divide-[var(--border-default)]/50">
                      {(activeProject.commits || [
                        { hash: "a3f5d12", message: "Initial commit with setup framework", author: "You", date: "3 days ago" }
                      ]).map(commit => (
                        <div key={commit.hash} className="py-3 flex items-start justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--text-primary)] truncate">{commit.message}</p>
                            <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{commit.author} committed {commit.date}</p>
                          </div>
                          <span className="text-[10px] font-mono px-2 py-0.5 bg-[var(--surface-secondary)] text-[var(--text-muted)] rounded border border-[var(--border-default)] shrink-0">
                            {commit.hash}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Statistics */}
                  <div className="border border-[var(--border-default)] bg-[var(--surface-primary)] rounded-xl p-5 shadow-sm space-y-4">
                    <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider border-b border-[var(--border-default)] pb-2">Repository Stats</h3>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 bg-[var(--surface-secondary)]/50 border border-[var(--border-default)]/60 rounded-lg text-center">
                          <span className="text-lg font-bold text-[var(--text-primary)]">{(activeProject.githubDetails || activeProject.github_details)?.stars || 0}</span>
                          <span className="text-[9px] text-[var(--text-muted)] block mt-0.5">Stars</span>
                        </div>
                        <div className="p-3 bg-[var(--surface-secondary)]/50 border border-[var(--border-default)]/60 rounded-lg text-center">
                          <span className="text-lg font-bold text-[var(--text-primary)]">{(activeProject.githubDetails || activeProject.github_details)?.forks || 0}</span>
                          <span className="text-[9px] text-[var(--text-muted)] block mt-0.5">Forks</span>
                        </div>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[var(--text-muted)]">Open Issues</span>
                          <span className="font-semibold text-[var(--text-primary)]">{(activeProject.githubDetails || activeProject.github_details)?.openIssues || 0} issues</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )
      )}

      {/* Invite Member Popup Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 z-50 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-xl max-w-md w-full p-6 space-y-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2.5">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Invite Developer</h3>
              <button 
                onClick={() => setShowInviteModal(false)}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePopupInviteSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-[var(--text-secondary)] block mb-1">DEVELOPER USERNAME</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. snehap"
                  value={inviteUsernameInput}
                  onChange={e => setInviteUsernameInput(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-1.5 border border-[var(--border-default)] text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold rounded-md shadow-sm"
                >
                  Send Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}