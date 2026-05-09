// src/types/obsidianMemory.ts
//
// Stable data contract for the Obsidian → island bridge:
//
//   raw .md files (real or placeholder)
//     -> local converter (scripts/convertObsidianNotesToMemoryPack.ts)
//     -> ObsidianMemory[]
//     -> Obsidian Cottage building
//     -> agents read via summarizeObsidianMemoriesForAgent()
//     -> artifact card
//
// Sibling to IslandMemory (wellness/Kaggle pipeline). Same envelope, but
// Obsidian-specific metadata. Agents and UI must only read this neutral
// shape — never reach for the underlying .md text or filesystem details.

export type ObsidianNoteType =
  | "journal"
  | "goals"
  | "idea"
  | "reading"
  | "project";

export interface ObsidianMemoryMetadata {
  /** Path of the source note within the (real or placeholder) vault. */
  vaultPath: string;
  /** Coarse classification of the note for UI / agent hints. */
  noteType: ObsidianNoteType;
  /** ISO date the note was written (best effort; null if not derivable). */
  dateWritten: string | null;
  /** Length of the source note body in characters. */
  lengthChars: number;
  /** Optional inline tags (without the leading #). */
  tags?: string[];
  /** Optional related-note vault paths (Obsidian backlinks). */
  relatedNotes?: string[];
}

export interface ObsidianMemory {
  /** Stable id, derived from vaultPath. e.g. "obsidian-journal-2025-09-14". */
  id: string;
  /** Always "obsidian" so it groups with the Obsidian Cottage building. */
  buildingId: "obsidian";
  /** Always "notes" so the wellness/notes split is clean. */
  buildingType: "notes";
  /** Short human title — H1 of the note, falling back to filename. */
  title: string;
  /** 1-2 sentence agent-friendly summary of why this note matters. */
  summary: string;
  /** Where the data came from. "obsidian_export" today. */
  sourceType: "obsidian_export";
  /** Compact source-grounded note body an agent can read directly. */
  content: string;
  /** 1-5 lowercase hints used to nudge specialist agents. */
  agentHints: string[];
  /** Structured signals. */
  metadata: ObsidianMemoryMetadata;
}
