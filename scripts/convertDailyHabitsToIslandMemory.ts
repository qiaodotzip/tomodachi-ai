// scripts/convertDailyHabitsToIslandMemory.ts
//
// Local converter: Daily_Habit_Tracker.csv -> IslandMemory[].
//
// Run with: npx tsx scripts/convertDailyHabitsToIslandMemory.ts
//
// Reads a Kaggle-style daily habit CSV, derives wellness-app signals
// (energyLevel / riskLevel) using the simple transparent rules from the
// agent3 memory-pack spec, and writes two outputs:
//
//   data/generated/gymMemoryPack.full.json -- every valid row (~500)
//   src/data/gymMemoryPack.json            -- curated demo subset (~20)
//
// The runtime app loads the small `src/data/gymMemoryPack.json` only.
// Re-run this script when the CSV changes; output is fully deterministic.

import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";

import type {
  EnergyLevel,
  IslandMemory,
  RiskLevel,
} from "@/src/types/islandMemory";
import {
  validateIslandMemory,
  type ValidationFailure,
} from "@/src/lib/validateIslandMemory";

// ----- file locations -------------------------------------------------------

const PROJECT_ROOT = path.resolve(__dirname, "..");
const CSV_PATH = path.join(PROJECT_ROOT, "data", "raw", "Daily_Habit_Tracker.csv");
const FULL_OUT = path.join(
  PROJECT_ROOT,
  "data",
  "generated",
  "gymMemoryPack.full.json"
);
const APP_OUT = path.join(
  PROJECT_ROOT,
  "src",
  "data",
  "gymMemoryPack.json"
);
const APP_SUBSET_TARGET = 20;

// ----- raw CSV row shape ----------------------------------------------------

interface RawRow {
  User_ID?: string;
  Date?: string;
  Wake_Up_Time?: string;
  Sleep_Hours?: string;
  Steps?: string;
  Calories_Burned?: string;
  Water_Intake_ml?: string;
  Study_Hours?: string;
  Mood_Score?: string;
}

function toNumberOrNull(value: string | undefined): number | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function toStringOrNull(value: string | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function sanitizeIdPart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "-");
}

// ----- derivation rules (from agent3 memory-pack spec) ----------------------
//
// Energy (all conditions must hold for a tier; fall through to next):
//   high   = sleepHours >= 7 AND steps >= 8000 AND moodScore >= 7
//   medium = sleepHours >= 6 AND moodScore >= 5
//   low    = otherwise
//
// Risk (any condition triggers):
//   high   = sleepHours < 5 OR moodScore <= 3 OR waterIntakeMl < 1000
//   medium = sleepHours < 6 OR steps < 3000 OR moodScore <= 5
//   low    = otherwise
//
// These are app-level signals for gentle coaching, not medical labels.
// Missing values are treated as "not enough evidence to escalate" — they
// do NOT count toward any threshold.

function deriveEnergy(
  sleepHours: number | null,
  steps: number | null,
  moodScore: number | null
): EnergyLevel {
  const sleepOk7 = sleepHours !== null && sleepHours >= 7;
  const sleepOk6 = sleepHours !== null && sleepHours >= 6;
  const stepsOk = steps !== null && steps >= 8000;
  const moodOk7 = moodScore !== null && moodScore >= 7;
  const moodOk5 = moodScore !== null && moodScore >= 5;

  if (sleepOk7 && stepsOk && moodOk7) return "high";
  if (sleepOk6 && moodOk5) return "medium";
  return "low";
}

function deriveRisk(
  sleepHours: number | null,
  steps: number | null,
  waterIntakeMl: number | null,
  moodScore: number | null
): RiskLevel {
  const sleepHigh = sleepHours !== null && sleepHours < 5;
  const moodHigh = moodScore !== null && moodScore <= 3;
  const waterHigh = waterIntakeMl !== null && waterIntakeMl < 1000;
  if (sleepHigh || moodHigh || waterHigh) return "high";

  const sleepMed = sleepHours !== null && sleepHours < 6;
  const stepsMed = steps !== null && steps < 3000;
  const moodMed = moodScore !== null && moodScore <= 5;
  if (sleepMed || stepsMed || moodMed) return "medium";

  return "low";
}

// ----- title / summary / hints ---------------------------------------------

interface Signals {
  sleepHours: number | null;
  steps: number | null;
  caloriesBurned: number | null;
  waterIntakeMl: number | null;
  moodScore: number | null;
  studyHours: number | null;
  energy: EnergyLevel;
  risk: RiskLevel;
}

function pickTitle(s: Signals): string {
  // Strongest single-signal cues come first; fall back to energy×risk combos.
  if (s.waterIntakeMl !== null && s.waterIntakeMl < 1000) {
    return "Hydration check-in";
  }
  if (s.moodScore !== null && s.moodScore <= 3) {
    return "Low-energy recovery day";
  }
  if (s.steps !== null && s.steps >= 15000) {
    return "Strong activity day";
  }
  if (s.studyHours !== null && s.studyHours >= 6) {
    return "Study-focused day";
  }
  if (s.energy === "high" && s.risk === "low") {
    return "Balanced wellness day";
  }
  if (s.energy === "low" && s.risk === "high") {
    return "Gentle reset day";
  }
  if (s.energy === "low") {
    return "Low-energy day";
  }
  return "Steady day with check-in points";
}

