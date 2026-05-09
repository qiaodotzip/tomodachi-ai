// app/api/chat/route.ts
//
// POST handler for chat completions. Validates the body, delegates to
// runChat, maps results back to HTTP. Owns ZERO application logic — every
// agent prompt, tool definition, and conversation state lives upstream
// in src/agents/* (steps 4, 8, 9). See PROJECT.md:184–204 for the contract.

import { NextResponse } from "next/server";
import { runChat, isError, type ChatRequest } from "@/src/lib/openai";

export const runtime = "nodejs";
export const maxDuration = 90;

function bad(message: string) {
  return NextResponse.json(
    { error: { code: "bad_request", message } },
    { status: 400 }
  );
}

function mapErrorStatus(code: string): number {
  if (code.startsWith("http_")) {
    const n = Number(code.slice(5));
    return Number.isFinite(n) ? n : 500;
  }
  if (code === "no_choice" || code === "no_b64") return 502;
  return 500;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return bad("body is not valid JSON");
  }

  if (typeof body !== "object" || body === null) {
    return bad("body must be an object");
  }
  const b = body as Record<string, unknown>;

  // Two valid shapes:
  //   1) messages: ChatCompletionMessageParam[] (raw, used by tool-loop continuations)
  //   2) systemPrompt + userMessage (with optional conversationHistory)
  const hasMessages =
    Array.isArray(b.messages) && (b.messages as unknown[]).length > 0;
  if (!hasMessages) {
    if (typeof b.systemPrompt !== "string" || b.systemPrompt.trim() === "") {
      return bad("systemPrompt is required and must be a non-empty string");
    }
    if (typeof b.userMessage !== "string" || b.userMessage.trim() === "") {
      return bad("userMessage is required and must be a non-empty string");
    }
  } else if (b.messages !== undefined && !Array.isArray(b.messages)) {
    return bad("messages must be an array if provided");
  }
  if (b.tools !== undefined && !Array.isArray(b.tools)) {
    return bad("tools must be an array if provided");
  }
  if (
    b.conversationHistory !== undefined &&
    !Array.isArray(b.conversationHistory)
  ) {
    return bad("conversationHistory must be an array if provided");
  }
  if (b.model !== undefined && typeof b.model !== "string") {
    return bad("model must be a string if provided");
  }

  const req: ChatRequest = {
    systemPrompt: b.systemPrompt as string | undefined,
    userMessage: b.userMessage as string | undefined,
    tools: b.tools as ChatRequest["tools"],
    conversationHistory:
      b.conversationHistory as ChatRequest["conversationHistory"],
    model: b.model as string | undefined,
    messages: b.messages as ChatRequest["messages"],
  };

  const result = await runChat(req);

  if (isError(result)) {
    const status = mapErrorStatus(result.error.code);
    console.warn(`[/api/chat] -> ${status} (${result.error.code})`);
    return NextResponse.json(result, { status });
  }

  console.log(
    `[/api/chat] -> 200 (toolCalls: ${result.toolCalls?.length ?? 0}, finished: ${result.finished})`
  );
  return NextResponse.json(result);
}
