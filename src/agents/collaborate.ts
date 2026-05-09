// src/agents/collaborate.ts
//
// Three-turn collaboration chain + synthesis. The headline demo path:
//
//   Turn 1: main agent opens (chat completion, no tools)
//   Turn 2: specialist responds (runSpecialistAgent — tool loop)
//   Turn 3: main agent closes (chat completion, no tools)
//   Synthesis: artifact maker prompt with full transcript → markdown artifact
//
// Like agentLoop.ts, this module is store-free and callback-driven. The
// caller (state.ts's runCollaboration action, or a debug page) receives
// events as each turn completes and decides what to dispatch into the
// Zustand feed/bubbles/artifacts.
//
// Per PROJECT.md: stream the conversation turns (interpret as: dispatch
// each turn's events as soon as that turn finishes — no SSE), do NOT
// stream the synthesis call. Final artifact = "Markdown, sectioned,
// specific to what was discussed" (PROJECT.md line 50).

import {
  buildMainAgentSystemPrompt,
  buildTurn1Prompt,
  buildTurn2Prompt,
  buildTurn3Prompt,
  buildSynthesisPrompt,
  SYNTHESIS_SYSTEM_PROMPT,
  type MainAgentContext,
  type SpecialistAgentContext,
  type BuildingContext,
} from "@/src/agents/prompts";
import { runSpecialistAgent } from "@/src/agents/agentLoop";

// ----- public types ---------------------------------------------------------

export interface CollaborateArgs {
  main: MainAgentContext;
  specialist: SpecialistAgentContext;
  /** Buildings the specialist can read via tools. */
  buildings: BuildingContext[];
  buildingName: string;
  artifactGoal: string;
  onEvent?: (e: CollaborateEvent) => void;
  /** Optional /api/chat override for tsx tests. */
  endpoint?: string;
}

export type CollaborateEvent =
  | { type: "turn_start"; turn: 1 | 2 | 3 | "synthesis"; message: string }
  | { type: "agent_message"; agent: "main" | "specialist"; text: string }
  | { type: "tool_call"; name: string; args: Record<string, unknown> }
  | { type: "tool_result"; name: string; result: string }
  | { type: "artifact"; title: string; markdown: string }
  | { type: "error"; message: string };

export interface CollaborateResult {
  turn1: string | null;
  turn2: string | null;
  turn3: string | null;
  artifact: { title: string; markdown: string } | null;
}

// ----- helpers (exported for state.ts to reuse) -----------------------------

export interface PostChatRequest {
  systemPrompt?: string;
  userMessage?: string;
}

// TODO: extract shared chatClient — mild duplication with agentLoop.ts.
export async function postChat(
  endpoint: string,
  req: PostChatRequest
): Promise<string> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`/api/chat ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    content?: string;
    error?: { code: string; message: string };
  };
  if (data.error) {
    throw new Error(`/api/chat error ${data.error.code}: ${data.error.message}`);
  }
  return data.content ?? "";
}

export function extractTitle(markdown: string, fallbackGoal: string): string {
  const firstLine = markdown.trim().split("\n")[0] ?? "";
  const m = firstLine.match(/^#\s+(.+)$/);
  if (m) return m[1].trim();
  return fallbackGoal || "Artifact";
}

// ----- main entry point -----------------------------------------------------

export async function runCollaboration(
  args: CollaborateArgs
): Promise<CollaborateResult> {
  const endpoint = args.endpoint ?? "/api/chat";
  const emit = args.onEvent ?? (() => {});

  let turn1: string | null = null;
  let turn2: string | null = null;
  let turn3: string | null = null;
  let artifact: { title: string; markdown: string } | null = null;

  try {
    // ----- Turn 1: main agent opens -----
    emit({
      type: "turn_start",
      turn: 1,
      message: `${args.main.name} is opening the conversation`,
    });
    const sysMain = buildMainAgentSystemPrompt(args.main);
    turn1 = await postChat(endpoint, {
      systemPrompt: sysMain,
      userMessage: buildTurn1Prompt(
        args.specialist.occupationLabel,
        args.buildingName,
        args.artifactGoal
      ),
    });
    emit({ type: "agent_message", agent: "main", text: turn1 });

    // ----- Turn 2: specialist tool loop -----
    emit({
      type: "turn_start",
      turn: 2,
      message: `${args.specialist.occupationLabel} is preparing`,
    });
    const turn2Prompt = buildTurn2Prompt(
      args.main.name,
      args.buildingName,
      args.artifactGoal,
      turn1
    );
    const loopResult = await runSpecialistAgent({
      specialist: args.specialist,
      buildings: args.buildings,
      userMessage: turn2Prompt,
      endpoint,
      onEvent: (e) => {
        if (e.type === "tool_call") {
          emit({ type: "tool_call", name: e.name, args: e.args });
        } else if (e.type === "tool_result") {
          emit({ type: "tool_result", name: e.name, result: e.result });
        }
      },
    });
    if (!loopResult.finalResponse) {
      emit({
        type: "error",
        message: "Specialist did not produce a response within MAX_AGENT_STEPS.",
      });
      return { turn1, turn2: null, turn3: null, artifact: null };
    }
    turn2 = loopResult.finalResponse;
    emit({ type: "agent_message", agent: "specialist", text: turn2 });

    // ----- Turn 3: main agent closes -----
    emit({
      type: "turn_start",
      turn: 3,
      message: `${args.main.name} is wrapping up`,
    });
    turn3 = await postChat(endpoint, {
      systemPrompt: sysMain,
      userMessage: buildTurn3Prompt(turn2),
    });
    emit({ type: "agent_message", agent: "main", text: turn3 });

    // ----- Synthesis (markdown) -----
    emit({
      type: "turn_start",
      turn: "synthesis",
      message: "They're putting it together…",
    });
    const md = await postChat(endpoint, {
      systemPrompt: SYNTHESIS_SYSTEM_PROMPT,
      userMessage: buildSynthesisPrompt(
        args.main.name,
        args.specialist.occupationLabel,
        args.artifactGoal,
        turn1,
        turn2,
        turn3
      ),
    });
    const title = extractTitle(md, args.artifactGoal);
    artifact = { title, markdown: md };
    emit({ type: "artifact", title, markdown: md });

    return { turn1, turn2, turn3, artifact };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    emit({ type: "error", message });
    return { turn1, turn2, turn3, artifact };
  }
}
