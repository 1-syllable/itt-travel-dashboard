"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data }) => setReady(!!data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (pw.length < 8) { setErr("Use at least 8 characters."); return; }
    if (pw !== pw2) { setErr("Passwords do not match."); return; }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password: pw });
      if (error) { setErr(error.message); return; }
      setOk(true);
      setTimeout(() => { router.push("/"); router.refresh(); }, 1200);
    } catch { setErr("Could not update the password. Try the reset link again."); }
    finally { setBusy(false); }
  }

  return (
    <main className="auth-center">
      <div className="auth-box">
        <div className="auth-brand" style={{ justifyContent: "center", marginBottom: "22px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/irkaz-logo.png" alt="Irkaz Travel & Tours" className="auth-logo" />
          <div><strong>Irkaz Travel &amp; Tours</strong><small>Umrah Sales Dashboard</small></div>
        </div>
        <h1>Set a new password</h1>
        {!ready ? (
          <p className="auth-sub">
            Open this page from the password-reset link in your email. If you came here directly,
            request a new link from the sign-in page.
          </p>
        ) : ok ? (
          <div className="auth-ok">Password updated. Taking you to the dashboard&hellip;</div>
        ) : (
          <form onSubmit={onSubmit}>
            <p className="auth-sub">Choose a new password for your account.</p>
            <label>New password</label>
            <div className="pw">
              <input type={show ? "text" : "password"} required value={pw}
                onChange={(e) => setPw(e.target.value)} placeholder="At least 8 characters" />
              <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)}>
                {show ? "Hide" : "Show"}
              </button>
            </div>
            <div style={{ height: "16px" }} />
            <label>Confirm new password</label>
            <input type={show ? "text" : "password"} required value={pw2}
              onChange={(e) => setPw2(e.target.value)} placeholder="Re-enter password" />
            {err && <div className="auth-err">{err}</div>}
            <button className="auth-btn" type="submit" disabled={busy}>
              {busy ? "Updating\u2026" : "Update password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
