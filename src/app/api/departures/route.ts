import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { toClient, parseBody } from "@/lib/departures";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await prisma.departure.findMany({
    where: { deletedAt: null },
    orderBy: { departureDate: "asc" },
  });
  return NextResponse.json(rows.map(toClient));
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let data;
  try {
    data = parseBody(await req.json());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
  const row = await prisma.departure.create({ data });
  await writeAudit(prisma, { actorEmail: user.email, action: "ADDED", row, message: "New trip added" });
  return NextResponse.json(toClient(row), { status: 201 });
}
