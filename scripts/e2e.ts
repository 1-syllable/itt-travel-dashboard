/* End-to-end check of the data layer against the real DATABASE_URL.
   Exercises create / update / soft-delete / restore / purge + audit, exactly as the API does.
   Cleans up its own [E2E] rows. */
import { PrismaClient } from "@prisma/client";
import { parseBody, toClient, toDeletedClient, describeChanges, RECOVERY_WINDOW_MS } from "../src/lib/departures";
import { writeAudit, toAuditClient } from "../src/lib/audit";

const prisma = new PrismaClient();
let pass = 0, fail = 0;
function check(name: string, cond: boolean) {
  console.log((cond ? "PASS" : "FAIL") + "  " + name);
  if (cond) pass++; else fail++;
}

async function main() {
  const data = parseBody({ departure: "2099-01-01", ret: "2099-01-10", pkg: "12D10N",
    sector: "e2e-jeddah", flight: "mh", status: "CONFIRM", te: "30", tb: "0", tf: "0", ae: "12", ab: "0", af: "0" });
  const created = await prisma.departure.create({ data });
  await writeAudit(prisma, { actorEmail: "e2e@test", action: "ADDED", row: created, message: "New trip added" });
  check("create persists a row", !!created.id);
  check("sector upper-cased", created.sector === "E2E-JEDDAH");

  const client = toClient(created);
  check("toClient date YYYY-MM-DD", client.departure === "2099-01-01");
  check("achievement math 12/30=40%", Math.round((client.ae / client.te) * 100) === 40);

  const newData = parseBody({ ...client, ae: "30", sector: "e2e-madinah" });
  const msg = describeChanges(created as unknown as Record<string, unknown>, newData as unknown as Record<string, unknown>);
  check("describeChanges lists Achieved E + Sector", /Achieved E/.test(msg) && /Sector/.test(msg));
  const updated = await prisma.departure.update({ where: { id: created.id }, data: newData });
  await writeAudit(prisma, { actorEmail: "e2e@test", action: "UPDATED", row: updated, message: msg });
  check("update applied (ae=30)", updated.achievedE === 30);

  const soft = await prisma.departure.update({ where: { id: created.id }, data: { deletedAt: new Date(), deletedBy: "e2e@test" } });
  await writeAudit(prisma, { actorEmail: "e2e@test", action: "REMOVED", row: soft, message: "Moved to Deleted Trips" });
  const activeIds = (await prisma.departure.findMany({ where: { deletedAt: null }, select: { id: true } })).map(r => r.id);
  check("soft-deleted row excluded from active list", !activeIds.includes(created.id));

  const del = toDeletedClient(soft);
  check("toDeletedClient purgeAt = deletedAt + 72h", Math.abs((Date.parse(del.purgeAt) - Date.parse(del.deletedAt)) - RECOVERY_WINDOW_MS) < 1000);
  check("deletedBy recorded", del.deletedBy === "e2e@test");

  const restored = await prisma.departure.update({ where: { id: created.id }, data: { deletedAt: null, deletedBy: null } });
  await writeAudit(prisma, { actorEmail: "e2e@test", action: "RESTORED", row: restored, message: "Restored" });
  const activeIds2 = (await prisma.departure.findMany({ where: { deletedAt: null }, select: { id: true } })).map(r => r.id);
  check("restore returns row to active list", activeIds2.includes(created.id));

  const old = new Date(Date.now() - (RECOVERY_WINDOW_MS + 3600000));
  await prisma.departure.update({ where: { id: created.id }, data: { deletedAt: old, deletedBy: "e2e@test" } });
  const cutoff = new Date(Date.now() - RECOVERY_WINDOW_MS);
  const expired = await prisma.departure.findMany({ where: { deletedAt: { not: null, lt: cutoff } } });
  check("expired trip detected past 72h cutoff", expired.some(r => r.id === created.id));

  const audits = await prisma.auditLog.findMany({ where: { departureId: created.id }, orderBy: { createdAt: "desc" } });
  const mapped = audits.map(toAuditClient);
  check("audit entries recorded (>=4)", audits.length >= 4);
  check("toAuditClient exposes actor/action/details", !!mapped[0].actor && !!mapped[0].action && typeof mapped[0].details === "string");

  await prisma.auditLog.deleteMany({ where: { departureId: created.id } });
  await prisma.departure.delete({ where: { id: created.id } });
  check("cleanup removed the row", (await prisma.departure.findUnique({ where: { id: created.id } })) === null);

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
