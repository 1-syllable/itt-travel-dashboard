import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { toClient, parseBody } from "@/lib/departures";

export const dynamic = "force-dynamic";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = parseInt((await params).id, 10);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  let data;
  try {
    data = parseBody(await req.json());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
  const existing = await prisma.departure.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const row = await prisma.departure.update({ where: { id }, data });
  await prisma.auditLog.create({
    data: { actorEmail: user.email, action: "UPDATE", departureId: id, detail: data as object },
  });
  return NextResponse.json(toClient(row));
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = parseInt((await params).id, 10);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  await prisma.departure.delete({ where: { id } }).catch(() => {});
  await prisma.auditLog.create({
    data: { actorEmail: user.email, action: "DELETE", departureId: id },
  });
  return NextResponse.json({ ok: true });
}
