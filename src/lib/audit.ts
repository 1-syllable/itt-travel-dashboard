import type { AuditLog, Departure, PrismaClient } from "@prisma/client";

type Tx = PrismaClient | Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

export async function writeAudit(
  db: Tx,
  opts: { actorEmail: string; action: string; row: Departure; message: string }
) {
  const { actorEmail, action, row, message } = opts;
  await db.auditLog.create({
    data: {
      actorEmail,
      action,
      departureId: row.id,
      detail: {
        departure: new Date(row.departureDate).toISOString().slice(0, 10),
        pkg: row.package,
        sector: row.sector,
        message,
      },
    },
  });
}

export function toAuditClient(a: AuditLog) {
  const d = (a.detail ?? {}) as Record<string, unknown>;
  return {
    id: a.id,
    timestamp: new Date(a.createdAt).toISOString(),
    actor: a.actorEmail,
    action: a.action,
    departure: String(d.departure ?? ""),
    pkg: String(d.pkg ?? ""),
    sector: String(d.sector ?? ""),
    details: String(d.message ?? ""),
  };
}
