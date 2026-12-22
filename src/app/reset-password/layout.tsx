// The reset-password page reads the recovery session from the URL at request time
// and must not be statically prerendered (also avoids the Next 16 + Turbopack
// client-page prerender error).
export const dynamic = "force-dynamic";

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
