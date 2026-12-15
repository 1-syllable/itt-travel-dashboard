import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { RECOVERY_WINDOW_MS } from "@/lib/departures";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = parseInt((await params).id, 10);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const existing = await prisma.departure.findUnique({ where: { id } });
  if (!existing || !existing.deletedAt) {
    return NextResponse.json({ error: "Not found in Deleted Trips" }, { status: 404 });
  }
  if (Date.now() - new Date(existing.deletedAt).getTime() > RECOVERY_WINDOW_MS) {
    return NextResponse.json({ error: "Recovery window has expired" }, { status: 410 });
  }
  const row = await prisma.departure.update({
    where: { id },
    data: { deletedAt: null, deletedBy: null },
  });
  await writeAudit(prisma, {
    actorEmail: user.email, action: "RESTORED", row,
    message: "Restored before the 72-hour purge deadline",
  });
  return NextResponse.json({ ok: true });
}
