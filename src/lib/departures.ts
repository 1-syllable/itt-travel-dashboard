// Maps between the Prisma row and the exact shape the ported dashboard client expects.
import type { Departure } from "@prisma/client";

export type ClientRow = {
  id: number;
  departure: string;
  ret: string;
  pkg: string;
  sector: string;
  flight: string;
  status: string;
  te: number; tb: number; tf: number;
  ae: number; ab: number; af: number;
};

const iso = (d: Date) => new Date(d).toISOString().slice(0, 10);

export function toClient(r: Departure): ClientRow {
  return {
    id: r.id,
    departure: iso(r.departureDate),
    ret: r.returnDate ? iso(r.returnDate) : "",
    pkg: r.package,
    sector: r.sector,
    flight: r.flight,
    status: r.status,
    te: r.targetE, tb: r.targetB, tf: r.targetFIT,
    ae: r.achievedE, ab: r.achievedB, af: r.achievedFIT,
  };
}

const VALID_STATUS = ["CONFIRM", "DUMMY", "DRAFT"];

export function parseBody(b: Record<string, unknown>) {
  const dep = String(b.departure ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dep)) {
    throw new Error("A valid departure date is required.");
  }
  const ret = String(b.ret ?? "").trim();
  if (ret && !/^\d{4}-\d{2}-\d{2}$/.test(ret)) {
    throw new Error("Return date must be YYYY-MM-DD.");
  }
  const n = (v: unknown) => {
    const x = parseInt(String(v), 10);
    return Number.isFinite(x) && x > 0 ? x : 0;
  };
  const status = String(b.status ?? "");
  return {
    departureDate: new Date(dep + "T00:00:00Z"),
    returnDate: ret ? new Date(ret + "T00:00:00Z") : null,
    package: String(b.pkg ?? "").trim() || "12D10N",
    sector: String(b.sector ?? "").trim().toUpperCase() || "TBD",
    flight: String(b.flight ?? "").trim().toUpperCase(),
    status: VALID_STATUS.includes(status) ? status : "CONFIRM",
    targetE: n(b.te), targetB: n(b.tb), targetFIT: n(b.tf),
    achievedE: n(b.ae), achievedB: n(b.ab), achievedFIT: n(b.af),
  };
}
