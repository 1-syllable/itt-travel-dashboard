/* Seeds the Departure table from prisma/seed-data.json (46 records). Idempotent:
   only runs when the table is empty, so re-deploys never duplicate rows. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Seed = {
  departureDate: string;
  returnDate: string | null;
  package: string;
  sector: string;
  flight: string;
  status: string;
  target: { E: number; B: number; FIT: number };
  achieved: { E: number; B: number; FIT: number };
};

async function main() {
  const existing = await prisma.departure.count();
  if (existing > 0) {
    console.log(`Departure table already has ${existing} rows \u2014 skipping seed.`);
    return;
  }
  const file = join(process.cwd(), "prisma", "seed-data.json");
  const records = JSON.parse(readFileSync(file, "utf-8")) as Seed[];
  const data = records.map((r) => ({
    departureDate: new Date(r.departureDate + "T00:00:00Z"),
    returnDate: r.returnDate ? new Date(r.returnDate + "T00:00:00Z") : null,
    package: r.package,
    sector: r.sector,
    flight: r.flight || "",
    status: r.status,
    targetE: r.target.E, targetB: r.target.B, targetFIT: r.target.FIT,
    achievedE: r.achieved.E, achievedB: r.achieved.B, achievedFIT: r.achieved.FIT,
  }));
  const res = await prisma.departure.createMany({ data });
  console.log(`Seeded ${res.count} departures.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
