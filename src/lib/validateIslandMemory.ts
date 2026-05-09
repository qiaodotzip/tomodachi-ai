// src/lib/validateIslandMemory.ts
//
// Runtime validator for IslandMemory records. The bridge from the local
// converter to the app is only as strong as this gate — if a malformed row
// slips into a building, the wellness agent ends up grounded in nonsense.
//
// Behavior:
//   - require: id, buildingId, buildingType, title, summary, sourceType,
//     content, agentHints (array), metadata (object)
//   - allow: missing optional metadata fields (do not reject for those)
//   - constrain: energyLevel and riskLevel to "low" | "medium" | "high"
//     (null / undefined is fine for both)
//   - return reasons for invalid rows so the loader / converter can log them

import type {
  EnergyLevel,
  IslandMemory,
  IslandMemoryMetadata,
  RiskLevel,
} from "@/src/types/islandMemory";

export interface ValidationFailure {
  index: number;
  reasons: string[];
  raw: unknown;
}

export interface ValidationResult {
  valid: IslandMemory[];
  invalid: ValidationFailure[];
}

const ENERGY_VALUES: ReadonlyArray<EnergyLevel> = ["low", "medium", "high"];
const RISK_VALUES: ReadonlyArray<RiskLevel> = ["low", "medium", "high"];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkMetadata(
  metadata: unknown,
  reasons: string[]
): metadata is IslandMemoryMetadata {
  if (!isPlainObject(metadata)) {
    reasons.push("metadata is not an object");
    return false;
  }

  const energy = (metadata as { energyLevel?: unknown }).energyLevel;
  if (
    energy !== undefined &&
    energy !== null &&
    !ENERGY_VALUES.includes(energy as EnergyLevel)
  ) {
    reasons.push(
      `metadata.energyLevel must be "low" | "medium" | "high" | null, got ${JSON.stringify(energy)}`
    );
  }

  const risk = (metadata as { riskLevel?: unknown }).riskLevel;
  if (
    risk !== undefined &&
    risk !== null &&
    !RISK_VALUES.includes(risk as RiskLevel)
  ) {
    reasons.push(
      `metadata.riskLevel must be "low" | "medium" | "high" | null, got ${JSON.stringify(risk)}`
    );
  }

  return reasons.length === 0;
}

/**
 * Validate one candidate. Returns the typed record on success or a list of
 * human-readable reasons on failure.
 */
export function validateIslandMemory(
  candidate: unknown
): { ok: true; value: IslandMemory } | { ok: false; reasons: string[] } {
  const reasons: string[] = [];

  if (!isPlainObject(candidate)) {
    return { ok: false, reasons: ["record is not an object"] };
  }

  const requiredStringFields: ReadonlyArray<keyof IslandMemory> = [
    "id",
    "buildingId",
    "buildingType",
    "title",
    "summary",
    "sourceType",
    "content",
  ];
  for (const field of requiredStringFields) {
    const v = (candidate as Record<string, unknown>)[field];
    if (typeof v !== "string" || v.length === 0) {
      reasons.push(`${field} must be a non-empty string`);
    }
  }

  const hints = (candidate as { agentHints?: unknown }).agentHints;
  if (!Array.isArray(hints)) {
    reasons.push("agentHints must be an array");
  } else if (!hints.every((h) => typeof h === "string")) {
    reasons.push("agentHints must contain only strings");
  }

  // checkMetadata pushes its own reasons into the array.
  checkMetadata((candidate as { metadata?: unknown }).metadata, reasons);

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  return { ok: true, value: candidate as unknown as IslandMemory };
}

/**
 * Validate a batch. Invalid rows are collected (not thrown), so the app /
 * converter can keep running even if a single row is malformed.
 */
export function validateIslandMemoryBatch(
  candidates: unknown[]
): ValidationResult {
  const valid: IslandMemory[] = [];
  const invalid: ValidationFailure[] = [];

  candidates.forEach((raw, index) => {
    const result = validateIslandMemory(raw);
    if (result.ok) {
      valid.push(result.value);
    } else {
      invalid.push({ index, reasons: result.reasons, raw });
    }
  });

  return { valid, invalid };
}
