// app/api/image/route.ts
//
// POST handler for gpt-image-1 generation. Validates the body, delegates to
// runImage, maps results back to HTTP. See PROJECT.md:206–223 for the contract.
//
// Body-size note: photos are sent base64-encoded in JSON. Vercel Hobby caps
// request bodies at ~4.5MB. If a deployed photo upload starts failing,
// switch this route to multipart/form-data via request.formData(). Local
// dev has no hard cap so demo runs fine until then.

import { NextResponse } from "next/server";
import {
  runImage,
  isError,
  type ImageRequest,
  type ImageSize,
} from "@/src/lib/openai";

export const runtime = "nodejs";
export const maxDuration = 90;

const VALID_SIZES: readonly ImageSize[] = [
  "1024x1024",
  "1024x1536",
  "1536x1024",
];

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

  if (typeof b.prompt !== "string" || b.prompt.trim() === "") {
    return bad("prompt is required and must be a non-empty string");
  }
  if (b.inputImage !== undefined && typeof b.inputImage !== "string") {
    return bad("inputImage must be a base64 string if provided");
  }
  if (b.inputImages !== undefined) {
    if (!Array.isArray(b.inputImages)) {
      return bad("inputImages must be an array of base64 strings if provided");
    }
    if (b.inputImages.some((s) => typeof s !== "string" || s.length === 0)) {
      return bad("inputImages entries must be non-empty base64 strings");
    }
  }
  if (b.size !== undefined && !VALID_SIZES.includes(b.size as ImageSize)) {
    return bad(`size must be one of ${VALID_SIZES.join(", ")} if provided`);
  }

  const req: ImageRequest = {
    prompt: b.prompt,
    inputImage: b.inputImage as string | undefined,
    inputImages: b.inputImages as string[] | undefined,
    size: b.size as ImageSize | undefined,
  };

  const result = await runImage(req);

  if (isError(result)) {
    const status = mapErrorStatus(result.error.code);
    console.warn(`[/api/image] -> ${status} (${result.error.code})`);
    return NextResponse.json(result, { status });
  }

  // Logging payload size, not contents — avoids dumping a multi-MB base64 blob.
  console.log(`[/api/image] -> 200 (${result.base64.length} chars base64)`);
  return NextResponse.json(result);
}
