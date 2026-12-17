import type { PlayerInput } from "./types";
import { DEFAULT_RULES } from "./rules";

export const PLAYER_COLUMNS = ["Name", "Base Price", "Position", "Preferred Foot", "Age", "Category"] as const;

function toNumber(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  const s = String(v).replace(/[,\s]/g, "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function str(v: unknown, max = 80): string {
  if (v === null || v === undefined) return "";
  return String(v).trim().slice(0, max);
}

export interface ValidationResult {
  value: PlayerInput;
  errors: string[];
}

/** Validates one player (from a form or a spreadsheet row). Shared by client preview and server. */
export function validatePlayer(raw: Record<string, unknown>): ValidationResult {
  const errors: string[] = [];
  const name = str(raw.name, 80);
  if (!name) errors.push("Name is required");

  const bp = toNumber(raw.base_price);
  if (bp === null) errors.push("Base Price is required");
  else if (Number.isNaN(bp) || bp < 0 || !Number.isInteger(bp)) errors.push("Base Price must be a whole number ≥ 0");
  else if (bp < DEFAULT_RULES.minBid) errors.push(`Base Price must be at least the minimum bid (${DEFAULT_RULES.minBid})`);
  else if (bp > 10_000_000) errors.push("Base Price is too large");

  const age = toNumber(raw.age);
  if (age !== null && (Number.isNaN(age) || !Number.isInteger(age) || age <= 0 || age >= 100)) {
    errors.push("Age must be a whole number between 1 and 99");
  }

  const position = str(raw.position, 40);
  if (!position) errors.push("Position is required");
  const category = str(raw.category, 40);
  if (!category) errors.push("Category is required");

  return {
    value: {
      name,
      base_price: bp !== null && !Number.isNaN(bp) ? bp : 0,
      position,
      preferred_foot: normalizeFoot(str(raw.preferred_foot, 20)),
      age: age !== null && !Number.isNaN(age) ? age : null,
      category,
    },
    errors,
  };
}

function normalizeFoot(v: string): string {
  const s = v.toLowerCase();
  if (s.startsWith("r")) return "Right";
  if (s.startsWith("l")) return "Left";
  if (s.startsWith("b")) return "Both";
  return v;
}
