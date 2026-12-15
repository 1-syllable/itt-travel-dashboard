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

export type DeletedRow = ClientRow & {
  deletedAt: string;
  purgeAt: string;
  deletedBy: string;
};

const RECOVERY_MS = 72 * 60 * 60 * 1000; // 72 hours
export const RECOVERY_WINDOW_MS = RECOVERY_MS;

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

export function toDeletedClient(r: Departure): DeletedRow {
  const deletedAt = r.deletedAt ? new Date(r.deletedAt) : new Date();
  return {
    ...toClient(r),
    deletedAt: deletedAt.toISOString(),
    purgeAt: new Date(deletedAt.getTime() + RECOVERY_MS).toISOString(),
    deletedBy: r.deletedBy || "",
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

// Human-readable list of changed fields between two departure rows (for audit detail).
const FIELD_LABELS: Record<string, string> = {
  departureDate: "Departure", returnDate: "Return", package: "Package",
  sector: "Sector", flight: "Flight", status: "Status",
  targetE: "Target E", targetB: "Target B", targetFIT: "Target FIT",
  achievedE: "Achieved E", achievedB: "Achieved B", achievedFIT: "Achieved FIT",
};

function fieldStr(k: string, v: unknown): string {
  if (v === null || v === undefined) return "\u2014";
  if (v instanceof Date) return iso(v);
  return String(v);
}

export function describeChanges(
  prev: Record<string, unknown>,
  next: Record<string, unknown>
): string {
  const parts: string[] = [];
  for (const k of Object.keys(FIELD_LABELS)) {
    const a = prev[k] instanceof Date ? iso(prev[k] as Date) : prev[k];
    const b = next[k] instanceof Date ? iso(next[k] as Date) : next[k];
    if (String(a) !== String(b)) {
      parts.push(`${FIELD_LABELS[k]}: ${fieldStr(k, prev[k])} \u2192 ${fieldStr(k, next[k])}`);
    }
  }
  return parts.length ? parts.join("; ") : "Saved without field changes";
}
