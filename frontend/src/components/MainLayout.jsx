import { useState, useEffect } from "react";
import { Outlet, Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import Avatar from "./Avatar";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

const NAV_LINKS = [
  { 
    label: "Home", 
    path: "/home", 
    icon: (<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>) 
  },
  { 
    label: "Explore", 
    path: "/explore", 
    icon: (<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>) 
  },
  { 
    label: "Messages", 
    path: "/messages", 
    icon: (<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>) 
  },
  { 
    label: "Collaborations", 
    path: "/collaborations", 
    icon: (<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>) 
  },
  { 
    label: "Saved", 
    path: "/saved", 
    icon: (<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>) 
  },
  { 
    label: "Settings", 
    path: "/settings", 
    icon: (<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>) 
  },
];

export default function MainLayout() {
  const { user, token, logout } = useAuth();
  const location = useLocation();
  const isFullWidthPage = location.pathname.startsWith("/messages") || location.pathname.startsWith("/collaborations");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [explorePeople, setExplorePeople] = useState([]);
  const [exploreTopics, setExploreTopics] = useState([]);

  const { socket, realtimeNotifications, clearNotification } = useSocket() || {};
  
  const [combinedNotifications, setCombinedNotifications] = useState([]);

  const [theme, setTheme] = useState(localStorage.getItem("theme") || "dark");

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/collaborations`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => {
        const pending = data.pending || [];
        const pendingNotifs = pending.map(p => ({
          id: `pending-${p.id}`,
          text: `${p.owner_name} invited you to collaborate on ${p.title}`,
          time: new Date(p.created_at).toLocaleDateString(),
          unread: true
        }));
        
        let newNotifs = [];
        if (realtimeNotifications && realtimeNotifications.length > 0) {
          newNotifs = realtimeNotifications.map(rn => ({
            id: rn.id,
            text: rn.message,
            time: "Just now",
            unread: true
          }));
        }
        
        setCombinedNotifications([...newNotifs, ...pendingNotifs]);
      })
      .catch(() => {});
  }, [token, realtimeNotifications]);

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/profile/explore`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { 
        setExplorePeople(data.people || []); 
        setExploreTopics(data.topics || []); 
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!searchQuery.trim() || !token) { 
      setSearchResults([]); 
      return; 
    }
    const delay = setTimeout(() => {
      fetch(`${API}/profile/search?q=${encodeURIComponent(searchQuery)}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(r => r.json())
        .then(data => setSearchResults(Array.isArray(data) ? data : []))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(delay);
  }, [searchQuery, token]);

  const handleFollowSidebar = async (targetUserId) => {
    try {
      const res = await fetch(`${API}/profile/${targetUserId}/follow`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setExplorePeople(prev => 
          prev.map(p => p.user_id === targetUserId ? { ...p, isFollowing: data.isFollowing } : p)
        );
      }
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[var(--surface-primary)] text-[var(--text-primary)]">
      
      {}
      {realtimeNotifications?.length > 0 && (
        <div className="fixed top-[70px] right-4 z-50 flex flex-col gap-2">
          {realtimeNotifications.map(n => (
            <div key={n.id} className="p-4 bg-brand-500 text-white rounded-lg shadow-lg text-xs font-semibold max-w-sm flex items-center justify-between animate-fadeIn">
              <span>{n.message}</span>
              <button onClick={() => clearNotification(n.id)} className="ml-4 opacity-80 hover:opacity-100">✕</button>
            </div>
          ))}
        </div>
      )}

      {}
      <nav className="fixed top-0 left-0 right-0 h-[60px] bg-[var(--surface-primary)] border-b border-[var(--border-default)] z-40 flex items-center px-4 gap-4">
        <button onClick={() => setDrawerOpen(p => !p)} className="w-8 h-8 flex flex-col justify-center gap-1.5" aria-label="Toggle Navigation Menu">
          <span className={`block h-px bg-[var(--text-secondary)] transition-all duration-200 ${drawerOpen ? "rotate-45 translate-y-[7px]" : ""}`} />
          <span className={`block h-px bg-[var(--text-secondary)] transition-all duration-200 ${drawerOpen ? "opacity-0" : ""}`} />
          <span className={`block h-px bg-[var(--text-secondary)] transition-all duration-200 ${drawerOpen ? "-rotate-45 -translate-y-[7px]" : ""}`} />
        </button>

        <Link to="/home" className="font-semibold tracking-tight mr-2 cursor-pointer text-[var(--text-primary)] hover:opacity-90">FOMO</Link>

        <div className="flex-1 max-w-md relative">
          <input
            type="text"
            placeholder="Search users..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full px-3 py-1.5 text-sm bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-brand-500 transition-colors"
          />
          {searchResults.length > 0 && (
            <div className="absolute top-10 left-0 right-0 bg-[var(--surface-elevated)] border border-[var(--border-default)] rounded-md shadow-lg z-50 max-h-60 overflow-y-auto">
              {searchResults.map(u => (
                <Link
                  key={u.username}
                  to={`/profile/${u.username}`}
                  onClick={() => { setSearchQuery(""); setSearchResults([]); }}
                  className="flex items-center gap-2.5 px-3 py-2 hover:bg-[var(--surface-tertiary)]">
                  <Avatar name={u.name} src={u.avatar_url} size="sm" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">{u.name}</p>
                    <p className="text-[10px] text-[var(--text-muted)]">@{u.username}</p>
                  </div>
                </Link>
              ))} 
            </div>
          )}
        </div>

        <div className="ml-auto flex items-center gap-3">
          <button 
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-tertiary)] transition-colors"
            title="Toggle Theme"
          >
            {theme === "dark" ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            )}
          </button>
          <div className="relative">
            <button onClick={() => setProfileOpen(p => !p)} className="flex items-center">
              <Avatar name={user?.name} src={user?.avatar_url} />
            </button>
            {profileOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                <div className="absolute right-0 top-11 w-44 bg-[var(--surface-elevated)] border border-[var(--border-default)] rounded-md shadow-lg overflow-hidden z-50">
                  <Link to={`/profile/${user?.username}`} onClick={() => setProfileOpen(false)} className="block px-4 py-2.5 text-sm text-[var(--text-primary)] hover:bg-[var(--surface-tertiary)]">Profile</Link>
                  <Link to="/edit-profile" onClick={() => setProfileOpen(false)} className="block px-4 py-2.5 text-sm text-[var(--text-primary)] hover:bg-[var(--surface-tertiary)]">Settings</Link>
                  <div className="border-t border-[var(--border-default)]" />
                  <button onClick={logout} className="w-full text-left px-4 py-2.5 text-sm text-danger hover:bg-[var(--surface-tertiary)]">Sign out</button>
                </div>
              </>
            )}
          </div>
        </div>
      </nav>

      {}
      <aside className={`fixed top-[60px] left-0 h-[calc(100vh-60px)] w-[260px] bg-[var(--surface-primary)] border-r border-[var(--border-default)] z-30 transition-transform duration-200 ${drawerOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <nav className="flex flex-col py-2">
          {NAV_LINKS.map(link => (
            <NavLink
              key={link.label}
              to={link.path}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) => 
                `flex items-center gap-3 px-5 py-2.5 text-sm transition-colors text-left ${
                  isActive
                    ? "text-brand-400 bg-brand-500/5 font-semibold"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]"
                }`
              }
            >
              <span className="w-5 flex justify-center">{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {drawerOpen && <div className="fixed inset-0 z-20 top-[60px] bg-black/10" onClick={() => setDrawerOpen(false)} />}

      {}
      <div className="pt-[60px] flex">
        <main className={`flex-1 px-4 py-6 ${isFullWidthPage ? "w-full" : "max-w-3xl mx-auto"}`}>
          <Outlet />
        </main>

        {!isFullWidthPage && (
          <aside className="w-[300px] shrink-0 border-l border-[var(--border-default)] sticky top-[60px] h-[calc(100vh-60px)] overflow-y-auto px-4 py-5 hidden lg:block bg-[var(--surface-primary)]">
            <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">Notifications</p>
            <div className="flex flex-col gap-1 mb-6">
              {combinedNotifications.length > 0 ? (
                combinedNotifications.map(n => (
                  <div key={n.id} className={`px-3 py-2.5 rounded-md text-xs flex items-start gap-2 ${n.unread ? "bg-brand-500/5 text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}>
                    {n.unread && <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1 shrink-0" />}
                    <div className={n.unread ? "" : "pl-3.5"}>
                      <p>{n.text}</p>
                      <p className="text-[var(--text-muted)] mt-0.5">{n.time}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[var(--text-muted)] px-3">No new notifications.</p>
              )}
            </div>

            <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">Trending Tags</p>
            <div className="flex flex-wrap gap-2 mb-6">
              {exploreTopics.slice(0, 8).map(tag => (
                <Link 
                  key={tag} 
                  to={`/home?tag=${encodeURIComponent(tag)}`}
                  className="text-xs px-2.5 py-1 rounded bg-[var(--surface-tertiary)] text-[var(--text-secondary)] hover:text-brand-400 hover:bg-brand-500/10 transition-colors"
                >
                  #{tag}
                </Link>
              ))}
              {exploreTopics.length === 0 && <p className="text-xs text-[var(--text-muted)]">No tags yet.</p>}
            </div>

            <div className="pt-5 border-t border-[var(--border-default)]">
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">Who to follow</p>
              <div className="flex flex-col gap-3">
                {explorePeople.slice(0, 5).map(u => (
                  <div key={u.username} className="flex items-center gap-2.5">
                    <Avatar name={u.name} src={u.avatar_url} size="sm" />
                    <div className="flex-1 min-w-0">
                      <Link to={`/profile/${u.username}`} className="text-xs font-medium text-[var(--text-primary)] truncate hover:text-brand-400 block">{u.name}</Link>
                      <p className="text-[10px] text-[var(--text-muted)]">@{u.username}</p>
                    </div>
                    <button
                      onClick={() => handleFollowSidebar(u.user_id)}
                      className={`text-xs px-2.5 py-1 border rounded transition-colors shrink-0 ${u.isFollowing ? "bg-brand-500/10 border-brand-500 text-brand-400" : "border-[var(--border-default)] text-[var(--text-secondary)] hover:border-brand-500 hover:text-brand-400"}`}
                    >
                      {u.isFollowing ? "Following" : "Follow"}
                    </button>
                  </div>
                ))}
                {explorePeople.length === 0 && <p className="text-xs text-[var(--text-muted)]">No suggestions yet.</p>}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
