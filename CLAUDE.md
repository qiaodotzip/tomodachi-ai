# CLAUDE.md — Backend Agent Instructions

You are the **backend agent** on this project. A separate frontend agent (Codex) is working in parallel on UI and visuals. **Read PROJECT.md first** for shared context (product, demo, tech stack, state contract, API contracts, visual style, anti-goals). This file covers only your backend-specific responsibilities.

## What you own

- `src/agents/` — all prompt templates, agent loops, collaboration logic, personality translation
- `src/lib/openai.ts` — the wrapped OpenAI client with retry, timeout, demo mode
- `src/data/` — templates, questionnaire definitions, dev island data, Obsidian export JSON
- `src/world/state.ts` — Zustand store including action implementations
- `src/world/buildings.ts` — building type definitions, default positions, sprite path mappings
- `app/api/chat/route.ts` and `app/api/image/route.ts` — server-side API routes

## What you must NOT touch

- `src/ui/` — frontend agent owns this
- `app/page.tsx`, `app/layout.tsx`, any frontend page files
- Any Tailwind config, CSS, font setup
- Any R3F scene component
- `package.json` styling-related deps unless needed for backend (avoid frontend deps)

If you find yourself wanting to style a component or write JSX layout, you're outside scope. Stop and let the frontend agent handle it.

## Reference: working test code

`/test-harness/` contains the de-risking code that already works for:
- `gpt-image-1` calls including `input_image` for photo transformation
- The `gpt-4.1` tool-calling agent loop
- Obsidian markdown vault parser

**Read these before writing your equivalents.** The image generation in particular had to be tweaked from the OpenAI docs — match what's in the test harness.

## Task queue (in order)

1. **Environment & deploy verify (10 min).** Confirm `OPENAI_API_KEY` env var is set locally and on Vercel. Confirm dev server runs. Confirm a basic deploy works.

2. **`src/lib/openai.ts` (20 min).** Wrap chat completions and image generation. Include:
   - 30s timeout for chat, 90s for image
   - One retry on transient errors (network, 5xx)
   - Structured error returns
   - `DEMO_MODE` env var honored — returns canned responses if true
   - Reference the test harness for the working call shape

3. **API routes (15 min).** `app/api/chat/route.ts` and `app/api/image/route.ts`. POST handlers with the request/response contract from PROJECT.md. Validate inputs. Never expose the API key.

4. **Drop in `src/agents/prompts.ts` (5 min).** This file is already authored and provided by the user — copy it in as-is, don't rewrite the prompts.

5. **`src/data/templates.ts` (15 min).** Three to four occupation templates (student, market researcher, software engineer, writer). Each defines:
   - Default building list with names and contents (rich, demo-quality mock data — not lorem ipsum)
   - Default questionnaire answers
   - Suggested specialist occupations to invite

6. **`src/data/devIsland.ts` + `obsidianExport.json` (20 min).** Load the user's pre-parsed Obsidian data into the BuildingContext format. The Obsidian building's contents should be the actual sanitized notes. Add a `loadDevIsland` action to the store that hydrates everything in one call.

7. **`src/world/state.ts` (30 min).** Full Zustand store. All state fields per PROJECT.md. All actions implemented. Actions that hit the backend (`generateNPCFromPhoto`, `runSoloArtifact`, `runCollaboration`, etc.) call the API routes, update generating state, and write results to the store.

8. **`src/agents/agentLoop.ts` (30 min).** The specialist's tool-using loop. Reference the test harness implementation. MAX_STEPS=5. Tools: `list_buildings`, `read_building`, `finish`. Emit progress events to the store so the frontend can render "Specialist is reading the Library…" indicators.

9. **`src/agents/collaborate.ts` (30 min).** The full 3-turn chain plus synthesis:
   - Turn 1: main agent opens (chat completion, no tools)
   - Turn 2: specialist responds (tool loop)
   - Turn 3: main agent closes (chat completion, no tools)
   - Synthesis: artifact maker prompt with full transcript
   - Each turn writes to the feed and currentSpeechBubbles in the store
   - The synthesis result writes to artifacts and sets currentStep to 'final_artifact'

10. **End-to-end test via debug panel (20 min).** Add a temporary `/debug` route or hidden panel in development with buttons:
    - "Load template island" (bypass questionnaire, use student template)
    - "Run solo artifact"
    - "Invite specialist (personal trainer)"
    - "Run collaboration: relaxing-Sunday plan at Obsidian"
    - "Load dev island"

    The full agent flow must work end-to-end via these buttons before the frontend integrates. **This is your hard checkpoint** — do not move on until it does.

11. **Pre-generate all static assets (parallel, can start hour 2).** Build a one-off script (`scripts/generate-assets.ts`) that:
    - Generates the ground texture (1 image)
    - Generates the library as the style anchor (1 image), saves to `/public/assets/buildings/library.png`
    - Generates 7 more buildings using the library as `inputImage` for style consistency
    - Generates 6 premade character variants using one as anchor
    - Logs progress, retries failures
    - Writes all outputs to `/public/assets/`

    Run this script during hours 2-3 in the background. Do not regenerate during demo.

## Critical implementation notes

**Streaming.** Stream the conversation turns (Turn 1, 2, 3) so the frontend can render speech bubbles progressively. Do NOT stream the synthesis call — the artifact reveal is a single moment, render it all at once.

**Tool loop logging.** Every tool call should append a feed entry: `{ type: 'tool_use', agent: 'specialist', tool: 'read_building', args: { building_name: 'Library' } }`. The frontend uses these to render the inspecting-building animation.

**Personality translation.** Always go through `personalityToProse` from prompts.ts. Never pass raw slider numbers into a system prompt.

**Error handling.** If an agent call fails, write a feed entry of type `error`, do not crash. The UI should show a friendly retry button (frontend's job; you just emit the state).

**Demo mode.** When `DEMO_MODE=true`:
- `runSoloArtifact` returns a hardcoded markdown artifact after 2s delay
- `runCollaboration` plays back a hardcoded transcript line by line with realistic delays, then a hardcoded final artifact
- `generateNPCFromPhoto` returns a hardcoded character image
- This must work end-to-end without the network. Test it.

## Anti-goals (backend specific)

- Don't write your own prompts; use the ones in prompts.ts.
- Don't add tools beyond `list_buildings`, `read_building`, `finish` for the specialist. Don't add tools to the main agent.
- Don't implement persistence beyond localStorage for the dev island.
- Don't add streaming to the synthesis call.
- Don't write a tick loop for autonomous agent movement.
- Don't add a third agent.

## Definition of done for backend

- `npm run dev` works.
- `/api/chat` and `/api/image` work via curl with the documented contract.
- Debug panel runs all five buttons successfully without console errors.
- Full collaboration flow (template → solo artifact → invite specialist → collab → final artifact) completes in under 60s end-to-end.
- DEMO_MODE=true makes everything work offline.
- All assets pre-generated and saved to `/public/assets/`.
- Vercel preview deploy works with prod env vars.
