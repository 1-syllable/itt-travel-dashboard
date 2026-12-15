import { redirect } from "next/navigation";
import Script from "next/script";
import { getUser } from "@/lib/auth";
import { MARKUP } from "./_markup";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <>
      <div id="authInfo" data-email={user.email} style={{ display: "none" }} />
      <div dangerouslySetInnerHTML={{ __html: MARKUP }} />
      <Script src="/dashboard.js" strategy="afterInteractive" />
    </>
  );
}
