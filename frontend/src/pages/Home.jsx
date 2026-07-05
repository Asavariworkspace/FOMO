import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useSearchParams } from "react-router-dom";
import PostCard from "../components/PostCard";
import Composer from "../components/Composer";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";
const TABS = ["For You", "Trending", "Projects"];

export default function Home() {
  const { user, token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTagFilter = searchParams.get("tag");
  const tabParam = searchParams.get("tab");

  const [activeTab, setActiveTab] = useState(tabParam === "Projects" ? "Projects" : "For You");

  useEffect(() => {
    if (tabParam === "Projects") {
      setActiveTab("Projects");
    } else if (tabParam === "For You") {
      setActiveTab("For You");
    }
  }, [tabParam]);

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const endpoint = activeTagFilter
      ? `${API}/posts/tag/${activeTagFilter}`
      : activeTab === "Trending"
      ? `${API}/posts/trending`
      : `${API}/posts/feed`;
    fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { 
        setPosts(Array.isArray(data) ? data : []); 
        setLoading(false); 
      })
      .catch(() => setLoading(false));
  }, [token, activeTagFilter, activeTab]);

  const handleTagClick = (tag) => {
    setSearchParams({ tag });
  };

  const handleClearTagFilter = () => {
    setSearchParams({});
  };

  const handleDeletePost = (id) => setPosts(prev => prev.filter(p => p.id !== id));

  if (loading) {
    return <p className="text-sm text-[var(--text-muted)] p-8 text-center">Loading feed...</p>;
  }

  return (
    <>
      {activeTagFilter && (
        <div className="mb-4 flex items-center justify-between p-3 rounded-md bg-brand-500/5 border border-brand-500/10">
          <span className="text-xs font-semibold text-brand-400">Filtering: #{activeTagFilter}</span>
          <button onClick={handleClearTagFilter} className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">Clear</button>
        </div>
      )}
      
      <div className="flex gap-1 mb-5 border-b border-[var(--border-default)]">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? "border-brand-500 text-brand-400"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      
      {activeTab === "For You" || activeTab === "Projects" || activeTab === "Trending" ? (
        <>
          {activeTab !== "Trending" && (
            <Composer 
              user={user} 
              defaultType={activeTab === "Projects" ? "project" : "post"}
              onPostCreated={(newPost) => setPosts([newPost, ...posts])} 
            />
          )}
          <div className="flex flex-col gap-4">
            {posts
              .filter(post => activeTab === "Projects" ? post.type === "project" : post.type === "post")
              .map(post => (
                <PostCard key={post.id} post={post} onTagClick={handleTagClick} onDeletePost={handleDeletePost} />
              ))
            }
            {posts.filter(post => activeTab === "Projects" ? post.type === "project" : post.type === "post").length === 0 && (
              <p className="text-sm text-[var(--text-muted)] text-center py-10">
                No {activeTab === "Projects" ? "projects" : "posts"} in the feed yet.
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center h-72 gap-2 text-center">
          <p className="text-[var(--text-muted)] text-sm">nothing to see here yet</p>
        </div>
      )}
    </>
  );
}