function pickSummary(s: Signals): string {
  // Source-grounded, gentle, non-medical, short.
  const parts: string[] = [];

  if (s.sleepHours !== null) {
    if (s.sleepHours < 6) parts.push("limited sleep");
    else if (s.sleepHours >= 8) parts.push("long sleep");
    else parts.push("reasonable sleep");
  }

  if (s.steps !== null) {
    if (s.steps >= 12000) parts.push("strong movement");
    else if (s.steps < 3000) parts.push("low movement");
    else parts.push("moderate movement");
  }

  if (s.moodScore !== null) {
    if (s.moodScore >= 7) parts.push("a positive mood score");
    else if (s.moodScore <= 3) parts.push("a lower mood score");
    else parts.push("a middling mood score");
  }

  if (s.waterIntakeMl !== null && s.waterIntakeMl < 1000) {
    parts.push("low hydration");
  }

  const head = parts.length > 0
    ? `This day shows ${joinWithAnd(parts)}.`
    : "This day has limited data.";

  let tail: string;
  if (s.risk === "high") {
    tail =
      "A gentler plan with rest, hydration, and a short check-in may help.";
  } else if (s.energy === "high") {
    tail = "A good moment for habit reflection and positive reinforcement.";
  } else if (s.risk === "medium") {
    tail = "A small nudge on the weakest signal could shift the pattern.";
  } else {
    tail = "A steady baseline worth reinforcing.";
  }

  return `${head} ${tail}`;
}

