// scripts/convertObsidianNotesToMemoryPack.ts
//
// Converter: Obsidian markdown vault (real or placeholder) → ObsidianMemory[] JSON.
//
// Mirrors scripts/convertDailyHabitsToIslandMemory.ts (Agent 3's wellness pipeline).
// The app reads only the validated JSON output. Raw markdown never reaches runtime
// app code.
//
// Inputs (in order of preference):
//   1. -f <path>           — directory of .md files (real Obsidian vault export, sanitized)
//   2. data/raw/obsidianPlaceholder.md
//                          — single hand-authored file with multiple notes delimited by
//                            `--- vault/<path>.md ---` separators
//
// Outputs:
//   data/generated/obsidianMemoryPack.full.json   — full converted set
//   src/data/obsidianMemoryPack.json              — small demo subset (~12 records)
//
// Usage:
//   npx tsx scripts/convertObsidianNotesToMemoryPack.ts
//   npx tsx scripts/convertObsidianNotesToMemoryPack.ts -f data/raw/myVault
//
// The script does not crash on a single bad row — invalid records are skipped
// and logged.

import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import {
  validateObsidianMemoryBatch,
  type ObsidianValidationFailure,
} from "../src/lib/validateObsidianMemory";
import type {
  ObsidianMemory,
  ObsidianNoteType,
} from "../src/types/obsidianMemory";

// ----- args ----------------------------------------------------------------

interface Args {
  folder: string | null;
  placeholderPath: string;
  fullOutPath: string;
  demoOutPath: string;
  demoLimit: number;
}

function parseArgs(argv: string[]): Args {
  let folder: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "-f" || argv[i] === "--folder") {
      folder = argv[i + 1] ?? null;
      i++;
    }
  }
  return {
    folder,
    placeholderPath: "data/raw/obsidianPlaceholder.md",
    fullOutPath: "data/generated/obsidianMemoryPack.full.json",
    demoOutPath: "src/data/obsidianMemoryPack.json",
    demoLimit: 12,
  };
}

// ----- raw-note types ------------------------------------------------------

interface RawNote {
  vaultPath: string; // relative path within the (real or placeholder) vault
  body: string; // full markdown body of this note
}

// ----- collectors ----------------------------------------------------------

/**
 * Read a real folder of .md files, returning each as a RawNote with a path
 * relative to the folder root.
 */
function collectFromFolder(root: string): RawNote[] {
  const out: RawNote[] = [];
  function walk(dir: string) {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (entry.toLowerCase().endsWith(".md")) {
        const rel = relative(root, full).split(sep).join("/");
        out.push({ vaultPath: rel, body: readFileSync(full, "utf8") });
      }
    }
  }
  walk(root);
  return out;
}

/**
 * Parse the placeholder single-file format: notes delimited by lines like
 * `--- vault/<path>.md ---`. Ignores leading content (HTML comment header).
 */
function collectFromPlaceholder(path: string): RawNote[] {
  const text = readFileSync(path, "utf8");
  // Remove a leading <!-- ... --> comment block if present, then split.
  const stripped = text.replace(/^\s*<!--[\s\S]*?-->\s*/, "");
  const lines = stripped.split(/\r?\n/);
  const out: RawNote[] = [];
  let currentPath: string | null = null;
  let currentBody: string[] = [];
  const sep = /^---\s*(vault\/[^\s]+\.md)\s*---\s*$/;
  for (const line of lines) {
    const m = line.match(sep);
    if (m) {
      if (currentPath !== null) {
        out.push({ vaultPath: currentPath, body: currentBody.join("\n").trim() });
      }
      currentPath = m[1];
      currentBody = [];
    } else if (currentPath !== null) {
      currentBody.push(line);
    }
    // lines before the first separator (e.g. comment, leading blank) are
    // dropped intentionally.
  }
  if (currentPath !== null) {
    out.push({ vaultPath: currentPath, body: currentBody.join("\n").trim() });
  }
  return out;
}

// ----- per-note transformations -------------------------------------------

const NOTE_TYPE_KEYWORDS: Record<ObsidianNoteType, RegExp> = {
  journal: /^vault\/journal\//,
  goals: /^vault\/goals\//,
  idea: /^vault\/ideas\//,
  reading: /^vault\/reading\//,
  project: /^vault\/projects?\//, // "projects" or "project"
};

