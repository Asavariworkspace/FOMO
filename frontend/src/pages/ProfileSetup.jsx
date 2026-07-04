import { useState, useRef, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

export default function ProfileSetup() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [step, setStep] = useState("form");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarPreview, setAvatarPreview] = useState("");
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState(null);
  const [bio, setBio] = useState("");
  const [dob, setDob] = useState("");
  const [achievements, setAchievements] = useState("");
  const [skills, setSkills] = useState([]);
  const [skillInput, setSkillInput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const checkTimer = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('github') === 'connected') {
      window.history.replaceState({}, '', '/profile-setup');
      navigate("/home", { replace: true });
    }
  }, []);

  const handleUsernameChange = (val) => {
    setUsername(val);
    setUsernameStatus(null);
    if (checkTimer.current) clearTimeout(checkTimer.current);
    if (val.length < 3) return;
    checkTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`${API}/profile/check-username/${val}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        setUsernameStatus(data.available ? "available" : "taken");
      } catch {
        setUsernameStatus(null);
      }
    }, 500);
  };

  const handleAvatarPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarPreview(URL.createObjectURL(file));
    setUploadingAvatar(true);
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
      setAvatarPreview("");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    if (skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) return;
    if (skills.length >= 15) return;
    setSkills([...skills, trimmed]);
    setSkillInput("");
  };

  const removeSkill = (idx) => setSkills(skills.filter((_, i) => i !== idx));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || username.length < 3) {
      setError("Username must be at least 3 characters");
      return;
    }
    if (usernameStatus === "taken") {
      setError("Username is already taken");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API}/profile/setup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username,
          avatar_url: avatarUrl || null,
          bio: bio || null,
          dob: dob || null,
          achievements: achievements || null,
          skills,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setStep("github");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--surface-secondary)] px-4 py-8">
      <div className="w-full max-w-md bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-xl p-8 shadow-sm overflow-y-auto max-h-[90vh]">

        {step === "form" ? (
          <>
            <div className="mb-6 text-center">
              <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Set up your profile</h1>
              <p className="text-sm text-[var(--text-muted)] mt-1">Tell us about yourself</p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-5">

              {/* Avatar */}
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="w-20 h-20 rounded-full border-2 border-dashed border-[var(--border-strong)] hover:border-brand-500 transition-colors flex items-center justify-center overflow-hidden"
                >
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="avatar" className="w-full h-full object-cover" />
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

              {/* Username */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-[var(--text-secondary)]">Username *</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => handleUsernameChange(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ""))}
                  placeholder="Enter username"
                  maxLength={50}
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-brand-500 transition-colors"
                />
                {usernameStatus === "taken" && <p className="text-xs text-danger">Username already taken</p>}
                {usernameStatus === "available" && <p className="text-xs text-success">Username available</p>}
              </div>

              {/* Bio */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-[var(--text-secondary)]">Bio</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="A short intro about yourself"
                  rows={3}
                  maxLength={300}
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-brand-500 transition-colors resize-none"
                />
              </div>

              {/* Date of Birth */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-[var(--text-secondary)]">Date of Birth</label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-brand-500 transition-colors"
                />
              </div>

              {/* Achievements */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-[var(--text-secondary)]">Achievements</label>
                <textarea
                  value={achievements}
                  onChange={(e) => setAchievements(e.target.value)}
                  placeholder="Hackathon wins, certifications, etc."
                  rows={2}
                  maxLength={500}
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-brand-500 transition-colors resize-none"
                />
              </div>

              {/* Skills */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-[var(--text-secondary)]">Skills</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
                    placeholder="e.g. React, Python"
                    maxLength={100}
                    className="flex-1 px-3 py-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-brand-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={addSkill}
                    disabled={!skillInput.trim()}
                    className="px-4 py-2.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium transition-colors disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
                {skills.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-1">
                    {skills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-brand-100 text-brand-700"
                      >
                        {skill}
                        <button type="button" onClick={() => removeSkill(idx)} className="hover:text-danger">×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {error && <p className="text-sm text-danger text-center">{error}</p>}

              {/* Actions */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-colors disabled:opacity-50 mt-2"
              >
                {loading ? "Saving..." : "Continue"}
              </button>
              <button
                type="button"
                onClick={() => navigate("/home", { replace: true })}
                className="w-full text-sm text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors text-center mt-3"
              >
                Skip for now
              </button>

            </form>
          </>
        ) : (
          <>
            <div className="mb-8 text-center">
              <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Connect GitHub</h1>
              <p className="text-sm text-[var(--text-muted)] mt-2">Share projects, showcase your work, and collaborate with developers.</p>
            </div>

            <div className="flex flex-col gap-4">
              <button
                type="button"
                onClick={() => { window.location.href = `${API}/auth/github/connect?token=${token}`; }}
                className="flex items-center justify-center gap-3 w-full border border-[var(--border-default)] rounded-md px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--surface-tertiary)] transition-colors"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.63-5.37-12-12-12z" />
                </svg>
                Connect GitHub
              </button>

              <button
                type="button"
                onClick={() => navigate("/home", { replace: true })}
                className="text-sm text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors text-center"
              >
                Skip for now
              </button>
            </div>
          </>
        )}

      </div>
    </div>
  );
}