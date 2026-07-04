import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import PostCard from "../components/PostCard";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

export default function SavedPage({ onTagClick }) {
  const { token } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/posts/saved`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { 
        setPosts(Array.isArray(data) ? data : []); 
        setLoading(false); 
      })
      .catch(() => setLoading(false));
  }, [token]);

  const handleDeletePost = (id) => {
    setPosts(prev => prev.filter(p => p.id !== id));
  };

  if (loading) return <p className="text-sm text-[var(--text-muted)] p-8 text-center">Loading...</p>;

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">Saved Posts</h2>
      {posts.length === 0
        ? <p className="text-sm text-[var(--text-muted)] text-center py-10">No saved posts yet.</p>
        : posts.map(post => (
            <PostCard 
              key={post.id} 
              post={post} 
              onTagClick={onTagClick} 
              onDeletePost={handleDeletePost} 
            />
          ))
      }
    </div>
  );
}