// src/lib/validateObsidianMemory.ts
//
// Runtime validator for ObsidianMemory records. Mirrors validateIslandMemory.ts
// so the Obsidian pipeline is symmetric to the wellness one. If a malformed
// row slips through, agents would consume garbage; the validator enforces
// the contract at load time and logs reasons for skipped rows.

import type {
  ObsidianMemory,
  ObsidianMemoryMetadata,
  ObsidianNoteType,
} from "@/src/types/obsidianMemory";

export interface ObsidianValidationFailure {
  index: number;
  reasons: string[];
  raw: unknown;
}

export interface ObsidianValidationResult {
  valid: ObsidianMemory[];
  invalid: ObsidianValidationFailure[];
}

const NOTE_TYPES: ReadonlyArray<ObsidianNoteType> = [
  "journal",
  "goals",
  "idea",
  "reading",
  "project",
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkMetadata(
  metadata: unknown,
  reasons: string[]
): metadata is ObsidianMemoryMetadata {
  if (!isPlainObject(metadata)) {
    reasons.push("metadata is not an object");
    return false;
  }

  if (
    typeof (metadata as { vaultPath?: unknown }).vaultPath !== "string" ||
    !((metadata as { vaultPath: string }).vaultPath.length > 0)
  ) {
    reasons.push("metadata.vaultPath must be a non-empty string");
  }

  const noteType = (metadata as { noteType?: unknown }).noteType;
  if (typeof noteType !== "string" || !NOTE_TYPES.includes(noteType as ObsidianNoteType)) {
    reasons.push(
      `metadata.noteType must be one of ${NOTE_TYPES.join(" | ")}, got ${JSON.stringify(noteType)}`
    );
  }

  const dateWritten = (metadata as { dateWritten?: unknown }).dateWritten;
  if (
    dateWritten !== null &&
    !(typeof dateWritten === "string" && dateWritten.length > 0)
  ) {
    reasons.push("metadata.dateWritten must be a non-empty string or null");
  }

  const lengthChars = (metadata as { lengthChars?: unknown }).lengthChars;
  if (typeof lengthChars !== "number" || !Number.isFinite(lengthChars) || lengthChars < 0) {
    reasons.push("metadata.lengthChars must be a non-negative number");
  }

  // tags + relatedNotes are optional. If present, must be string arrays.
  const tags = (metadata as { tags?: unknown }).tags;
  if (tags !== undefined) {
    if (!Array.isArray(tags) || !tags.every((t) => typeof t === "string")) {
      reasons.push("metadata.tags must be an array of strings if provided");
    }
  }
  const relatedNotes = (metadata as { relatedNotes?: unknown }).relatedNotes;
  if (relatedNotes !== undefined) {
    if (
      !Array.isArray(relatedNotes) ||
      !relatedNotes.every((n) => typeof n === "string")
    ) {
      reasons.push("metadata.relatedNotes must be an array of strings if provided");
    }
  }

  return reasons.length === 0;
}

export function validateObsidianMemory(
  candidate: unknown
): { ok: true; value: ObsidianMemory } | { ok: false; reasons: string[] } {
  const reasons: string[] = [];

  if (!isPlainObject(candidate)) {
    return { ok: false, reasons: ["record is not an object"] };
  }

  const requiredStringFields: ReadonlyArray<keyof ObsidianMemory> = [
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

  // Tighten the discriminators.
  const buildingId = (candidate as { buildingId?: unknown }).buildingId;
  if (buildingId !== "obsidian") {
    reasons.push(`buildingId must be "obsidian", got ${JSON.stringify(buildingId)}`);
  }
  const buildingType = (candidate as { buildingType?: unknown }).buildingType;
  if (buildingType !== "notes") {
    reasons.push(`buildingType must be "notes", got ${JSON.stringify(buildingType)}`);
  }
  const sourceType = (candidate as { sourceType?: unknown }).sourceType;
  if (sourceType !== "obsidian_export") {
    reasons.push(
      `sourceType must be "obsidian_export", got ${JSON.stringify(sourceType)}`
    );
  }

  const hints = (candidate as { agentHints?: unknown }).agentHints;
  if (!Array.isArray(hints)) {
    reasons.push("agentHints must be an array");
  } else if (!hints.every((h) => typeof h === "string")) {
    reasons.push("agentHints must contain only strings");
  }

  checkMetadata((candidate as { metadata?: unknown }).metadata, reasons);

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }
  return { ok: true, value: candidate as unknown as ObsidianMemory };
}

export function validateObsidianMemoryBatch(
  candidates: unknown[]
): ObsidianValidationResult {
  const valid: ObsidianMemory[] = [];
  const invalid: ObsidianValidationFailure[] = [];

  candidates.forEach((raw, index) => {
    const result = validateObsidianMemory(raw);
    if (result.ok) {
      valid.push(result.value);
    } else {
      invalid.push({ index, reasons: result.reasons, raw });
    }
  });

  return { valid, invalid };
}
