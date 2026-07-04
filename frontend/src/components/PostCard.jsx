import { useState, useRef, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Avatar from "./Avatar";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

const TYPE_LABELS = {
  post: { label: "Post", color: "bg-brand-500/10 text-brand-400" },
  project: { label: "Project", color: "bg-success/10 text-success" }
};



function CommentNode({ comment, onReplySubmitted, onDeleteComment }) {
  const { token, user } = useAuth();
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [commentLiked, setCommentLiked] = useState(comment.is_liked || false);
  const [commentLikes, setCommentLikes] = useState(Number(comment.likes_count) || 0);

  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportStatus, setReportStatus] = useState("");

  const handleLikeComment = async () => {
    try {
      const res = await fetch(`${API}/comments/${comment.id}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCommentLiked(data.is_liked);
        setCommentLikes(data.likesCount);
      }
    } catch {}
  };

  const handleReportSubmit = async () => {
    if (!reportReason.trim()) return;
    try {
      const res = await fetch(`${API}/comments/${comment.id}/report`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ reason: reportReason })
      });
      if (res.ok) {
        setReportStatus("Reported");
        setReportReason("");
        setTimeout(() => {
          setShowReportForm(false);
          setReportStatus("");
        }, 1500);
      }
    } catch {
      setReportStatus("Failed");
    }
  };

  const handleReplySubmit = () => {
    if (!replyText.trim()) return;
    onReplySubmitted(comment.id, replyText);
    setReplyText("");
    setShowReplyForm(false);
  };

  const isOwn = user?.username === comment.user?.username;

  return (
    <div className="pl-4 border-l border-[var(--border-default)] mt-3">
      <div className="flex items-start gap-2.5">
        <Link to={`/profile/${comment.user?.username}`}>
          <Avatar name={comment.user?.name} src={comment.user?.avatar_url} size="sm" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Link to={`/profile/${comment.user?.username}`} className="text-xs font-semibold text-[var(--text-primary)] hover:underline cursor-pointer">
              {comment.user?.name}
            </Link>
            <Link to={`/profile/${comment.user?.username}`} className="text-[10px] text-[var(--text-muted)] hover:underline cursor-pointer">
              @{comment.user?.username}
            </Link>
            <span className="text-[10px] text-[var(--text-muted)]"> · {new Date(comment.created_at).toLocaleDateString()}</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-1">{comment.content}</p>
          <div className="flex items-center gap-3.5 mt-1.5">
            <button 
              onClick={handleLikeComment}
              className={`flex items-center gap-1 text-[10px] transition-colors ${commentLiked ? "font-bold text-[#ff4500]" : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"}`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill={commentLiked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
              <span>{commentLikes}</span>
            </button>
            <button 
              onClick={() => setShowReplyForm(!showReplyForm)}
              className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            >
              Reply
            </button>
            {isOwn ? (
              <button 
                onClick={() => onDeleteComment(comment.id)}
                className="text-[10px] text-[var(--text-muted)] hover:text-danger transition-colors"
                title="Delete comment"
              >
                Delete
              </button>
            ) : (
              <button 
                onClick={() => setShowReportForm(!showReportForm)}
                className="text-[10px] text-[var(--text-muted)] hover:text-danger transition-colors"
                title="Report comment"
              >
                {reportStatus || "Report"}
              </button>
            )}
          </div>
          
          {showReportForm && (
            <div className="flex gap-2 mt-2 max-w-md">
              <input 
                type="text"
                value={reportReason}
                onChange={e => setReportReason(e.target.value)}
                placeholder="Reason for report..."
                className="flex-1 text-[10px] bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded p-1 text-[var(--text-primary)] focus:outline-none focus:border-red-500"
              />
              <button 
                onClick={handleReportSubmit}
                className="px-2.5 py-1 bg-danger text-white rounded text-[10px] font-semibold hover:bg-red-600 transition-colors"
              >
                Submit
              </button>
            </div>
          )}

          {showReplyForm && (
            <div className="flex gap-2 mt-2 max-w-md">
              <input 
                type="text"
                value={replyText}
                onChange={e => setReplyText(e.target.value)}
                placeholder="Write a reply..."
                className="flex-1 text-xs bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded p-1.5 text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
              />
              <button 
                onClick={handleReplySubmit}
                className="px-3 py-1 bg-brand-500 text-white rounded text-xs font-medium hover:bg-brand-600 transition-colors"
              >
                Post
              </button>
            </div>
          )}

          {comment.replies && comment.replies.map(reply => (
            <CommentNode 
              key={reply.id} 
              comment={reply} 
              onReplySubmitted={onReplySubmitted} 
              onDeleteComment={onDeleteComment}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function PostCard({ post, onTagClick, onDeletePost }) {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const postCardRef = useRef(null);

  const handleTagClick = (tag) => {
    if (onTagClick) {
      onTagClick(tag);
    } else {
      navigate(`/home?tag=${encodeURIComponent(tag)}`);
    }
  };
  
  // Likes and Saves
  const [liked, setLiked] = useState(post.is_liked);
  const [likes, setLikes] = useState(Number(post.likes) || 0);
  const [saved, setSaved] = useState(post.is_saved);

  // Comments
  const [commentsExpanded, setCommentsExpanded] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsCount, setCommentsCount] = useState(Number(post.comments) || 0);

  useEffect(() => {
    function handleClickOutside(event) {
      if (postCardRef.current && !postCardRef.current.contains(event.target)) {
        setCommentsExpanded(false);
        setShareOpen(false);
        setReportOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);
  const [newCommentText, setNewCommentText] = useState("");

  // Modals & Panels
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportStatus, setReportStatus] = useState("");
  const [reportType, setReportType] = useState("post");

  const viewSent = useRef(false);
  const type = TYPE_LABELS[post.type] || TYPE_LABELS.post;

  useEffect(() => {
    if (viewSent.current) return;
    viewSent.current = true;
    fetch(`${API}/posts/${post.id}/view`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => {});
  }, [post.id, token]);

  const handleSave = async () => {
    try {
      const res = await fetch(`${API}/posts/${post.id}/save`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSaved(data.is_saved);
      }
    } catch {}
  };

  const handleLike = async () => {
    try {
      const res = await fetch(`${API}/posts/${post.id}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLiked(data.is_liked);
        setLikes(data.likesCount);
      }
    } catch {}
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this post?")) return;
    try {
      const res = await fetch(`${API}/posts/${post.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        if (onDeletePost) onDeletePost(post.id);
      }
    } catch {}
  };

  const fetchComments = async () => {
    setCommentsLoading(true);
    try {
      const res = await fetch(`${API}/comments/post/${post.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setComments(data);
      }
    } catch {
    } finally {
      setCommentsLoading(false);
    }
  };

  const toggleComments = () => {
    if (!commentsExpanded) {
      fetchComments();
    }
    setCommentsExpanded(!commentsExpanded);
  };

  const handleCommentSubmit = async (parentId = null, contentOverride = null) => {
    const content = contentOverride || newCommentText;
    if (!content.trim()) return;

    try {
      const res = await fetch(`${API}/comments/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          post_id: post.id,
          parent_comment_id: parentId,
          content
        })
      });
      if (res.ok) {
        if (!contentOverride) setNewCommentText("");
        fetchComments();
        setCommentsCount(prev => prev + 1);
      }
    } catch {}
  };

  const deleteComment = async (commentId) => {
    if (!window.confirm("Delete this comment?")) return;
    try {
      const res = await fetch(`${API}/comments/${commentId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        fetchComments();
        setCommentsCount(prev => Math.max(0, prev - 1));
      }
    } catch {}
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/profile/${post.user?.username}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportReason.trim()) return;

    const endpoint = reportType === "user" 
      ? `${API}/profile/${post.user?.username}/report` 
      : `${API}/posts/${post.id}/report`;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ reason: reportReason })
      });
      if (res.ok) {
        setReportStatus("Thank you. Reported.");
        setReportReason("");
        setTimeout(() => {
          setReportOpen(false);
          setReportStatus("");
        }, 2000);
      }
    } catch {}
  };

  return (
    <div ref={postCardRef} className="bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-md p-4 flex flex-col gap-3 hover:border-[var(--border-strong)] transition-colors relative">
      
      {/* Post Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2.5">
          <Link to={`/profile/${post.user?.username}`}>
            <Avatar name={post.user?.name} src={post.user?.avatar_url} />
          </Link>
          <div>
            <Link to={`/profile/${post.user?.username}`} className="text-sm font-medium text-[var(--text-primary)] hover:underline cursor-pointer block">
              {post.user?.name}
            </Link>
            <Link to={`/profile/${post.user?.username}`} className="text-xs text-[var(--text-muted)] hover:underline cursor-pointer">
              @{post.user?.username}
            </Link>
            <span className="text-xs text-[var(--text-muted)]"> · {new Date(post.time).toLocaleDateString()}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-xs px-2 py-0.5 rounded font-medium ${type.color}`}>{type.label}</span>
          
          {user?.username === post.user?.username ? (
            <button 
              onClick={handleDelete} 
              className="text-[var(--text-muted)] hover:text-danger transition-colors p-1"
              title="Delete Post"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
            </button>
          ) : (
            <button 
              onClick={() => setReportOpen(!reportOpen)} 
              className="text-[var(--text-muted)] hover:text-danger transition-colors p-1"
              title="Report Options"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">{post.content}</p>

      {/* Media Attachments Grid */}
      {Array.isArray(post.media_urls) && post.media_urls.length > 0 && (
        <div className={`grid gap-2 mt-1 ${post.media_urls.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
          {post.media_urls.map((url, i) => {
            const isVideo = url.match(/\.(mp4|mov|webm)$/i);
            return (
              <div key={i} className="relative rounded overflow-hidden border border-[var(--border-default)] aspect-video bg-[var(--surface-secondary)]">
                {isVideo ? (
                  <video src={url} controls className="w-full h-full object-cover" />
                ) : (
                  <img src={url} className="w-full h-full object-cover" alt="Attachment" />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Project details */}
      {post.type === "project" && post.external_link && (
        <div className="mt-1 p-2.5 rounded bg-[var(--surface-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-4">
          <span className="text-xs text-[var(--text-secondary)] truncate font-mono">{post.external_link}</span>
          <a 
            href={post.external_link} 
            target="_blank" 
            rel="noopener noreferrer" 
            className="text-xs bg-[var(--text-primary)] text-[var(--surface-primary)] px-3 py-1.5 rounded hover:opacity-90 font-medium transition-opacity shrink-0"
          >
            Launch Project
          </a>
        </div>
      )}

      {/* Tags */}
      {post.tags && post.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {post.tags.map(tag => (
            <button 
              key={tag} 
              onClick={() => handleTagClick(tag)}
              className="text-xs px-2 py-0.5 rounded bg-[var(--surface-tertiary)] text-[var(--text-muted)] hover:text-brand-400 hover:bg-brand-500/5 transition-colors"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Action Bar */}
      <div className="flex items-center gap-4 pt-1 border-t border-[var(--border-default)]">
        <button
          onClick={handleLike}
          className={`flex items-center gap-1.5 text-xs transition-colors ${liked ? "font-bold text-[#ff4500]" : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"}`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
          {likes}
        </button>
        <button 
          onClick={toggleComments}
          className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          {commentsCount}
        </button>
        <button 
          onClick={() => setShareOpen(!shareOpen)}
          className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          Share
        </button>
        {post.type === "project" && user?.username !== post.user?.username && (
          <button 
            onClick={() => navigate(`/collaborations?inviteUser=${post.user?.username}&name=${encodeURIComponent(post.user?.name)}`)}
            className="flex items-center gap-1.5 text-xs text-brand-400 hover:text-brand-350 transition-colors font-semibold"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            Collaborate
          </button>
        )}
        <button 
          onClick={handleSave}
          className={`flex items-center gap-1.5 text-xs transition-colors ml-auto ${saved ? "text-brand-400 font-semibold" : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"}`}
          title="Save post"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
          {saved ? "Saved" : "Save"}
        </button>
      </div>

      {shareOpen && (
        <div className="mt-2 p-3 rounded-md bg-[var(--surface-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-3 animate-fadeIn">
          <input 
            type="text" 
            readOnly 
            value={`${window.location.origin}/profile/${post.user?.username}`} 
            className="flex-1 bg-[var(--surface-primary)] text-xs p-1.5 rounded border border-[var(--border-default)] text-[var(--text-secondary)] font-mono outline-none"
          />
          <button 
            onClick={handleCopyLink} 
            className="px-3 py-1.5 bg-[var(--text-primary)] text-[var(--surface-primary)] rounded text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            {copied ? "Copied!" : "Copy Link"}
          </button>
          <button onClick={() => setShareOpen(false)} className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">Close</button>
        </div>
      )}

      {reportOpen && (
        <form onSubmit={handleReportSubmit} className="mt-2 p-3 rounded bg-[var(--surface-secondary)] border border-[var(--border-default)] space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[var(--text-primary)]">Submit Report</p>
            <select
              value={reportType}
              onChange={e => setReportType(e.target.value)}
              className="text-[10px] bg-[var(--surface-primary)] border border-[var(--border-default)] rounded p-1 text-[var(--text-secondary)] focus:outline-none"
            >
              <option value="post">Report Post</option>
              <option value="user">Report User (@{post.user?.username})</option>
            </select>
          </div>
          <input 
            type="text" 
            required
            placeholder="Reason for report (e.g. spam, abusive)" 
            value={reportReason}
            onChange={e => setReportReason(e.target.value)}
            className="w-full text-[11px] bg-[var(--surface-primary)] border border-[var(--border-default)] rounded p-2 text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
          />
          {reportStatus && <p className="text-[10px] text-brand-400 font-semibold">{reportStatus}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setReportOpen(false); setReportStatus(""); }} className="px-2.5 py-1 rounded border border-[var(--border-default)] text-[10px] text-[var(--text-secondary)]">Cancel</button>
            <button type="submit" className="px-3 py-1 bg-danger text-white rounded text-[10px] font-semibold hover:bg-red-600 transition-colors">Submit</button>
          </div>
        </form>
      )}

      {commentsExpanded && (
        <div className="mt-3 pt-3 border-t border-[var(--border-default)] space-y-3">
          <p className="text-xs font-semibold text-[var(--text-primary)]">Comments</p>
          
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder="Write a comment..." 
              value={newCommentText}
              onChange={e => setNewCommentText(e.target.value)}
              className="flex-1 text-xs bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
            />
            <button 
              onClick={() => handleCommentSubmit(null)}
              className="px-4 py-2 bg-[var(--text-primary)] text-[var(--surface-primary)] rounded-md text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Send
            </button>
          </div>

          {commentsLoading ? (
            <p className="text-xs text-[var(--text-muted)] mt-2">Loading comments...</p>
          ) : (
            <div className="space-y-3 mt-3">
              {comments.map(comment => (
                <CommentNode 
                  key={comment.id} 
                  comment={comment} 
                  onReplySubmitted={(parentId, replyText) => handleCommentSubmit(parentId, replyText)} 
                  onDeleteComment={deleteComment}
                />
              ))}
              {comments.length === 0 && (
                <p className="text-xs text-[var(--text-muted)] py-2">No comments yet. Share your thoughts!</p>
              )}
            </div>
          )}
        </div>
      )}

    </div>
  );
}

export default PostCard;