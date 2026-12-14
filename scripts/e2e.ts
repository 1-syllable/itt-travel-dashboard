/* End-to-end check of the data layer against the real DATABASE_URL.
   Exercises the same mapping/parse helpers the API uses. Cleans up its own [E2E] row. */
import { PrismaClient } from "@prisma/client";
import { parseBody, toClient } from "../src/lib/departures";

const prisma = new PrismaClient();
let pass = 0, fail = 0;
function check(name: string, cond: boolean) {
  console.log((cond ? "PASS" : "FAIL") + "  " + name);
  cond ? pass++ : fail++;
}

async function main() {
  // CREATE
  const data = parseBody({
    departure: "2099-01-01", ret: "2099-01-10", pkg: "12D10N",
    sector: "e2e-jeddah", flight: "mh", status: "CONFIRM",
    te: "30", tb: "0", tf: "0", ae: "12", ab: "0", af: "0",
  });
  const created = await prisma.departure.create({ data });
  check("create persists a row", !!created.id);
  check("sector upper-cased by parseBody", created.sector === "E2E-JEDDAH");

  // READ + client mapping
  const client = toClient(created);
  check("toClient maps date to YYYY-MM-DD", client.departure === "2099-01-01");
  check("toClient maps targets (te=30)", client.te === 30);
  const target = client.te + client.tb + client.tf;
  const achieved = client.ae + client.ab + client.af;
  check("achievement math (12/30 = 40%)", Math.round((achieved / target) * 100) === 40);

  // UPDATE
  const upd = await prisma.departure.update({
    where: { id: created.id },
    data: parseBody({ ...client, ae: "30" }),
  });
  check("update changes achieved to 30", upd.achievedE === 30);

  // audit rows
  await prisma.auditLog.create({ data: { actorEmail: "e2e@test", action: "CREATE", departureId: created.id } });
  const audits = await prisma.auditLog.count({ where: { departureId: created.id } });
  check("audit log writes", audits >= 1);

  // DELETE / cleanup
  await prisma.auditLog.deleteMany({ where: { departureId: created.id } });
  await prisma.departure.delete({ where: { id: created.id } });
  const gone = await prisma.departure.findUnique({ where: { id: created.id } });
  check("delete removes the row", gone === null);

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exit(1);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
