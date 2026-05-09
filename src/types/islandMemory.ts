// src/types/islandMemory.ts
//
// Stable data contract for the bridge:
//
//   raw source (Kaggle CSV today, mock JSON later)
//     -> local converter script
//     -> IslandMemory
//     -> building (e.g. Gym / Wellness Hut)
//     -> wellness coach agent
//     -> artifact card
//
// The rest of the app must only ever read this neutral shape. Agents and UI
// must never reach for source-specific column names like Sleep_Hours or
// Mood_Score — those values live (normalized) inside `metadata` and are
// optional. When a different source ships, we swap the converter, not the
// contract.

export type EnergyLevel = "low" | "medium" | "high";
export type RiskLevel = "low" | "medium" | "high";

export interface IslandMemoryMetadata {
  userId?: string | null;
  date?: string | null;
  wakeUpTime?: string | null;

  sleepHours?: number | null;
  steps?: number | null;
  caloriesBurned?: number | null;
  waterIntakeMl?: number | null;
  /** 1-10 in the current Kaggle source. Treat as a relative signal, not a clinical metric. */
  moodScore?: number | null;
  studyHours?: number | null;

  energyLevel?: EnergyLevel | null;
  riskLevel?: RiskLevel | null;

  /** 0-based index of the row in the original source file. Useful for traceback. */
  sourceRowIndex?: number;
}

export interface IslandMemory {
  /** Stable id, e.g. "gym-user-U001-2025-09-17". Required so memories can be deduped/keyed. */
  id: string;
  /** Short lowercase id of the destination building. "gym" today; other ids later. */
  buildingId: "gym" | (string & {});
  /** Building category. "wellness" today; "calendar" / "mail" / "notes" later. */
  buildingType: "wellness" | (string & {});
  /** Short human title (<= ~10 words). */
  title: string;
  /** One or two clear sentences describing why this memory matters. */
  summary: string;
  /** Where this row came from. "daily_habit_tracker" today. */
  sourceType: "daily_habit_tracker" | (string & {});
  /** Compact source-grounded description an agent can read directly. */
  content: string;
  /** 2-5 lowercase hints used to nudge specialist agents. */
  agentHints: string[];
  /** Optional structured signals. Agents must treat all fields as nullable. */
  metadata: IslandMemoryMetadata;
}
