"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setErr(error.message);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setErr("Could not sign in. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-wrap">
      <form className="login-card" onSubmit={onSubmit}>
        <div className="login-brand">
          <strong>Irkaz Travel &amp; Tours</strong>
          <small>Umrah Sales Dashboard</small>
        </div>
        <h1>Staff sign in</h1>
        <label>Email</label>
        <input type="email" autoComplete="username" required value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="you@irkaz.com" />
        <label>Password</label>
        <input type="password" autoComplete="current-password" required value={password}
          onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        {err && <div className="login-err">{err}</div>}
        <button className="login-btn" type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="login-note">Access is limited to Irkaz Travel &amp; Tours staff accounts.</p>
      </form>
    </main>
  );
}