function joinWithAnd(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function pickHints(s: Signals): string[] {
  const hints = new Set<string>();

  if (s.sleepHours !== null && s.sleepHours < 6) hints.add("sleep reflection");
  if (s.waterIntakeMl !== null && s.waterIntakeMl < 1500) {
    hints.add("hydration reminder");
  }
  if (s.steps !== null && s.steps >= 12000) hints.add("activity encouragement");
  if (s.steps !== null && s.steps < 3000) hints.add("movement nudge");
  if (s.moodScore !== null && s.moodScore <= 4) hints.add("gentle recovery");
  if (s.moodScore !== null && s.moodScore >= 7) hints.add("positive reinforcement");
  if (s.studyHours !== null && s.studyHours >= 5) hints.add("study balance");

  // Always include at least the staples so every memory has 2+ hints.
  hints.add("wellness check-in");
  hints.add("habit reflection");

  // Cap at 5 to match spec.
  return Array.from(hints).slice(0, 5);
}

function buildContent(s: Signals): string {
  const parts: string[] = [];
  if (s.sleepHours !== null) parts.push(`Sleep: ${s.sleepHours} hours`);
  if (s.steps !== null) parts.push(`Steps: ${s.steps}`);
  if (s.caloriesBurned !== null) parts.push(`Calories burned: ${s.caloriesBurned}`);
  if (s.waterIntakeMl !== null) parts.push(`Water intake: ${s.waterIntakeMl} ml`);
  if (s.moodScore !== null) parts.push(`Mood score: ${s.moodScore}`);
  if (s.studyHours !== null) parts.push(`Study hours: ${s.studyHours}`);
  return parts.length > 0 ? `${parts.join(". ")}.` : "No structured signals available for this day.";
}

// ----- row -> IslandMemory --------------------------------------------------

function rowToMemory(row: RawRow, sourceRowIndex: number): IslandMemory {
  const userId = toStringOrNull(row.User_ID);
  const date = toStringOrNull(row.Date);
  const wakeUpTime = toStringOrNull(row.Wake_Up_Time);
  const sleepHours = toNumberOrNull(row.Sleep_Hours);
  const steps = toNumberOrNull(row.Steps);
  const caloriesBurned = toNumberOrNull(row.Calories_Burned);
  const waterIntakeMl = toNumberOrNull(row.Water_Intake_ml);
  const moodScore = toNumberOrNull(row.Mood_Score);
  const studyHours = toNumberOrNull(row.Study_Hours);

  const energy = deriveEnergy(sleepHours, steps, moodScore);
  const risk = deriveRisk(sleepHours, steps, waterIntakeMl, moodScore);

  const signals: Signals = {
    sleepHours,
    steps,
    caloriesBurned,
    waterIntakeMl,
    moodScore,
    studyHours,
    energy,
    risk,
  };

  const id =
    userId && date
      ? `gym-user-${sanitizeIdPart(userId)}-${sanitizeIdPart(date)}`
      : `gym-row-${sourceRowIndex}`;

  return {
    id,
    buildingId: "gym",
    buildingType: "wellness",
    title: pickTitle(signals),
    summary: pickSummary(signals),
    sourceType: "daily_habit_tracker",
    content: buildContent(signals),
    agentHints: pickHints(signals),
    metadata: {
      userId,
      date,
      wakeUpTime,
      sleepHours,
      steps,
      caloriesBurned,
      waterIntakeMl,
      moodScore,
      studyHours,
      energyLevel: energy,
      riskLevel: risk,
      sourceRowIndex,
    },
  };
}

// ----- subset curation ------------------------------------------------------
//
// Pick a deterministic spread across all 9 (energy x risk) buckets. Take the
// first 2 rows from each non-empty bucket (in source order), then if we are
// still under target, take additional rows from the largest buckets.

function curateSubset(all: IslandMemory[], target: number): IslandMemory[] {
  const buckets = new Map<string, IslandMemory[]>();
  for (const m of all) {
    const key = `${m.metadata.energyLevel ?? "?"}|${m.metadata.riskLevel ?? "?"}`;
    const list = buckets.get(key) ?? [];
    list.push(m);
    buckets.set(key, list);
  }

  const picked: IslandMemory[] = [];
  const seen = new Set<string>();
  const PER_BUCKET_INITIAL = 2;

  // Sort bucket keys for stable output.
  const orderedKeys = Array.from(buckets.keys()).sort();

  for (const key of orderedKeys) {
    const bucket = buckets.get(key)!;
    for (let i = 0; i < Math.min(PER_BUCKET_INITIAL, bucket.length); i++) {
      const m = bucket[i];
      if (!seen.has(m.id)) {
        picked.push(m);
        seen.add(m.id);
      }
    }
  }

  if (picked.length < target) {
    // Fill from largest buckets until target is reached.
    const sortedByPopulation = orderedKeys
      .slice()
      .sort((a, b) => (buckets.get(b)!.length - buckets.get(a)!.length));

    let pass = PER_BUCKET_INITIAL;
    while (picked.length < target) {
      let progressed = false;
      for (const key of sortedByPopulation) {
        if (picked.length >= target) break;
        const bucket = buckets.get(key)!;
        if (pass < bucket.length) {
          const m = bucket[pass];
          if (!seen.has(m.id)) {
            picked.push(m);
            seen.add(m.id);
            progressed = true;
          }
        }
      }
      pass += 1;
      if (!progressed) break; // every bucket exhausted
    }
  }

  // Final stable order: by sourceRowIndex so output diff is readable.
  return picked.sort(
    (a, b) =>
      (a.metadata.sourceRowIndex ?? 0) - (b.metadata.sourceRowIndex ?? 0)
  );
}

// ----- main -----------------------------------------------------------------

function main(): void {
  if (!fs.existsSync(CSV_PATH)) {
    console.error(`[converter] CSV not found at ${CSV_PATH}`);
    process.exit(1);
  }

  const csv = fs.readFileSync(CSV_PATH, "utf8");
  const parsed = Papa.parse<RawRow>(csv, {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    console.warn(
      `[converter] CSV parsed with ${parsed.errors.length} warning(s); continuing.`
    );
  }

  const candidates: IslandMemory[] = [];
  parsed.data.forEach((row, i) => {
    candidates.push(rowToMemory(row, i));
  });

  // Validate every candidate; skip and log any that fail.
  const valid: IslandMemory[] = [];
  const invalid: ValidationFailure[] = [];
  candidates.forEach((c, i) => {
    const r = validateIslandMemory(c);
    if (r.ok) valid.push(r.value);
    else invalid.push({ index: i, reasons: r.reasons, raw: c });
  });

  invalid.forEach((f) => {
    console.warn(
      `[converter] dropped row #${f.index}: ${f.reasons.join("; ")}`
    );
  });

  // Subset for runtime app.
  const subset = curateSubset(valid, APP_SUBSET_TARGET);

  fs.mkdirSync(path.dirname(FULL_OUT), { recursive: true });
  fs.mkdirSync(path.dirname(APP_OUT), { recursive: true });
  fs.writeFileSync(FULL_OUT, JSON.stringify(valid, null, 2) + "\n", "utf8");
  fs.writeFileSync(APP_OUT, JSON.stringify(subset, null, 2) + "\n", "utf8");

  console.log(`[converter] read ${parsed.data.length} CSV rows`);
  console.log(`[converter] wrote ${valid.length} valid records -> ${path.relative(PROJECT_ROOT, FULL_OUT)}`);
  console.log(`[converter] wrote ${subset.length} curated records -> ${path.relative(PROJECT_ROOT, APP_OUT)}`);
  if (invalid.length > 0) {
    console.warn(`[converter] dropped ${invalid.length} invalid record(s) (see warnings above)`);
  }

  // Bucket coverage report so the demo subset's variety is visible.
  const counts = new Map<string, number>();
  for (const m of subset) {
    const key = `${m.metadata.energyLevel}/${m.metadata.riskLevel}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  console.log("[converter] subset coverage (energy/risk):");
  for (const key of Array.from(counts.keys()).sort()) {
    console.log(`           ${key.padEnd(14)} ${counts.get(key)}`);
  }
}

main();
