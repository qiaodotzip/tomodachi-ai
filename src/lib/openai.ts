// src/lib/openai.ts
//
// Server-side OpenAI client + thin wrappers used by /api/chat and /api/image.
// SERVER ONLY — never import from a client component. Reads OPENAI_API_KEY
// from process.env, which Next.js loads from .env / .env.local automatically.
//
// Behavior (per CLAUDE.md task #2 + PROJECT.md API contracts):
//   - 30s timeout for chat, 90s for image (SDK-native, per-call)
//   - One retry on transient errors only (5xx / 408 / 429 / network) via SDK maxRetries:1
//   - DEMO_MODE=true returns canned responses so the demo runs offline
//   - Structured errors: { error: { code, message } }, never throw across the boundary

import OpenAI from "openai";
import { toFile } from "openai/uploads";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions";

// ----- env -----------------------------------------------------------------

const apiKey = process.env.OPENAI_API_KEY;
export const isDemoMode = process.env.DEMO_MODE === "true";

if (!apiKey && !isDemoMode) {
  console.warn(
    "[openai] OPENAI_API_KEY is not set and DEMO_MODE is off. Real API calls will fail. " +
      "Set OPENAI_API_KEY in .env (or .env.local), or set DEMO_MODE=true for an offline demo."
  );
}

export const openai = new OpenAI({ apiKey: apiKey ?? "missing-key" });

// ----- shared types --------------------------------------------------------

export interface OpenAIError {
  error: { code: string; message: string };
}

export function isError<T>(r: T | OpenAIError): r is OpenAIError {
  return typeof r === "object" && r !== null && "error" in r;
}

function toError(label: string, e: unknown): OpenAIError {
  const status =
    (e as { status?: number })?.status ??
    (e as { response?: { status?: number } })?.response?.status;
  const sdkCode = (e as { code?: string })?.code;
  const code = status ? `http_${status}` : sdkCode ?? "unknown";
  const message = e instanceof Error ? e.message : String(e);
  console.error(`[openai:${label}] ${code} — ${message}`);
  return { error: { code, message } };
}

// ----- chat ----------------------------------------------------------------

export interface ChatRequest {
  systemPrompt?: string;
  userMessage?: string;
  tools?: ChatCompletionTool[];
  model?: string;
  conversationHistory?: ChatCompletionMessageParam[];
  /**
   * Raw messages array. When provided, takes precedence over
   * systemPrompt/userMessage/conversationHistory and is sent to the model
   * verbatim. Used by the specialist agent loop for tool-call continuations
   * where the next turn has no "user" message between tool results.
   */
  messages?: ChatCompletionMessageParam[];
}

export interface ChatToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ChatResponse {
  content: string;
  toolCalls?: ChatToolCall[];
  finished: boolean;
}

export async function runChat(
  req: ChatRequest
): Promise<ChatResponse | OpenAIError> {
  if (isDemoMode) {
    return {
      content:
        "[DEMO MODE] Canned response so the demo runs offline. " +
        "Unset DEMO_MODE and provide OPENAI_API_KEY for live agent behavior.",
      finished: true,
    };
  }

  const messages: ChatCompletionMessageParam[] = req.messages
    ? req.messages
    : [
        { role: "system", content: req.systemPrompt ?? "" },
        ...(req.conversationHistory ?? []),
        { role: "user", content: req.userMessage ?? "" },
      ];

  try {
    const completion = await openai.chat.completions.create(
      {
        model: req.model ?? "gpt-4.1",
        messages,
        ...(req.tools && req.tools.length > 0
          ? { tools: req.tools, tool_choice: "auto" as const }
          : {}),
      },
      { timeout: 30_000, maxRetries: 1 }
    );

    const msg = completion.choices[0]?.message;
    if (!msg) {
      return { error: { code: "no_choice", message: "no choice in completion" } };
    }

    const rawToolCalls = msg.tool_calls ?? [];
    const toolCalls: ChatToolCall[] = rawToolCalls
      .filter((c) => c.type === "function")
      .map((c) => {
        let parsed: Record<string, unknown>;
        try {
          parsed = c.function.arguments ? JSON.parse(c.function.arguments) : {};
        } catch {
          parsed = { _raw: c.function.arguments };
        }
        return { id: c.id, name: c.function.name, arguments: parsed };
      });

    return {
      content: msg.content ?? "",
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      finished: toolCalls.length === 0,
    };
  } catch (e) {
    return toError("chat", e);
  }
}

