import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import Avatar from "../components/Avatar";
import PostCard from "../components/PostCard";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";
const TABS = ["Profile", "Posts", "Projects", "Collaborations"];

const getAge = (dobString) => {
  if (!dobString) return "";
  const today = new Date();
  const birthDate = new Date(dobString);
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
};

export default function ProfilePage() {
  const { user: authUser, token } = useAuth();
  const { socket } = useSocket() || {};
  const { username } = useParams();
  const navigate = useNavigate();
  const [collabRequested, setCollabRequested] = useState(false);
  const [showCollabModal, setShowCollabModal] = useState(false);
  const [myProjects, setMyProjects] = useState([]);
  const [followModalType, setFollowModalType] = useState(null);
  const [followModalData, setFollowModalData] = useState([]);
  const [loadingFollowData, setLoadingFollowData] = useState(false);

  const openFollowModal = async (type) => {
    setFollowModalType(type);
    setLoadingFollowData(true);
    try {
      const res = await fetch(`${API}/profile/me/${type}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFollowModalData(data);
      }
    } catch {} finally {
      setLoadingFollowData(false);
    }
  };

  useEffect(() => {
    if (showCollabModal && token) {
      fetch(`${API}/collaborations`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(r => {
          if (r.ok) return r.json();
          throw new Error();
        })
        .then(data => {
          setMyProjects(data.active || []);
        })
        .catch(() => {
          const saved = localStorage.getItem("collab_projects");
          if (saved) {
            setMyProjects(JSON.parse(saved).filter(p => !p.status || p.status === 'active'));
          } else {
            setMyProjects([]);
          }
        });
    }
  }, [showCollabModal, token]);

  const handleRequestCollabClick = () => {
    if (collabRequested) {
      setCollabRequested(false);
      return;
    }
    setShowCollabModal(true);
  };

  const handleSelectCollabProject = (project) => {
    setCollabRequested(true);
    setShowCollabModal(false);

    fetch(`${API}/collaborations/${project.id}/invite`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ username: profile.username })
    })
      .then(res => {
        if (!res.ok) throw new Error();
        if (socket && profile.user_id) {
          socket.emit('send_collaboration_request', {
            targetUserId: profile.user_id,
            project: { id: project.id, title: project.title },
            sender: { username: authUser.username, name: authUser.name }
          });
        }
      })
      .catch(() => {
        try {
          const saved = localStorage.getItem("collab_projects");
          if (saved) {
            const list = JSON.parse(saved);
            const updated = list.map(p => {
              if (p.id === project.id) {
                const alreadyIn = p.members?.some(m => m.username === profile.username);
                if (alreadyIn) return p;
                return {
                  ...p,
                  members: [...(p.members || []), {
                    name: profile.name,
                    username: profile.username,
                    avatar_url: profile.avatar_url || "",
                    role: "Collaborator",
                    status: "pending"
                  }],
                  timeline: [
                    ...(p.timeline || []),
                    {
                      id: Date.now(),
                      type: "join",
                      text: `Sent collaboration invite to ${profile.name} (@${profile.username})`,
                      time: "Just now"
                    }
                  ]
                };
              }
              return p;
            });
            localStorage.setItem("collab_projects", JSON.stringify(updated));
          }
        } catch (e) {
          console.error(e);
        }
      });
  };

  const [activeTab, setActiveTab] = useState("Profile");
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);

  const isOwn = !username || username === authUser?.username;
  const resolvedUsername = username || authUser?.username;

  useEffect(() => {
    setLoading(true);
    setError("");
    setProfile(null);
    setActiveTab("Profile");

    const url = isOwn ? `${API}/profile/me` : `${API}/profile/view/${resolvedUsername}`;
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => {
        if (!r.ok) throw new Error("Profile not found");
        return r.json();
      })
      .then(d => {
        setProfile(d.profile ? d.profile : d);
        setLoading(false);
      })
      .catch(e => { setError(e.message); setLoading(false); });
  }, [resolvedUsername, token, isOwn]);

  useEffect(() => {
    if ((activeTab !== "Posts" && activeTab !== "Projects") || !resolvedUsername) return;
    setPostsLoading(true);
    fetch(`${API}/posts/user/${resolvedUsername}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => { 
        setPosts(Array.isArray(d) ? d : []); 
        setPostsLoading(false); 
      })
      .catch(() => setPostsLoading(false));
  }, [activeTab, resolvedUsername, token]);

  const handleFollow = async () => {
    if (!profile) return;
    try {
      const res = await fetch(`${API}/profile/${profile.user_id}/follow`, { 
        method: "POST", 
        headers: { Authorization: `Bearer ${token}` } 
      });
      if (res.ok) {
        const d = await res.json();
        setProfile(prev => ({ ...prev, isFollowing: d.isFollowing, followersCount: d.followersCount }));
      }
    } catch {}
  };

  const handleDeletePost = (id) => {
    setPosts(prev => prev.filter(x => x.id !== id));
  };

  const renderTabContent = () => {
    if (loading) return <p className="text-sm text-[var(--text-muted)] p-8 text-center">Loading profile…</p>;
    if (error) return <p className="text-sm text-red-400 p-8 text-center">{error}</p>;
    if (!profile) return null;

    if (activeTab === "Posts" || activeTab === "Projects") {
      const displayPosts = posts.filter(p => activeTab === "Projects" ? p.type === "project" : p.type === "post");
      if (postsLoading) return <p className="text-sm text-[var(--text-muted)] p-8 text-center">Loading {activeTab.toLowerCase()}…</p>;
      if (displayPosts.length === 0) return <p className="text-sm text-[var(--text-muted)] p-8 text-center">No {activeTab.toLowerCase()} yet.</p>;
      return (
        <div className="flex flex-col gap-4 mt-4">
          {displayPosts.map(p => (
            <PostCard 
              key={p.id} 
              post={p} 
              onDeletePost={handleDeletePost} 
            />
          ))}
        </div>
      );
    }

    if (activeTab !== "Profile") {
      return (
        <div className="flex flex-col items-center justify-center h-48 gap-2 text-center mt-4">
          <p className="text-[var(--text-primary)] font-semibold text-lg">{activeTab}</p>
          <p className="text-sm text-[var(--text-muted)]">nothing to see here yet</p>
        </div>
      );
    }

    return (
      <div className="mt-6 flex flex-col sm:flex-row gap-6 items-start">
        <Avatar name={profile.name} src={profile.avatar_url} size="lg" />
        <div className="flex-1">
          <h1 className="text-xl font-bold text-[var(--text-primary)]">{profile.name}</h1>
          <p className="text-sm text-[var(--text-muted)] mb-3">@{profile.username}</p>
          {profile.bio && <p className="text-sm text-[var(--text-secondary)] mb-4 whitespace-pre-wrap leading-relaxed">{profile.bio}</p>}

          {}
          <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-sm mb-4">
            <button 
              onClick={() => isOwn && openFollowModal("followers")} 
              className={`hover:underline flex gap-1 ${isOwn ? "cursor-pointer text-[var(--text-primary)]" : "cursor-default text-[var(--text-primary)]"}`}
            >
              <span className="font-bold">{profile.followersCount ?? 0}</span> 
              <span className="text-[var(--text-muted)]">Followers</span>
            </button>
            <button 
              onClick={() => isOwn && openFollowModal("following")} 
              className={`hover:underline flex gap-1 ${isOwn ? "cursor-pointer text-[var(--text-primary)]" : "cursor-default text-[var(--text-primary)]"}`}
            >
              <span className="font-bold">{profile.followingCount ?? 0}</span> 
              <span className="text-[var(--text-muted)]">Following</span>
            </button>
          </div>

          {}
          <div className="mb-4">
            <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1">GitHub</p>
            {profile.github_connected && profile.github_username ? (
              <a href={`https://github.com/${profile.github_username}`} target="_blank" rel="noopener noreferrer" className="text-sm text-brand-400 hover:underline flex items-center gap-1.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.63-5.37-12-12-12z"/></svg>
                {profile.github_username}
              </a>
            ) : (
              isOwn ? (
                <button onClick={() => { window.location.href = `${API}/auth/github/connect?token=${token}`; }}
                  className="flex items-center gap-2 text-sm px-3 py-1.5 border border-[var(--border-default)] rounded-lg text-[var(--text-secondary)] hover:border-brand-500 hover:text-brand-400 transition-colors">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.63-5.37-12-12-12z"/></svg>
                  Connect GitHub
                </button>
              ) : <p className="text-sm text-[var(--text-muted)]">Not connected</p>
            )}
          </div>

          {}
          {profile.skills?.length > 0 && (
            <div className="mb-4">
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {profile.skills.map(s => <span key={s} className="text-xs px-2 py-0.5 rounded border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">{s}</span>)}
              </div>
            </div>
          )}

          {}
          {profile.achievements && (
            <div className="mb-4">
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Achievements</p>
              <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">{profile.achievements}</p>
            </div>
          )}

          {}
          {profile.dob && (
            <p className="text-xs text-[var(--text-muted)]">Age: {getAge(profile.dob)} years</p>
          )}
        </div>

        {}
        {!isOwn && (
          <div className="flex flex-col gap-2 shrink-0 w-full sm:w-auto mt-2">
            <button onClick={handleFollow}
              className={`px-5 py-2 text-sm font-semibold rounded-lg border transition-colors ${profile.isFollowing ? "border-brand-500 text-brand-400 bg-brand-500/10 hover:bg-brand-500/20" : "bg-brand-500 border-brand-500 text-white hover:bg-brand-600"}`}>
              {profile.isFollowing ? "Following" : "Follow"}
            </button>
            <button 
              onClick={() => navigate(`/messages?userId=${profile.user_id}`)}
              className="px-5 py-2 text-sm font-semibold rounded-lg border border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] transition-colors"
            >
              Message
            </button>
            <button 
              onClick={handleRequestCollabClick}
              className={`px-5 py-2 text-sm font-semibold rounded-lg border transition-colors ${collabRequested ? "bg-success/10 border-success text-success" : "border-brand-500 text-brand-400 hover:bg-brand-500/10"}`}
            >
              {collabRequested ? "Collaboration Requested" : "Request Collaboration"}
            </button>
          </div>
        )}

        {}
        {isOwn && (
          <div className="shrink-0">
            <Link to="/edit-profile" className="px-4 py-2 text-sm font-semibold rounded-lg border border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] transition-colors inline-block">Edit Profile</Link>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {}
      <div className="flex gap-1 border-b border-[var(--border-default)] mb-2">
        {TABS.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${activeTab === tab ? "border-brand-500 text-brand-400" : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]"}`}>
            {tab}
          </button>
        ))}
      </div>

      {renderTabContent()}

      {showCollabModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 z-50 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-xl max-w-md w-full p-6 space-y-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2.5">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Select Project to Collaborate</h3>
              <button 
                onClick={() => setShowCollabModal(false)}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Invite <span className="font-bold text-[var(--text-primary)]">{profile.name} (@{profile.username})</span> to collaborate on one of your active projects:
            </p>

            {myProjects.length === 0 ? (
              <div className="p-4 bg-[var(--surface-secondary)]/50 border border-dashed border-[var(--border-default)] rounded-lg text-center space-y-2">
                <p className="text-xs text-danger font-semibold">You have no active projects created.</p>
                <p className="text-[10px] text-[var(--text-muted)]">Please create a project first in the Collaborations panel to request collaboration.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {myProjects.map(proj => (
                  <button
                    key={proj.id}
                    onClick={() => handleSelectCollabProject(proj)}
                    className="w-full text-left p-3 border border-[var(--border-default)] hover:border-brand-500 hover:bg-brand-500/5 rounded-lg text-xs font-semibold text-[var(--text-primary)] transition-all block"
                  >
                    {proj.title}
                  </button>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowCollabModal(false)}
                className="px-4 py-1.5 border border-[var(--border-default)] text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] rounded-md"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {followModalType && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 z-50 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-xl max-w-sm w-full p-6 space-y-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2.5">
              <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
                {followModalType === "followers" ? "Followers" : "Following"}
              </h3>
              <button 
                onClick={() => setFollowModalType(null)}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                ✕
              </button>
            </div>

            {loadingFollowData ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">Loading...</p>
            ) : followModalData.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">No users found.</p>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {followModalData.map(u => (
                  <div key={u.id} className="flex items-center justify-between">
                    <Link 
                      to={`/profile/${u.username}`} 
                      onClick={() => setFollowModalType(null)}
                      className="flex items-center gap-2.5 hover:opacity-90"
                    >
                      <Avatar name={u.name} src={u.avatar_url} size="sm" />
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">{u.name}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">@{u.username}</p>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}