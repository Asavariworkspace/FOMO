import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

export default function Settings() {
  const { token, logout, updateUserData } = useAuth();
  const fileRef = useRef(null);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarPreview, setAvatarPreview] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [form, setForm] = useState({
    name: "",
    bio: "",
    dob: "",
    achievements: "",
    skills: ""
  });

  useEffect(() => {
    fetch(`${API}/profile/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => {
        if (!res.ok) throw new Error("Failed to load profile settings");
        return res.json();
      })
      .then(data => {
        setForm({
          name: data.name || "",
          bio: data.bio || "",
          dob: data.dob ? data.dob.split('T')[0] : "",
          achievements: data.achievements || "",
          skills: data.skills ? data.skills.join(", ") : ""
        });
        setAvatarUrl(data.avatar_url || "");
        setAvatarPreview(data.avatar_url || "");
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, [token]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleAvatarPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setAvatarPreview(URL.createObjectURL(file));
    setUploadingAvatar(true);
    setError("");
    setSuccess("");
    
    try {
      const fd = new FormData();
      fd.append("avatar", file);
      const res = await fetch(`${API}/profile/upload-avatar`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      
      setAvatarUrl(data.url);
    } catch (err) {
      setError("Avatar upload failed");
      setAvatarPreview(avatarUrl); // Restore previous state
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...form,
      avatar_url: avatarUrl,
      skills: form.skills.split(",").map(s => s.trim()).filter(Boolean)
    };

    try {
      const res = await fetch(`${API}/profile/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || "Failed to update profile");
      }

      // Sync header avatar and display name immediately
      updateUserData({ name: form.name, avatar_url: avatarUrl });
      setSuccess("Profile updated successfully!");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-[var(--text-muted)]">Loading settings...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto py-2">
      <h1 className="text-2xl font-semibold mb-6">Profile Settings</h1>
      
      {error && <div className="mb-6 p-3 bg-danger/10 border border-danger/20 text-danger rounded text-sm">{error}</div>}
      {success && <div className="mb-6 p-3 bg-brand-500/10 border border-brand-500/20 text-brand-500 rounded text-sm">{success}</div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Profile Picture Uploader */}
        <div className="flex flex-col items-center gap-2 mb-6">
          <span className="text-sm font-medium text-[var(--text-secondary)]">Profile Picture</span>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploadingAvatar}
            className="w-24 h-24 rounded-full border-2 border-dashed border-[var(--border-strong)] hover:border-brand-500 transition-colors flex items-center justify-center overflow-hidden relative group shrink-0"
          >
            {avatarPreview ? (
              <>
                <img src={avatarPreview} alt="avatar" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-semibold">
                  Change
                </div>
              </>
            ) : (
              <span className="text-xs text-[var(--text-muted)]">Upload</span>
            )}
          </button>
          {uploadingAvatar && <span className="text-xs text-[var(--text-muted)]">Uploading...</span>}
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleAvatarPick}
            className="hidden"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">Display Name</label>
          <input 
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">Bio</label>
          <textarea 
            name="bio"
            value={form.bio}
            onChange={handleChange}
            rows="3"
            className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-[var(--text-primary)] focus:outline-none focus:border-brand-500 resize-none"
          ></textarea>
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">Date of Birth</label>
          <input 
            type="date"
            name="dob"
            value={form.dob}
            onChange={handleChange}
            className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-[var(--text-primary)] focus:outline-none focus:border-brand-500 [color-scheme:dark]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">Achievements</label>
          <textarea 
            name="achievements"
            value={form.achievements}
            onChange={handleChange}
            rows="2"
            className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-[var(--text-primary)] focus:outline-none focus:border-brand-500 resize-none"
          ></textarea>
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">Skills (comma separated)</label>
          <input 
            type="text"
            name="skills"
            value={form.skills}
            onChange={handleChange}
            placeholder="e.g. React, Node.js, Python"
            className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="pt-4 border-t border-[var(--border-default)] flex items-center justify-between">
          <button type="button" onClick={logout} className="px-4 py-2 text-sm font-medium text-danger hover:bg-[var(--surface-tertiary)] rounded transition-colors">
            Sign out
          </button>
          <button 
            type="submit" 
            disabled={saving}
            className="px-6 py-2 text-sm font-medium bg-[var(--text-primary)] text-[var(--surface-primary)] rounded hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
