// src/agents/gameEvent.ts
//
// Game events: occasional overheard banter between the user-NPC (main agent)
// and the invited specialist. Outputs a 4-turn dialogue + a topic the user
// can choose to turn into an artifact, OR a 2-turn "scold" continuation if
// the user tells them off.
//
// Like collaborate.ts and discussion.ts, this module is store-free and
// callback/Promise-driven. The Zustand store wires it into the UI.

import {
  GAME_EVENT_SYSTEM_PROMPT,
  SCOLD_RESPONSE_SYSTEM_PROMPT,
  buildGameEventPrompt,
  buildScoldResponsePrompt,
  type BuildingContext,
} from "@/src/agents/prompts";
import { postChat } from "@/src/agents/collaborate";

// ----- public types ---------------------------------------------------------

export type GameEventSpeaker = "main" | "specialist";

export interface GameEventLine {
  speaker: GameEventSpeaker;
  text: string;
}

export interface GameEventGenerated {
  /** Short artifact-goal phrasing — used if the user picks "make_artifact". */
  topic: string;
  /** 4 lines: main, specialist, main, specialist. */
  dialogue: GameEventLine[];
}

export interface GameEventGenArgs {
  userName: string;
  specialistOccupationLabel: string;
  building: BuildingContext;
  mainPersonalityProse: string;
  specialistPersonalityProse: string;
  endpoint?: string;
}

export interface ScoldGenArgs {
  userName: string;
  specialistOccupationLabel: string;
  buildingName: string;
  priorDialogue: GameEventLine[];
  endpoint?: string;
}

// ----- helpers --------------------------------------------------------------

/** Strip ``` fences if the model added them despite "JSON only" instructions. */
function stripCodeFences(s: string): string {
  const trimmed = s.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i;
  const m = trimmed.match(fence);
  return m ? m[1].trim() : trimmed;
}

function isLineList(v: unknown): v is GameEventLine[] {
  if (!Array.isArray(v)) return false;
  return v.every(
    (item) =>
      item &&
      typeof item === "object" &&
      typeof (item as { speaker?: unknown }).speaker === "string" &&
      ((item as { speaker: string }).speaker === "main" ||
        (item as { speaker: string }).speaker === "specialist") &&
      typeof (item as { text?: unknown }).text === "string"
  );
}

function dialogueToText(lines: GameEventLine[], userName: string, specialistLabel: string): string {
  return lines
    .map((l) => `${l.speaker === "main" ? userName : specialistLabel}: ${l.text}`)
    .join("\n");
}

// ----- main entry points ----------------------------------------------------

export async function generateGameEvent(
  args: GameEventGenArgs
): Promise<GameEventGenerated> {
  const endpoint = args.endpoint ?? "/api/chat";
  const buildingContents = args.building.contents ?? args.building.summary;

  const raw = await postChat(endpoint, {
    systemPrompt: GAME_EVENT_SYSTEM_PROMPT,
    userMessage: buildGameEventPrompt(
      args.userName,
      args.specialistOccupationLabel,
      args.building.name,
      buildingContents,
      args.mainPersonalityProse,
      args.specialistPersonalityProse
    ),
  });

  const cleaned = stripCodeFences(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Game event JSON parse failed: ${msg}. Raw start: ${cleaned.slice(0, 120)}`);
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof (parsed as { topic?: unknown }).topic !== "string" ||
    !isLineList((parsed as { dialogue?: unknown }).dialogue)
  ) {
    throw new Error(
      `Game event JSON shape invalid. Expected {topic, dialogue:[{speaker,text}]}. Got: ${cleaned.slice(0, 200)}`
    );
  }

  const topic = (parsed as { topic: string }).topic.trim();
  const dialogue = (parsed as { dialogue: GameEventLine[] }).dialogue;

  if (dialogue.length < 2) {
    throw new Error(`Game event dialogue too short: ${dialogue.length} lines`);
  }

  return { topic, dialogue };
}

export async function generateScoldResponse(
  args: ScoldGenArgs
): Promise<GameEventLine[]> {
  const endpoint = args.endpoint ?? "/api/chat";
  const priorText = dialogueToText(
    args.priorDialogue,
    args.userName,
    args.specialistOccupationLabel
  );

  const raw = await postChat(endpoint, {
    systemPrompt: SCOLD_RESPONSE_SYSTEM_PROMPT,
    userMessage: buildScoldResponsePrompt(
      args.userName,
      args.specialistOccupationLabel,
      args.buildingName,
      priorText
    ),
  });

  const cleaned = stripCodeFences(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Scold response JSON parse failed: ${msg}. Raw start: ${cleaned.slice(0, 120)}`);
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    !isLineList((parsed as { dialogue?: unknown }).dialogue)
  ) {
    throw new Error(`Scold response JSON shape invalid: ${cleaned.slice(0, 200)}`);
  }

  return (parsed as { dialogue: GameEventLine[] }).dialogue;
}
