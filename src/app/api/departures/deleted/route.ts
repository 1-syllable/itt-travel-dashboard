import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { toDeletedClient, RECOVERY_WINDOW_MS } from "@/lib/departures";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

// Enforce the 72-hour recovery deadline server-side: anything past it is purged (hard-deleted)
// with a PURGED audit entry before the remaining deleted trips are returned.
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const cutoff = new Date(Date.now() - RECOVERY_WINDOW_MS);
  const expired = await prisma.departure.findMany({
    where: { deletedAt: { not: null, lt: cutoff } },
  });
  for (const row of expired) {
    await writeAudit(prisma, {
      actorEmail: "system", action: "PURGED", row,
      message: "Recovery period expired after 72 hours",
    });
    await prisma.departure.delete({ where: { id: row.id } });
  }

  const rows = await prisma.departure.findMany({
    where: { deletedAt: { not: null } },
    orderBy: { deletedAt: "asc" },
  });
  return NextResponse.json(rows.map(toDeletedClient));
}
