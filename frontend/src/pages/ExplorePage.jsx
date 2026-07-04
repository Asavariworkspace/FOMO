import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

export default function ExplorePage({ onTagClick }) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [explorePeople, setExplorePeople] = useState([]);
  const [loading, setLoading] = useState(true);

  const exploreTopics = ["React", "System Design", "PostgreSQL", "Open Source", "DSA", "Node.js", "TypeScript", "Docker"];
  const exploreProjects = ["Web Dev", "App Dev", "Game Dev", "AI/ML", "Cybersecurity", "Blockchain", "CLI Tools", "IoT"];

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch(`${API}/profile/explore`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => {
        setExplorePeople(data.people || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [token]);

  const handleFollow = async (targetUserId) => {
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

  const handleTopicClick = (topic, isProject = false) => {
    if (onTagClick) {
      onTagClick(topic);
    } else {
      const tabStr = isProject ? "&tab=Projects" : "";
      navigate(`/home?tag=${encodeURIComponent(topic)}${tabStr}`);
    }
  };

  if (loading) {
    return <p className="text-sm text-[var(--text-muted)] p-8 text-center">Loading suggestions...</p>;
  }

  return (
    <div className="flex flex-col gap-8 text-left">
      {/* Explore Topics */}
      <div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">Explore Topics</h2>
        <div className="flex gap-3 overflow-x-auto pb-3">
          {exploreTopics.map(topic => (
            <button
              key={topic}
              onClick={() => handleTopicClick(topic, false)}
              className="flex-shrink-0 px-5 py-3 rounded-md border border-[var(--border-default)] bg-[var(--surface-primary)] hover:border-brand-500 transition-colors min-w-[120px] text-center"
            >
              <span className="text-sm font-medium text-[var(--text-secondary)]">#{topic}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Explore Projects */}
      <div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">Explore Projects</h2>
        <div className="flex gap-3 overflow-x-auto pb-3">
          {exploreProjects.map(tag => (
            <button
              key={tag}
              onClick={() => handleTopicClick(tag, true)}
              className="flex-shrink-0 px-5 py-3 rounded-md border border-[var(--border-default)] bg-[var(--surface-primary)] hover:border-brand-500 transition-colors min-w-[120px] text-center"
            >
              <span className="text-sm font-medium text-[var(--text-secondary)]">#{tag}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Explore People */}
      <div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">Explore People</h2>
        <div className="flex gap-4 overflow-x-auto pb-4">
          {explorePeople.length === 0 && <p className="text-xs text-[var(--text-muted)]">No people to explore yet.</p>}
          {explorePeople.map(person => (
            <div key={person.username} className="flex-shrink-0 w-64 p-4 rounded-md border border-[var(--border-default)] bg-[var(--surface-primary)] hover:border-[var(--border-strong)] transition-colors flex flex-col items-center text-center gap-3">
              <Avatar name={person.name} src={person.avatar_url} size="lg" />
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">{person.name}</p>
                <p className="text-xs text-[var(--text-muted)]">@{person.username}</p>
              </div>
              <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{person.bio || "No bio yet."}</p>
              <div className="w-full flex flex-col gap-2">
                <button
                  onClick={() => handleFollow(person.user_id)}
                  className={`w-full text-xs py-1.5 rounded font-medium border transition-colors ${person.isFollowing ? "bg-brand-500/10 border-brand-500 text-brand-400" : "border-[var(--border-default)] text-[var(--text-primary)] hover:border-brand-500 hover:text-brand-400"}`}
                >
                  {person.isFollowing ? "Following" : "Follow"}
                </button>
                <a href={`/profile/${person.username}`} className="w-full text-xs py-1.5 border border-[var(--border-default)] rounded text-[var(--text-primary)] hover:border-brand-500 hover:text-brand-400 font-medium transition-colors">
                  View Profile
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}