function inferNoteType(vaultPath: string): ObsidianNoteType {
  for (const [type, rx] of Object.entries(NOTE_TYPE_KEYWORDS)) {
    if (rx.test(vaultPath)) return type as ObsidianNoteType;
  }
  // Default fallback — anything we can't classify becomes "idea".
  return "idea";
}

function deriveTitle(vaultPath: string, body: string): string {
  const h1 = body.match(/^\s*#\s+(.+)$/m);
  if (h1) return h1[1].trim();
  // Fallback: filename without .md.
  const base = vaultPath.split("/").pop() ?? vaultPath;
  return base.replace(/\.md$/i, "");
}

function deriveDateWritten(vaultPath: string, body: string): string | null {
  // First try filename: YYYY-MM-DD.md
  const fromName = vaultPath.match(/(\d{4}-\d{2}-\d{2})\.md$/);
  if (fromName) return fromName[1];
  // Then try first H1 with leading date "YYYY-MM-DD" or month name.
  const fromH1 = body.match(/^\s*#\s+(\d{4}-\d{2}-\d{2})/m);
  if (fromH1) return fromH1[1];
  return null;
}

function deriveTags(body: string): string[] {
  // Find #tag tokens (alphanumeric + dash, no slash). Dedupe.
  const set = new Set<string>();
  const rx = /(?:^|\s)#([a-z0-9][a-z0-9-]*)/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(body)) !== null) {
    set.add(m[1].toLowerCase());
  }
  return Array.from(set);
}

function makeId(vaultPath: string): string {
  // gym pipeline pattern: hyphenated, sanitized.
  return (
    "obsidian-" +
    vaultPath
      .replace(/^vault\//, "")
      .replace(/\.md$/i, "")
      .replace(/[^a-z0-9-]/gi, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
  );
}

function summarizeNote(noteType: ObsidianNoteType, body: string): string {
  // First ~180 chars of the first non-heading paragraph.
  const lines = body.split(/\r?\n/);
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith("#")) continue;
    if (t.startsWith("|")) continue; // skip table headers
    if (t.startsWith("- ")) continue; // skip lone bullet points
    return t.slice(0, 220);
  }
  // fallback: first non-empty line of any kind.
  const first = lines.find((l) => l.trim().length > 0)?.trim() ?? "";
  return first.slice(0, 220) || `${noteType} note (no readable summary)`;
}

function deriveAgentHints(
  noteType: ObsidianNoteType,
  vaultPath: string,
  body: string
): string[] {
  const hints = new Set<string>();
  hints.add(noteType === "journal" ? "journal reflection" : `${noteType} reference`);
  if (/protein|calorie|nutrition/i.test(body)) hints.add("nutrition pattern");
  if (/sleep|rest|tired|fatigue/i.test(body)) hints.add("sleep signal");
  if (/cardio|run|walk|steps?/i.test(body)) hints.add("movement pattern");
  if (/deadline|ship|submit/i.test(body)) hints.add("deadline pressure");
  if (/anxiety|burnout|crunch|rough/i.test(body)) hints.add("emotional check-in");
  if (/^vault\/goals\//.test(vaultPath)) hints.add("goal progress");
  if (/^vault\/projects?\//.test(vaultPath)) hints.add("project status");
  // Cap at 5 to match agent3.md's hint guidance.
  return Array.from(hints).slice(0, 5);
}

function rawToMemory(raw: RawNote): ObsidianMemory {
  const noteType = inferNoteType(raw.vaultPath);
  const title = deriveTitle(raw.vaultPath, raw.body);
  const dateWritten = deriveDateWritten(raw.vaultPath, raw.body);
  const tags = deriveTags(raw.body);
  return {
    id: makeId(raw.vaultPath),
    buildingId: "obsidian",
    buildingType: "notes",
    title,
    summary: summarizeNote(noteType, raw.body),
    sourceType: "obsidian_export",
    content: raw.body.trim(),
    agentHints: deriveAgentHints(noteType, raw.vaultPath, raw.body),
    metadata: {
      vaultPath: raw.vaultPath,
      noteType,
      dateWritten,
      lengthChars: raw.body.length,
      ...(tags.length > 0 ? { tags } : {}),
    },
  };
}

// ----- demo subset selection ----------------------------------------------

/**
 * Pick a demo subset that's:
 *   - balanced across noteTypes (so the agent sees journal + goals + ideas)
 *   - includes the highest-value records (the ones with protein/cardio/sleep
 *     specifics PROJECT.md line 54 calls for)
 *   - capped at `limit`
 *   - sorted by date ascending where possible (newest last so recency reads
 *     naturally in the prompt)
 */
function pickDemoSubset(
  records: ObsidianMemory[],
  limit: number
): ObsidianMemory[] {
  const KEY_HINTS = new Set([
    "nutrition pattern",
    "movement pattern",
    "sleep signal",
    "goal progress",
  ]);
  // Score: 2 if any key-hint match, 1 otherwise.
  const scored = records.map((r) => ({
    rec: r,
    score: r.agentHints.some((h) => KEY_HINTS.has(h)) ? 2 : 1,
  }));
  // Stable sort: score desc, then dateWritten asc (null dates go last in sort).
  scored.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    const da = a.rec.metadata.dateWritten ?? "9999-12-31";
    const db = b.rec.metadata.dateWritten ?? "9999-12-31";
    return da.localeCompare(db);
  });
  const picked = scored.slice(0, limit).map((s) => s.rec);
  // Re-sort the picked subset by date asc for prompt-friendly ordering.
  picked.sort((a, b) => {
    const da = a.metadata.dateWritten ?? "9999-12-31";
    const db = b.metadata.dateWritten ?? "9999-12-31";
    return da.localeCompare(db);
  });
  return picked;
}

// ----- main ----------------------------------------------------------------

function ensureParentDir(path: string) {
  const idx = path.lastIndexOf("/");
  if (idx <= 0) return;
  mkdirSync(path.slice(0, idx), { recursive: true });
}

function logInvalid(invalid: ObsidianValidationFailure[]) {
  if (invalid.length === 0) return;
  console.warn(`[obsidian] dropped ${invalid.length} invalid record(s):`);
  invalid.forEach((f) =>
    console.warn(`  #${f.index}: ${f.reasons.join("; ")}`)
  );
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  let raws: RawNote[];
  if (args.folder) {
    console.log(`[obsidian] reading folder: ${args.folder}`);
    raws = collectFromFolder(args.folder);
  } else {
    console.log(`[obsidian] reading placeholder: ${args.placeholderPath}`);
    raws = collectFromPlaceholder(args.placeholderPath);
  }
  console.log(`[obsidian] collected ${raws.length} raw note(s)`);

  const candidates = raws.map(rawToMemory);
  const { valid, invalid } = validateObsidianMemoryBatch(candidates);
  logInvalid(invalid);
  console.log(`[obsidian] validated: ${valid.length} valid / ${invalid.length} invalid`);

  // Sort full output by date ascending (consistent ordering for diffs).
  valid.sort((a, b) => {
    const da = a.metadata.dateWritten ?? "9999-12-31";
    const db = b.metadata.dateWritten ?? "9999-12-31";
    return da.localeCompare(db);
  });

  ensureParentDir(args.fullOutPath);
  ensureParentDir(args.demoOutPath);

  writeFileSync(args.fullOutPath, JSON.stringify(valid, null, 2) + "\n");
  console.log(`[obsidian] wrote ${args.fullOutPath} (${valid.length} records)`);

  const demo = pickDemoSubset(valid, args.demoLimit);
  writeFileSync(args.demoOutPath, JSON.stringify(demo, null, 2) + "\n");
  console.log(`[obsidian] wrote ${args.demoOutPath} (${demo.length} records, cap ${args.demoLimit})`);

  // Summary printout — one line per record so the operator can eyeball it.
  console.log("\n[obsidian] demo subset:");
  for (const r of demo) {
    console.log(
      `  - [${r.metadata.noteType.padEnd(7)}] ${r.metadata.dateWritten ?? "       "}  ${r.title}`
    );
  }
}

main();
