import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AppUser = { id: string; email: string };

// Optional allowlist hardening (defense in depth on top of Supabase Auth).
function emailAllowed(email: string): boolean {
  const list = (process.env.ALLOWED_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (list.length) return list.includes(email.toLowerCase());
  const domain = (process.env.ALLOWED_EMAIL_DOMAIN || "").trim().toLowerCase();
  if (domain) return email.toLowerCase().endsWith("@" + domain);
  return true; // no restriction configured -> any authenticated Supabase user
}

export async function getUser(): Promise<AppUser | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) return null;
  if (!emailAllowed(user.email)) return null;
  return { id: user.id, email: user.email };
}
