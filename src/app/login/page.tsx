"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSignIn(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setMsg(""); setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setErr(error.message); return; }
      router.push("/"); router.refresh();
    } catch { setErr("Could not sign in. Check your connection."); }
    finally { setBusy(false); }
  }

  async function onReset(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setMsg("");
    if (!email) { setErr("Enter your email first."); return; }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) { setErr(error.message); return; }
      setMsg("If that email is registered, a reset link is on its way. Check your inbox.");
    } catch { setErr("Could not send the reset email. Try again."); }
    finally { setBusy(false); }
  }

  return (
    <main className="auth">
      <section className="auth-form">
        <div className="auth-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/irkaz-logo.png" alt="Irkaz Travel & Tours" className="auth-logo" />
          <div><strong>Irkaz Travel &amp; Tours</strong><small>Umrah Sales Dashboard</small></div>
        </div>

        <div className="auth-box">
          {mode === "signin" ? (
            <form onSubmit={onSignIn}>
              <h1>Sign In</h1>
              <p className="auth-sub">Welcome back! Please enter your details.</p>
              <label>Email</label>
              <input type="email" autoComplete="username" required value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@irkaztravel.com" />
              <label>Password</label>
              <div className="pw">
                <input type={show ? "text" : "password"} autoComplete="current-password" required
                  value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" />
                <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)}>
                  {show ? "Hide" : "Show"}
                </button>
              </div>
              <div className="auth-row">
                <button type="button" className="auth-link"
                  onClick={() => { setMode("reset"); setErr(""); setMsg(""); }}>
                  Forgot password?
                </button>
              </div>
              {err && <div className="auth-err">{err}</div>}
              {msg && <div className="auth-ok">{msg}</div>}
              <button className="auth-btn" type="submit" disabled={busy}>
                {busy ? "Signing in\u2026" : "Sign in"}
              </button>
              <p className="auth-note">Access is limited to Irkaz Travel &amp; Tours staff accounts.</p>
            </form>
          ) : (
            <form onSubmit={onReset}>
              <h1>Reset password</h1>
              <p className="auth-sub">Enter your email and we will send you a reset link.</p>
              <label>Email</label>
              <input type="email" autoComplete="username" required value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@irkaztravel.com" />
              {err && <div className="auth-err">{err}</div>}
              {msg && <div className="auth-ok">{msg}</div>}
              <button className="auth-btn" type="submit" disabled={busy}>
                {busy ? "Sending\u2026" : "Send reset link"}
              </button>
              <div className="auth-row" style={{ justifyContent: "center", marginTop: "14px" }}>
                <button type="button" className="auth-link"
                  onClick={() => { setMode("signin"); setErr(""); setMsg(""); }}>
                  &larr; Back to sign in
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      <aside className="auth-hero">
        <div className="auth-hero-in">
          <h2>Welcome back!<br />Sign in to your <u>Umrah Sales</u> dashboard</h2>
          <p>Track every departure, target vs. achieved seats, and sales performance &mdash; one shared view for the whole team.</p>
          <svg className="auth-chart" viewBox="0 0 320 150" role="img" aria-label="Sales chart">
            <g fill="#ffffff26">
              <rect x="20" y="40" width="30" height="90" rx="4" />
              <rect x="68" y="66" width="30" height="64" rx="4" />
              <rect x="116" y="26" width="30" height="104" rx="4" />
              <rect x="164" y="80" width="30" height="50" rx="4" />
              <rect x="212" y="52" width="30" height="78" rx="4" />
              <rect x="260" y="36" width="30" height="94" rx="4" />
            </g>
            <g fill="#ffffff">
              <rect x="20" y="86" width="30" height="44" rx="4" />
              <rect x="68" y="98" width="30" height="32" rx="4" />
              <rect x="116" y="70" width="30" height="60" rx="4" />
              <rect x="164" y="104" width="30" height="26" rx="4" />
              <rect x="212" y="92" width="30" height="38" rx="4" />
              <rect x="260" y="78" width="30" height="52" rx="4" />
            </g>
          </svg>
        </div>
      </aside>
    </main>
  );
}
