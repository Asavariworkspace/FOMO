import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

export default function AuthPage() {
  const [mode, setMode] = useState("login");
  const [step, setStep] = useState("form"); // "form" | "otp"
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [userId, setUserId] = useState(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ghToken = params.get('token');
    const ghError = params.get('error');
    if (ghError) {
      setError(ghError);
      window.history.replaceState({}, '', '/auth');
      return;
    }
    if (ghToken) {
      const userData = { 
        id: params.get('id'), 
        name: params.get('name'), 
        email: params.get('email'),
        avatar_url: params.get('avatar_url') || null 
      };
      const hasProfile = params.get('hasProfile') === 'true';
      login(userData, ghToken);
      window.location.href = hasProfile ? '/home' : '/profile-setup';
    }
  }, []);

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Something went wrong");

      if (mode === "signup") {
        setUserId(data.userId);
        setStep("otp");
      } else {
        login(data.user, data.token);
        window.location.href = data.hasProfile ? "/home" : "/profile-setup";  
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setMode("login");
      setStep("form");
      setOtp("");
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    setError("");
    try {
      const res = await fetch(`${API}/auth/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
    } catch (err) {
      setError("Failed to resend OTP");
    }
  };

  const githubLogin = () => window.location.href = `${API}/auth/github`;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--surface-secondary)]">
      <div className="w-full max-w-md bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-md p-8 shadow-sm">

        {/* Brand */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">DevSpace</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {step === "otp"
              ? "Check your email for a code"
              : mode === "login"
              ? "Welcome back"
              : "Create your account"}
          </p>
        </div>

        {/* OTP Step */}
        {step === "otp" ? (
          <div className="flex flex-col gap-4">
            <input
              type="text"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="000000"
              className="w-full px-3 py-2 rounded-md border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-sm text-center tracking-widest focus:outline-none focus:border-brand-500 transition-colors"
            />

            {error && <p className="text-sm text-danger text-center">{error}</p>}

            <button
              onClick={verifyOtp}
              disabled={loading || otp.length !== 6}
              className="w-full py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify"}
            </button>

            <button
              onClick={resendOtp}
              className="text-sm text-brand-500 hover:text-brand-600 text-center"
            >
              Resend code
            </button>
          </div>

        ) : (
          <>
            {/* OAuth Buttons */}
            <div className="flex flex-col gap-3 mb-6">
              <button
                onClick={githubLogin}
                className="flex items-center justify-center gap-3 w-full border border-[var(--border-default)] rounded-md px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--surface-tertiary)] transition-colors"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.63-5.37-12-12-12z" />
                </svg>
                Continue with GitHub
              </button>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3 mb-6">
              <div className="flex-1 h-px bg-[var(--border-default)]" />
              <span className="text-xs text-[var(--text-muted)]">or</span>
              <div className="flex-1 h-px bg-[var(--border-default)]" />
            </div>

            {/* Form */}
            <form onSubmit={submit} className="flex flex-col gap-4">
              {mode === "signup" && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm text-[var(--text-secondary)]">Name</label>
                  <input
                    name="name"
                    type="text"
                    placeholder="Your name"
                    value={form.name}
                    onChange={handle}
                    required
                    className="w-full px-3 py-2 rounded-md border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-brand-500 transition-colors"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-[var(--text-secondary)]">Email</label>
                <input
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handle}
                  required
                  className="w-full px-3 py-2 rounded-md border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-brand-500 transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-[var(--text-secondary)]">Password</label>
                <input
                  name="password"
                  type="password"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={handle}
                  required
                  className="w-full px-3 py-2 rounded-md border border-[var(--border-default)] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-brand-500 transition-colors"
                />
              </div>

              {error && <p className="text-sm text-danger text-center">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {loading ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
              </button>
            </form>

            {/* Toggle */}
            <p className="text-sm text-center text-[var(--text-muted)] mt-6">
              {mode === "login" ? "Don't have an account?" : "Already have an account?"}{" "}
              <button
                onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}
                className="text-brand-500 hover:text-brand-600 font-medium"
              >
                {mode === "login" ? "Sign up" : "Sign in"}
              </button>
            </p>
          </>
        )}

        {/* Privacy Policy Link */}
        <div className="mt-8 text-center">
          <Link to="/privacy" className="text-xs text-[var(--text-muted)] hover:text-brand-500 transition-colors">
            Privacy Policy & Terms
          </Link>
        </div>

      </div>
    </div>
  );
}