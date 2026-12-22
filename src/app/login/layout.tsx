// Auth pages interact with Supabase Auth per request and must not be baked into
// static HTML at build time. Opting this segment out of static generation also
// avoids the Next 16 + Turbopack client-page prerender error.
export const dynamic = "force-dynamic";

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
