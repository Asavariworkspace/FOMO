import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

export default function SettingsPage() {
  const { token, logout } = useAuth();
  
  // Navigation tabs: 'account' or 'security'
  const [activeSubTab, setActiveSubTab] = useState("account");
  
  // Loading & statuses
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  
  // Form states
  const [emailForm, setEmailForm] = useState({ email: "", password: "" });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  
  // Action loaders
  const [updatingEmail, setUpdatingEmail] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Fetch account data
  const fetchAccount = () => {
    setLoading(true);
    fetch(`${API}/auth/account`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => {
        if (!res.ok) throw new Error("Failed to load account details");
        return res.json();
      })
      .then(data => {
        setAccount(data);
        setEmailForm({ email: data.email || "", password: "" });
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  };

  useEffect(() => {
    if (token) fetchAccount();
  }, [token]);

  const handleEmailChange = (e) => {
    setEmailForm({ ...emailForm, [e.target.name]: e.target.value });
  };

  const handlePasswordChange = (e) => {
    setPasswordForm({ ...passwordForm, [e.target.name]: e.target.value });
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setUpdatingEmail(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch(`${API}/auth/account/email`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(emailForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update email");

      setSuccess("Account email updated successfully!");
      fetchAccount();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingEmail(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("New passwords do not match");
      return;
    }
    setUpdatingPassword(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch(`${API}/auth/account/password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to change password");

      setSuccess("Account password changed successfully!");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (account.auth_provider === 'local' && !deletePassword) {
      setError("Please confirm your password to delete your account.");
      return;
    }
    if (account.auth_provider !== 'local' && deleteConfirmText !== "DELETE") {
      setError("Please type DELETE to confirm account deletion.");
      return;
    }

    setDeletingAccount(true);
    setError("");

    try {
      const res = await fetch(`${API}/auth/account/delete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ password: deletePassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to delete account");

      setDeleteConfirmOpen(false);
      logout(); // Instantly log user out and redirect
    } catch (err) {
      setError(err.message);
      setDeletingAccount(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-[var(--text-muted)]">Loading account settings...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto py-2">
      <h1 className="text-2xl font-semibold mb-6">Account Settings</h1>
      
      {error && <div className="mb-6 p-3 bg-danger/10 border border-danger/20 text-danger rounded-md text-sm">{error}</div>}
      {success && <div className="mb-6 p-3 bg-brand-500/10 border border-brand-500/20 text-brand-500 rounded-md text-sm">{success}</div>}

      <div className="flex flex-col md:flex-row gap-8 items-start">
        {/* Sub Navigation Sidebar */}
        <aside className="w-full md:w-56 shrink-0 flex flex-row md:flex-col gap-1 border-b md:border-b-0 md:border-r border-[var(--border-default)] pb-4 md:pb-0 pr-0 md:pr-4">
          <button
            onClick={() => { setActiveSubTab("account"); setError(""); setSuccess(""); }}
            className={`flex-1 md:flex-initial text-left px-3.5 py-2.5 rounded-md text-xs font-semibold flex items-center gap-2.5 transition-colors ${
              activeSubTab === "account"
                ? "bg-[var(--surface-tertiary)] text-[var(--text-primary)] border border-[var(--border-default)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
            }`}
          >
            <svg className="w-4 h-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
            Account & Sessions
          </button>
          
          <button
            onClick={() => { setActiveSubTab("security"); setError(""); setSuccess(""); }}
            className={`flex-1 md:flex-initial text-left px-3.5 py-2.5 rounded-md text-xs font-semibold flex items-center gap-2.5 transition-colors ${
              activeSubTab === "security"
                ? "bg-[var(--surface-tertiary)] text-[var(--text-primary)] border border-[var(--border-default)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
            }`}
          >
            <svg className="w-4 h-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
            Login & Security
          </button>
        </aside>

        {/* Settings View Area */}
        <div className="flex-1 w-full bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-lg p-6 shadow-sm">
          {activeSubTab === "account" && (
            <div className="space-y-8">
              {/* Account Info Details */}
              <div className="space-y-4">
                <h2 className="text-lg font-semibold border-b border-[var(--border-default)] pb-2">General Account Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-[var(--text-muted)] block mb-0.5">Authentication Provider</span>
                    <span className="capitalize font-semibold bg-[var(--surface-secondary)] border border-[var(--border-default)] px-2 py-1 rounded inline-block">
                      {account?.auth_provider || "Local"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block mb-0.5">Member Since</span>
                    <span className="font-semibold">
                      {account?.created_at ? new Date(account.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : "Unknown"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Email Update Form */}
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <h2 className="text-lg font-semibold border-b border-[var(--border-default)] pb-2">Change Email Address</h2>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">New Email Address</label>
                    <input
                      type="email"
                      name="email"
                      value={emailForm.email}
                      onChange={handleEmailChange}
                      required
                      className="w-full max-w-md px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                    />
                  </div>
                  {account?.auth_provider === "local" && (
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Confirm Account Password</label>
                      <input
                        type="password"
                        name="password"
                        placeholder="Confirm password to update email"
                        value={emailForm.password}
                        onChange={handleEmailChange}
                        required
                        className="w-full max-w-md px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                      />
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={updatingEmail}
                  className="px-4 py-2 bg-[var(--text-primary)] text-[var(--surface-primary)] text-xs font-semibold rounded hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {updatingEmail ? "Updating Email..." : "Update Email"}
                </button>
              </form>
            </div>
          )}

          {activeSubTab === "security" && (
            <div className="space-y-8">
              {/* Password update form (Local accounts only) */}
              {account?.auth_provider === "local" ? (
                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                  <h2 className="text-lg font-semibold border-b border-[var(--border-default)] pb-2">Change Password</h2>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Current Password</label>
                      <input
                        type="password"
                        name="currentPassword"
                        value={passwordForm.currentPassword}
                        onChange={handlePasswordChange}
                        required
                        className="w-full max-w-md px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">New Password</label>
                      <input
                        type="password"
                        name="newPassword"
                        value={passwordForm.newPassword}
                        onChange={handlePasswordChange}
                        required
                        className="w-full max-w-md px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Confirm New Password</label>
                      <input
                        type="password"
                        name="confirmPassword"
                        value={passwordForm.confirmPassword}
                        onChange={handlePasswordChange}
                        required
                        className="w-full max-w-md px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={updatingPassword}
                    className="px-4 py-2 bg-[var(--text-primary)] text-[var(--surface-primary)] text-xs font-semibold rounded hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {updatingPassword ? "Changing Password..." : "Update Password"}
                  </button>
                </form>
              ) : (
                <div className="p-4 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-xs text-[var(--text-secondary)] leading-relaxed">
                  <span className="font-semibold block text-[var(--text-primary)] mb-1">Single Sign-On Enabled</span>
                  This account is registered through GitHub OAuth. Passwords cannot be set or updated for social login accounts.
                </div>
              )}

              <div className="border border-red-500/20 bg-red-500/5 rounded-md p-4 mt-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <span className="block text-xs font-bold text-[var(--text-primary)]">Delete Account Permanently</span>
                    <span className="text-[10px] text-[var(--text-secondary)] leading-relaxed">
                      Once deleted, all your profile data, posts, comments, media, and connections will be permanently wiped.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setDeleteConfirmOpen(true); setError(""); setSuccess(""); }}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded shadow-sm transition-colors shrink-0"
                  >
                    Delete Account
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Account Deletion Confirmation Modal Overlay */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className="w-full max-w-md bg-[var(--surface-primary)] border border-red-500/30 rounded-lg p-6 shadow-2xl space-y-4">
            <div className="text-center">
              <h2 className="text-lg font-bold text-red-500">Delete Account Permanently?</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                This action is irreversible. All database entries linked to your UUID will be cascadingly purged.
              </p>
            </div>

            <form onSubmit={handleDeleteAccount} className="space-y-4">
              {account?.auth_provider === "local" ? (
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">Enter Account Password</label>
                  <input
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter your current password to confirm"
                    className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-xs text-[var(--text-primary)] focus:outline-none focus:border-red-500"
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">Type "DELETE" below</label>
                  <input
                    type="text"
                    required
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder='Type DELETE'
                    className="w-full px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-xs text-[var(--text-primary)] focus:outline-none focus:border-red-500"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
                <button
                  type="button"
                  onClick={() => { setDeleteConfirmOpen(false); setDeletePassword(""); setDeleteConfirmText(""); }}
                  className="px-3 py-2 border border-[var(--border-default)] text-xs rounded text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold rounded"
                >
                  {deletingAccount ? "Deleting..." : "Permanently Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}