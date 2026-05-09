// src/agents/agentLoop.ts
//
// Specialist tool-using loop. The specialist agent gets:
//   - list_buildings  → returns "- Name: summary" lines
//   - read_building   → returns the named building's contents
//   - finish          → returns the final response string
//
// Bounded at MAX_AGENT_STEPS=5 (from prompts.ts).
//
// Driver model: this function POSTs to /api/chat per step. Tool execution
// happens locally against the in-memory BuildingContext[] passed in by
// the caller. Events are emitted via an optional onEvent callback so the
// caller (collaborate.ts in step 9, or the debug page in step 10) can
// dispatch them into the Zustand feed without this module knowing about
// the store.
//
// Reference: tomo_test/src/agents/agentLoop.ts:54-141 (browser-side
// version that called openai directly). Same loop shape and event names;
// only the model invocation is swapped to fetch /api/chat.

import {
  SPECIALIST_TOOLS,
  MAX_AGENT_STEPS,
  buildSpecialistAgentSystemPrompt,
  type BuildingContext,
  type SpecialistAgentContext,
} from "@/src/agents/prompts";
import type {
  ChatCompletionMessageParam,
  ChatCompletionMessageToolCall,
} from "openai/resources/chat/completions";

// ----- public types ---------------------------------------------------------

export interface AgentLoopArgs {
  specialist: SpecialistAgentContext;
  buildings: BuildingContext[];
  /** The turn-2 prompt (from buildTurn2Prompt) — what kicks off the loop. */
  userMessage: string;
  onEvent?: (e: AgentLoopEvent) => void;
  /** Optional model override; defaults to whatever /api/chat picks (gpt-4.1). */
  model?: string;
  /** Optional endpoint override; defaults to /api/chat (relative). For tsx tests. */
  endpoint?: string;
}

export type AgentLoopEvent =
  | { type: "step"; step: number; message: string }
  | { type: "tool_call"; name: string; args: Record<string, unknown> }
  | { type: "tool_result"; name: string; result: string }
  | { type: "final"; response: string }
  | { type: "error"; message: string };

export interface AgentLoopResult {
  finalResponse: string | null;
  steps: number;
  transcript: ChatCompletionMessageParam[];
  /** Resolved names of buildings the specialist actually read via read_building.
   *  Deduped, in first-read order. Used by runDiscussion's Turn 3 to tell the
   *  main agent what the specialist consulted. */
  buildingsRead: string[];
}

// ----- tool implementations -------------------------------------------------

function listBuildings(buildings: BuildingContext[]): string {
  return buildings.map((b) => `- ${b.name}: ${b.summary}`).join("\n");
}

function readBuilding(
  buildings: BuildingContext[],
  name: string
): { matched: BuildingContext | null; body: string } {
  const q = name.toLowerCase().trim();
  if (!q) {
    return {
      matched: null,
      body: `(empty building name. Available: ${buildings.map((b) => b.name).join(", ")})`,
    };
  }

  // Tier 1: exact name match.
  let target = buildings.find((b) => b.name.toLowerCase() === q);

  // Tier 2: building name contains the query (e.g. "Obsidian" → "Obsidian Cottage").
  if (!target) {
    target = buildings.find((b) => b.name.toLowerCase().includes(q));
  }

  // Tier 3: query keyword appears in the building's summary
  // (e.g. "Journal" → "Obsidian Cottage" because its summary names "daily journal").
  // Skip very short queries to avoid false positives.
  if (!target && q.length >= 4) {
    target = buildings.find((b) =>
      (b.summary ?? "").toLowerCase().includes(q)
    );
  }

  if (!target) {
    return {
      matched: null,
      body: `(No building named "${name}". Available: ${buildings
        .map((b) => b.name)
        .join(", ")})`,
    };
  }

  // If we matched fuzzily, prefix the return with a small note so the agent
  // knows what they actually got. Demo-quality: a wellness specialist asking
  // for "Journal" gets the Obsidian Cottage and knows that's where journal
  // entries live for next reads.
  const matchedExact = target.name.toLowerCase() === q;
  const body = target.contents ?? target.summary;
  if (matchedExact) return { matched: target, body };
  return { matched: target, body: `(matched building: ${target.name})\n\n${body}` };
}

