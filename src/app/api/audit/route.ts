import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { toAuditClient } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  return NextResponse.json(rows.map(toAuditClient));
}
