// src/agents/discussion.ts
//
// Tightened variant of runCollaboration. Same 3-turn + synthesis arc, but:
//   1. Specialist's Turn 2 prompt pre-loads the meeting building's contents
//      so the artifact is always grounded in that building, even if the
//      specialist never calls read_building.
//   2. Main agent's Turn 3 prompt is told which buildings the specialist
//      actually consulted, so the closing reaction can react to that.
//   3. Salvage fallback: if the specialist exhausts MAX_AGENT_STEPS without
//      calling finish, we recover the last assistant text from the transcript
//      or do one extra non-tool call instead of erroring out.
//
// Lives alongside runCollaboration (collaborate.ts) — the existing function
// is left untouched so the scripted-tutorial demo arc is unaffected.

import {
  buildMainAgentSystemPrompt,
  buildSpecialistAgentSystemPrompt,
  buildTurn1Prompt,
  buildGroundedTurn2Prompt,
  buildGroundedTurn3Prompt,
  buildSynthesisPrompt,
  SYNTHESIS_SYSTEM_PROMPT,
  type BuildingContext,
} from "@/src/agents/prompts";
import { runSpecialistAgent } from "@/src/agents/agentLoop";
import {
  postChat,
  extractTitle,
  type CollaborateArgs,
  type CollaborateEvent,
  type CollaborateResult,
} from "@/src/agents/collaborate";

// Re-export so callers can import everything they need from one module.
export type { CollaborateArgs, CollaborateEvent, CollaborateResult };

// Match the same fuzzy resolver used inside agentLoop's read_building tool.
function resolveMeetingBuilding(
  buildings: BuildingContext[],
  name: string
): BuildingContext | null {
  const q = name.toLowerCase().trim();
  if (!q) return null;
  let target = buildings.find((b) => b.name.toLowerCase() === q);
  if (!target) target = buildings.find((b) => b.name.toLowerCase().includes(q));
  if (!target && q.length >= 4) {
    target = buildings.find((b) =>
      (b.summary ?? "").toLowerCase().includes(q)
    );
  }
  return target ?? null;
}

function lastAssistantText(
  transcript: { role: string; content?: unknown }[]
): string | null {
  for (let i = transcript.length - 1; i >= 0; i--) {
    const m = transcript[i];
    if (m.role === "assistant") {
      const c = typeof m.content === "string" ? m.content.trim() : "";
      if (c.length > 0) return c;
    }
  }
  return null;
}

export async function runDiscussion(
  args: CollaborateArgs
): Promise<CollaborateResult> {
  const endpoint = args.endpoint ?? "/api/chat";
  const emit = args.onEvent ?? (() => {});

  let turn1: string | null = null;
  let turn2: string | null = null;
  let turn3: string | null = null;
  let artifact: { title: string; markdown: string } | null = null;

  try {
    // Resolve the meeting building so we can pre-load its contents into
    // Turn 2. If we can't find it, bail loudly — generic answers are worse
    // than a clear error.
    const meeting = resolveMeetingBuilding(args.buildings, args.buildingName);
    if (!meeting) {
      emit({
        type: "error",
        message: `Discussion: meeting building "${args.buildingName}" not found. Available: ${args.buildings.map((b) => b.name).join(", ")}`,
      });
      return { turn1, turn2, turn3, artifact };
    }
    const meetingContents = meeting.contents ?? meeting.summary;

    // ----- Turn 1: main agent opens (unchanged) -----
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
        meeting.name,
        args.artifactGoal
      ),
    });
    emit({ type: "agent_message", agent: "main", text: turn1 });

    // ----- Turn 2: specialist tool loop, with the meeting building pre-loaded -----
    emit({
      type: "turn_start",
      turn: 2,
      message: `${args.specialist.occupationLabel} is preparing`,
    });
    const turn2Prompt = buildGroundedTurn2Prompt(
      args.main.name,
      meeting.name,
      meetingContents,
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

    // The meeting building was pre-loaded inline, so it counts as "consulted"
    // for the purpose of telling the main agent in Turn 3.
    const buildingsConsulted = Array.from(
      new Set([meeting.name, ...loopResult.buildingsRead])
    );

    // Salvage: prefer the specialist's finish() output, otherwise the last
    // assistant text in the transcript, otherwise one extra non-tool call.
    if (loopResult.finalResponse && loopResult.finalResponse.trim().length > 0) {
      turn2 = loopResult.finalResponse;
    } else {
      const fromTranscript = lastAssistantText(
        loopResult.transcript as { role: string; content?: unknown }[]
      );
      if (fromTranscript) {
        turn2 = fromTranscript;
        emit({
          type: "tool_result",
          name: "salvage",
          result:
            "(specialist did not call finish; recovered last assistant message from the transcript)",
        });
      } else {
        try {
          const recovered = await postChat(endpoint, {
            systemPrompt: buildSpecialistAgentSystemPrompt(args.specialist),
            userMessage: `Time's up — write your final response now in 3-4 sentences. The user is meeting you at the ${meeting.name} to work on: ${args.artifactGoal}.

Here's the ${meeting.name}:
---
${meetingContents}
---

The user just said:
"${turn1}"

No tools, no preamble. Write the response you would have called finish with — acknowledge specifics, name your approach, end with one focused question or proposed next step.`,
          });
          if (recovered && recovered.trim().length > 0) {
            turn2 = recovered.trim();
            emit({
              type: "tool_result",
              name: "salvage",
              result:
                "(specialist did not call finish; salvaged via one no-tools follow-up)",
            });
          }
        } catch (e) {
          const m = e instanceof Error ? e.message : String(e);
          emit({ type: "error", message: `Salvage call failed: ${m}` });
        }
      }
    }

    if (!turn2) {
      emit({
        type: "error",
        message: "Specialist did not produce a response and salvage failed.",
      });
      return { turn1, turn2: null, turn3: null, artifact: null };
    }
    emit({ type: "agent_message", agent: "specialist", text: turn2 });

    // ----- Turn 3: main agent closes, told what specialist consulted -----
    emit({
      type: "turn_start",
      turn: 3,
      message: `${args.main.name} is wrapping up`,
    });
    turn3 = await postChat(endpoint, {
      systemPrompt: sysMain,
      userMessage: buildGroundedTurn3Prompt(turn2, buildingsConsulted),
    });
    emit({ type: "agent_message", agent: "main", text: turn3 });

    // ----- Synthesis (unchanged) -----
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