// ----- /api/chat call -------------------------------------------------------

interface ChatStepResult {
  /** The assistant message (with role:"assistant" and possibly tool_calls). */
  assistant: ChatCompletionMessageParam;
  /** Parsed tool calls if any. */
  toolCalls: { id: string; name: string; arguments: Record<string, unknown> }[];
  /** Final content if the model returned a non-tool reply. */
  content: string;
}

async function callChatStep(
  endpoint: string,
  messages: ChatCompletionMessageParam[],
  model: string | undefined
): Promise<ChatStepResult> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages,
      tools: SPECIALIST_TOOLS,
      ...(model ? { model } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`/api/chat ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    content?: string;
    toolCalls?: { id: string; name: string; arguments: Record<string, unknown> }[];
    error?: { code: string; message: string };
  };

  if (data.error) {
    throw new Error(`/api/chat error ${data.error.code}: ${data.error.message}`);
  }

  // Reconstruct the assistant message in the shape the OpenAI SDK expects
  // for subsequent calls. If there are tool calls, embed them; otherwise
  // a content-only assistant message is enough.
  const toolCalls = data.toolCalls ?? [];
  const assistant: ChatCompletionMessageParam =
    toolCalls.length > 0
      ? {
          role: "assistant",
          content: data.content ?? "",
          tool_calls: toolCalls.map(
            (c): ChatCompletionMessageToolCall => ({
              id: c.id,
              type: "function",
              function: {
                name: c.name,
                arguments: JSON.stringify(c.arguments ?? {}),
              },
            })
          ),
        }
      : {
          role: "assistant",
          content: data.content ?? "",
        };

  return { assistant, toolCalls, content: data.content ?? "" };
}

// ----- main entry point -----------------------------------------------------

export async function runSpecialistAgent(
  args: AgentLoopArgs
): Promise<AgentLoopResult> {
  const endpoint = args.endpoint ?? "/api/chat";
  const sys = buildSpecialistAgentSystemPrompt(args.specialist);
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: sys },
    { role: "user", content: args.userMessage },
  ];

  let finalResponse: string | null = null;
  let step = 0;
  const readSet = new Set<string>();
  const readOrder: string[] = [];
  const recordRead = (name: string) => {
    if (!readSet.has(name)) {
      readSet.add(name);
      readOrder.push(name);
    }
  };

  for (step = 0; step < MAX_AGENT_STEPS; step++) {
    args.onEvent?.({ type: "step", step: step + 1, message: "calling model" });

    let res: ChatStepResult;
    try {
      res = await callChatStep(endpoint, messages, args.model);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      args.onEvent?.({ type: "error", message });
      return {
        finalResponse: null,
        steps: step + 1,
        transcript: messages,
        buildingsRead: readOrder,
      };
    }

    messages.push(res.assistant);

    // No tool calls → model produced a final answer. Accept content as final.
    if (res.toolCalls.length === 0) {
      finalResponse = res.content;
      args.onEvent?.({ type: "final", response: finalResponse });
      break;
    }

    // Execute tools locally, append tool results to the messages array.
    let finished = false;
    for (const call of res.toolCalls) {
      args.onEvent?.({ type: "tool_call", name: call.name, args: call.arguments });

      let result: string;
      if (call.name === "list_buildings") {
        result = listBuildings(args.buildings);
      } else if (call.name === "read_building") {
        const r = readBuilding(
          args.buildings,
          String(call.arguments.building_name ?? "")
        );
        result = r.body;
        if (r.matched) recordRead(r.matched.name);
      } else if (call.name === "finish") {
        finalResponse = String(call.arguments.response ?? "");
        result = "ok";
        finished = true;
      } else {
        result = `(unknown tool ${call.name})`;
      }

      args.onEvent?.({ type: "tool_result", name: call.name, result });

      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: result,
      });
    }

    if (finished) {
      args.onEvent?.({ type: "final", response: finalResponse ?? "" });
      break;
    }
  }

  if (finalResponse === null) {
    args.onEvent?.({
      type: "error",
      message: `agent exhausted ${MAX_AGENT_STEPS} steps without finishing`,
    });
  }

  return {
    finalResponse,
    steps: step + 1,
    transcript: messages,
    buildingsRead: readOrder,
  };
}