// ----- image ---------------------------------------------------------------

export type ImageSize = "1024x1024" | "1024x1536" | "1536x1024";

export interface ImageRequest {
  prompt: string;
  /** Base64-encoded source image. If present, uses images.edit (photo-to-NPC path). */
  inputImage?: string;
  /** Multiple base64-encoded source images. Used when the edit needs more than one
   *  reference (e.g. base sprite + user photo). When present, takes precedence
   *  over `inputImage`. gpt-image-1's images.edit supports `image: File[]`. */
  inputImages?: string[];
  size?: ImageSize;
}

export interface ImageResponse {
  /** data:image/png;base64,... — drop into <img src> or as a Three.js texture URL. */
  url: string;
  /** Raw base64 (no prefix) — feed to src/lib/chromaKey.ts for the magenta-key step. */
  base64: string;
}

// 1×1 transparent PNG. Demo-mode placeholder; real demos use /public/assets/.
const DEMO_IMAGE_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

export async function runImage(
  req: ImageRequest
): Promise<ImageResponse | OpenAIError> {
  if (isDemoMode) {
    return {
      url: `data:image/png;base64,${DEMO_IMAGE_BASE64}`,
      base64: DEMO_IMAGE_BASE64,
    };
  }

  const size: ImageSize = req.size ?? "1024x1024";

  try {
    let b64: string | undefined;

    if (req.inputImages && req.inputImages.length > 0) {
      // Multi-reference edit: base sprite + user photo, or base walk strip +
      // user character static. The two-image flow lets the prompt instruct
      // the model to lock proportions/pose to image 1 and graft features
      // from image 2.
      const files = await Promise.all(
        req.inputImages.map(async (b64Img, idx) => {
          const buf = Buffer.from(b64Img, "base64");
          return toFile(buf, `input-${idx}.png`, { type: "image/png" });
        })
      );
      const res = await openai.images.edit(
        { model: "gpt-image-1", image: files, prompt: req.prompt, size },
        { timeout: 90_000, maxRetries: 1 }
      );
      b64 = res.data?.[0]?.b64_json;
    } else if (req.inputImage) {
      // Single-image edit. Photo-to-NPC legacy path, kept for back-compat.
      // The prompt carries the magenta-bg trick; chroma-key happens
      // client-side in src/lib/chromaKey.ts.
      const buf = Buffer.from(req.inputImage, "base64");
      const image = await toFile(buf, "input.png", { type: "image/png" });
      const res = await openai.images.edit(
        { model: "gpt-image-1", image, prompt: req.prompt, size },
        { timeout: 90_000, maxRetries: 1 }
      );
      b64 = res.data?.[0]?.b64_json;
    } else {
      // Buildings / ground / premade characters. images.generate honors
      // background:"transparent" reliably here (unlike images.edit).
      const res = await openai.images.generate(
        {
          model: "gpt-image-1",
          prompt: req.prompt,
          size,
          background: "transparent",
        },
        { timeout: 90_000, maxRetries: 1 }
      );
      b64 = res.data?.[0]?.b64_json;
    }

    if (!b64) {
      return { error: { code: "no_b64", message: "no b64_json in image response" } };
    }

    return { url: `data:image/png;base64,${b64}`, base64: b64 };
  } catch (e) {
    return toError("image", e);
  }
}
