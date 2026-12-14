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
      <div dangerouslySetInnerHTML={{ __html: MARKUP }} />
      <Script src="/dashboard.js" strategy="afterInteractive" />
    </>
  );
}
