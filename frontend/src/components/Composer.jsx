import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import Avatar from "./Avatar";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

export default function Composer({ user, onPostCreated, defaultType = "post" }) {
  const { token } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [content, setContent] = useState("");
  const [type, setType] = useState(defaultType);

  useEffect(() => {
    setType(defaultType);
  }, [defaultType]);
  const [tags, setTags] = useState("");
  const [mediaFiles, setMediaFiles] = useState([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [projectLink, setProjectLink] = useState("");

  const handleMediaUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    if (mediaFiles.length + files.length > 4) { alert("Max 4 files."); return; }
    setUploadingMedia(true);
    const uploaded = [...mediaFiles];
    for (const file of files) {
      const fd = new FormData();
      fd.append("media", file);
      try {
        const res = await fetch(`${API}/posts/upload-media`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: fd
        });
        const data = await res.json();
        if (res.ok) uploaded.push(data.url);
      } catch {}
    }
    setMediaFiles(uploaded);
    setUploadingMedia(false);
  };

  const handleSubmit = async () => {
    if (!content.trim()) return;
    const tagArray = tags.split(",").map(t => t.trim()).filter(Boolean);
    try {
      const res = await fetch(`${API}/posts/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          content, type,
          tags: tagArray,
          media_urls: mediaFiles,
          external_link: type === "project" ? projectLink : null
        })
      });
      if (res.ok) {
        const newPost = await res.json();
        onPostCreated(newPost);
        setContent(""); setTags(""); setMediaFiles([]); setProjectLink(""); setExpanded(false);
      }
    } catch {}
  };

  if (!expanded) {
    return (
      <div className="bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-md p-3 mb-5 flex items-center gap-3">
        <Avatar name={user?.name} src={user?.avatar_url} />
        <button
          onClick={() => setExpanded(true)}
          className="flex-1 text-left text-sm text-[var(--text-muted)] bg-[var(--surface-secondary)] px-3 py-2 rounded-md border border-[var(--border-default)] hover:border-brand-500 transition-colors"
        >
          Share something with the community...
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-md p-4 mb-5 flex flex-col gap-3">
      <div className="flex gap-3">
        <Avatar name={user?.name} src={user?.avatar_url} />
        <textarea
          autoFocus
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder={type === "project" ? "Tell us about this project..." : "What's on your mind?"}
          className="flex-1 min-h-[80px] text-sm bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md p-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-brand-500 resize-none"
        />
      </div>

      {mediaFiles.length > 0 && (
        <div className="flex flex-wrap gap-2 pl-[52px]">
          {mediaFiles.map((url, i) => (
            <div key={i} className="relative w-16 h-16 rounded overflow-hidden border border-[var(--border-default)]">
              {url.match(/\.(mp4|mov|webm)$/i)
                ? <video src={url} className="w-full h-full object-cover" />
                : <img src={url} className="w-full h-full object-cover" alt="preview" />}
              <button
                onClick={() => setMediaFiles(mediaFiles.filter((_, j) => j !== i))}
                className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/60 text-white flex items-center justify-center text-[10px]"
              >✕</button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 pl-[52px]">
        <div className="flex gap-2 w-full">
          <input
            type="text"
            value={tags}
            onChange={e => setTags(e.target.value)}
            placeholder="Tags (comma separated)"
            className="flex-1 text-xs bg-[var(--surface-secondary)] border border-[var(--border-default)] text-[var(--text-secondary)] rounded p-1.5 focus:outline-none focus:border-brand-500"
          />
        </div>
        {type === "project" && (
          <input
            type="url"
            value={projectLink}
            onChange={e => setProjectLink(e.target.value)}
            placeholder="Project URL"
            className="text-xs bg-[var(--surface-secondary)] border border-[var(--border-default)] text-[var(--text-secondary)] rounded p-1.5 focus:outline-none focus:border-brand-500"
          />
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-2 pl-[52px]">
        <label className={`cursor-pointer text-[var(--text-muted)] hover:text-brand-400 text-xs flex items-center gap-1.5 ${uploadingMedia ? "opacity-50 pointer-events-none" : ""}`}>
          <input type="file" multiple accept="image/*,video/*" onChange={handleMediaUpload} className="hidden" />
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
          {uploadingMedia ? "Uploading..." : `Media (${mediaFiles.length}/4)`}
        </label>
        <div className="flex gap-2">
          <button onClick={() => setExpanded(false)} className="px-4 py-1.5 text-sm text-[var(--text-muted)] hover:bg-[var(--surface-tertiary)] rounded">Cancel</button>
          <button onClick={handleSubmit} disabled={!content.trim() || uploadingMedia} className="px-4 py-1.5 text-sm bg-brand-500 text-white rounded hover:bg-brand-600 disabled:opacity-50">Post</button>
        </div>
      </div>
    </div>
  );
}