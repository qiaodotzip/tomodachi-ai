# Tomodachi AI

> **Tomodachi Life for AI agents — where the island is you.**

A cozy life-sim built for the **AI Engineer** hackathon. The world is generated from someone's digital life — their notes, calendar, projects, daily logs — and the residents are autonomous AI agents that *live* there. They read your buildings, form opinions, and collaborate to make things.

The core inversion: instead of asking AI to do one task at a time, what happens when you place intelligent agents inside a world made of your data and let them live there?

---

## The demo (what the project optimizes for)

### Half 1 — Tutorial flow
1. **Welcome → name** — soft, calm.
2. **Photo upload** — your face is sketched into a chunky, hand-illustrated NPC. *First wow moment.*
3. **Walk-cycle generation** — preview the four animation frames, download or regenerate.
4. **Personality + occupation** — five sliders (curiosity, playfulness, optimism, conciseness, warmth) and a card-picker.
5. **Buildings + data** — pick what your island contains (Library, Calendar, Gym, Obsidian Hut). Use templates or paste real `.md` notes.
6. **Island reveal** — buildings appear one by one; your NPC walks the island. *Second wow moment.*
7. **Solo welcome artifact** — the main agent produces a personal "what's here, what I'd like to work on" card.
8. **Invite a specialist** — choose another occupation, set personality. The specialist walks onto the island and *autonomously reads buildings via tool calls*.
9. **Collaboration** — three speech-bubble turns (main → specialist → main), with on-canvas indicators showing which building the specialist is reading.
10. **Final artifact** — the synthesis card slides in. *The payoff.*

### Half 2 — Personal demo
Click **See the demo** on the welcome screen. The pre-saved dev island loads — real-feel Obsidian notes, real wellness records — and the Personal Trainer specialist is already there. The output says specific things like *"you've missed your protein target three of the last seven days."* The "this is real" moment.

---

## Quickstart

```bash
# 1. Install
npm install

# 2. Environment
cp .env.local.example .env.local
# Edit .env.local and fill in OPENAI_API_KEY

# 3. Run
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the full flow.

### Offline / demo-safe mode

Set `DEMO_MODE=true` in `.env.local` to make the API routes return canned responses. Useful for offline rehearsals — every action works end-to-end without hitting OpenAI.

---

## Routes

| Route | Purpose |
|---|---|
| `/` | The full onboarding + demo flow (AppShell). |
| `/island` | Direct access to the island view, bypassing onboarding. Good for iterating on visuals — buttons in the corner load the dev island or a template. |
| `/walk` | Walk-cycle inspector. Load a character, generate the 2×2 walk grid, scrub through the four frames, download. Useful when iterating on `WALK_SHEET_PROMPT`. |
| `/debug` | Backend E2E checkpoint — buttons to run every store action (template load, dev island load, solo artifact, invite specialist, run collaboration). |

---

## Tech stack

- **Next.js 15** (App Router) + **TypeScript**
- **React Three Fiber** + `@react-three/drei` — isometric 2.5D world, sprite billboards
- **Zustand** — global state (`src/world/state.ts` is the contract between agents)
- **Tailwind CSS** + **Framer Motion** — UI styling and transitions
- **OpenAI SDK** — `gpt-4.1` for agent reasoning and tool use, `gpt-image-1` for character/walk image generation
- **react-markdown** + **remark-gfm** — artifact rendering
- Deployed on **Vercel**

---

## Architecture

```mermaid
flowchart TB
    User((User))

    subgraph Browser["Browser · Next.js client"]
        Screens["Onboarding screens<br/>welcome → name → photo →<br/>walk_preview → personality →<br/>occupation → buildings → data"]
        Scene["R3F island scene<br/>orthographic isometric,<br/>billboarded 2D sprites"]
        Store["Zustand store<br/>src/world/state.ts<br/>single source of truth"]
    end

    subgraph Server["Next.js server · Vercel"]
        Chat["/api/chat<br/>chat completions proxy"]
        Image["/api/image<br/>image edits proxy"]
    end

    subgraph OpenAI["OpenAI"]
        GPT["GPT-4.1<br/>agent reasoning,<br/>tool calls, synthesis"]
        IMG["gpt-image-1<br/>character + walk poses"]
    end

    subgraph Assets["public/assets/"]
        Build["library.png, gym.png,<br/>calendar.png, obsidian_building.png<br/>(hand-painted)"]
        Bases["base/static.png,<br/>base/walk2.png,<br/>base/dev.png"]
        Ground["grass.png, island.png"]
    end

    User --> Screens
    Screens <--> Store
    Store <--> Scene

    Store -->|fetch| Chat
    Store -->|fetch| Image
    Chat --> GPT
    Image --> IMG

    Browser -.-> Assets
```

The Zustand store at `src/world/state.ts` is the **single contract** — onboarding screens and the R3F scene both render against it, and it's the only thing that talks to the API routes. The API routes are thin proxies that hold the OpenAI key server-side and add a 30s timeout (90s for image) + one retry on transient errors. The browser pulls hand-painted assets directly from `/public/assets/`.

---

## Agent design

The world has **two kinds of agents**, deliberately constrained:

| Agent | Role | Tools | Used for |
|---|---|---|---|
| **Main agent** (the user-NPC) | Brings *context* — what's in the buildings, what matters right now. Speaks in first person; personality comes from the five slider values, translated to prose at prompt-build time so the model never sees raw numbers. | None — direct chat completions. | Solo welcome artifact, Turn 1 + Turn 3 of collaboration. |
| **Specialist agent** (Personal Trainer, Writing Partner, …) | Brings *craft* — domain expertise. Does **not** know the island until it reads it. | `list_buildings`, `read_building`, `finish`. Bounded loop, `MAX_STEPS = 5`. | Turn 2 of collaboration. |

The constraints are deliberate. Two agents max (not three). Three tools max for the specialist (the "Effective agents" warning against over-tooling). The main agent gets no tools so its turns are predictable — emergence is concentrated in Turn 2's tool loop, where it's both interesting *and* visible to the audience.

### The collaboration sequence

```mermaid
sequenceDiagram
    participant User
    participant Store as Zustand store
    participant Main as Main agent<br/>(GPT-4.1)
    participant Spec as Specialist<br/>(GPT-4.1 + tools)
    participant Synth as Synthesis prompt

    User->>Store: pick building + goal
    Store->>Main: Turn 1 — opens
    Main-->>Store: speech bubble (streamed)

    Store->>Spec: Turn 2 — responds
    loop tool loop, ≤ 5 steps
        Spec->>Spec: list_buildings()
        Spec->>Spec: read_building("Library")
        Note right of Spec: UI pulses<br/>"reading Library…"<br/>on the canvas
    end
    Spec->>Spec: finish(text)
    Spec-->>Store: response (streamed)

    Store->>Main: Turn 3 — closes
    Main-->>Store: closing remarks (streamed)

    Store->>Synth: full transcript
    Synth-->>Store: final artifact (markdown)
    Store-->>User: ArtifactCard slides in
```

Turns 1, 2, 3 stream — speech bubbles render progressively, the audience watches the conversation unfold. The **synthesis call does not stream**: the final artifact reveal is a single moment, slid in all at once. The synthesis prompt is its own voice (an "artifact maker"), not either agent's, so the card reads as a clean output rather than as one of the agents talking.

### Image generation pipeline

Three discrete pipelines, all hitting `gpt-image-1` via `/api/image`:

| Asset | Inputs | Approach |
|---|---|---|
| **Character** (photo → NPC) | `[base/static.png, userPhoto]` | The base sprite locks chunky chibi proportions; the photo provides face / hair / skin / glasses; clothes come from a free-text field. Magenta background, then chroma-keyed in the browser. |
| **Walk animation** (3-image tween) | `[characterStatic]` × 2 calls in parallel | One call per stride pose (left-leg-planted, right-leg-planted). Final cycle is `[idle, leftStep, idle, rightStep]` — reads as walking at game-camera distance without asking the model to lay out a multi-pose grid (which it does not do reliably). |
| **Buildings** | None (pre-painted) | Hand-painted PNGs committed to `public/assets/`. Magenta-keyed at runtime via the same chroma-key path as characters, so the artist and the model produce assets that flow through identical post-processing. |

The chroma-key (`src/lib/chromaKey.ts`) samples the four corners of every produced image to **detect the actual background color** — `gpt-image-1` drifts away from exact `#FF00FF` even when prompted, so we key against what it actually produced rather than the requested color. Same library is used for static asset PNGs (the building images) and for runtime-generated character sprites.

---

## UI / UX approach

The aesthetic is **clean cozy isometric diorama** — A Short Hike + Cozy Grove + Animal Crossing chunky chibi proportions, with an interior-design-like restraint that pushes back against the default storybook drift of casual game art. Full visual brief in `mind_island_corrected_visual_design_guide_with_palette.md`.

**Design decisions and the reasons behind them:**

- **2.5D, not 3D.** The world is an orthographic R3F scene with 2D sprite billboards. Buildings, characters, and ground are all PNGs on facing planes. Easier to art-direct, no 3D modeling, composites cleanly with hand-painted assets.
- **Restrained pastel palette.** Four approved color families (sage / leaf, blush / petal, powder blue / cream, soft mist) — no candy saturation, no bold black outlines, soft pencil-textured edges.
- **Visible autonomy beats invisible cleverness.** When the specialist reads a building, that building pulses on the canvas and the feed says *"Specialist is reading Library."* A specialist that does ten times more reasoning silently is a worse demo than one that visibly checks three buildings with on-screen indicators.
- **The artifact at the end is the single most important output.** Every architectural decision — locked turn structure, 3-tool specialist constraint, dedicated synthesis prompt — optimizes for that final card being *specific* and *in the agent's voice*, not generic.
- **Cozy = slow.** Transitions use gentle easing (`[0.25, 0.1, 0.25, 1]`), not bouncy springs. The loader is a translucent overlay (portaled to `document.body` so it can't be trapped by a containing-block ancestor) with an estimated-progress bar — image gen takes 20–30s and users get honest feedback that something is happening.
- **Walking is bobbing.** Multi-pose walk-cycle generation from `gpt-image-1` proved unreliable — it averages multi-cell grids toward one "best" pose. We replaced it with a 3-image tween: cycle `[idle, leftStep, idle, rightStep]` at ~6fps. At game-camera distance the eye reads bobbing motion as walking, and we get clean per-pose generation with one targeted prompt per call.
- **Demo safety nets.** All static assets are pre-generated and committed (`public/assets/`). A `DEMO_MODE=true` env var makes every action work end-to-end without network. A *"See the demo"* button on the welcome screen bypasses onboarding entirely and loads the saved dev island in one tap.

---

## Repo layout

```
app/                  Next.js app router
  api/                Server-only API routes (chat, image)
  page.tsx            Root onboarding flow
  island/             Direct island view (test access)
  walk/               Walk-cycle inspector (test access)
  debug/              Backend E2E debug surface
src/
  agents/             Prompts, tool-using loops, collaboration chain
  data/               Templates, dev island, Memory Pack converters
  lib/                OpenAI client wrapper, sprite sheet utils, chroma key
  ui/                 React components (screens, R3F scene primitives)
  world/              Zustand store, building type registry
public/assets/        Hand-painted building / character / ground PNGs
scripts/              One-shots: pre-generate assets, convert source data
```

Two collaboration files describe how this codebase was built in parallel:
- **`PROJECT.md`** — single source of truth: vision, demo, tech stack, state contract, API contracts, visual style, anti-goals.
- **`CLAUDE.md`** / **`AGENTS.md`** — task-specific instructions for the backend (Claude) and frontend (Codex) agents that built the codebase together. Helpful if you're picking up where someone left off.

---

## Scripts

| Command | Effect |
|---|---|
| `npm run dev` | Local dev server on port 3000. |
| `npm run build` | Production build. |
| `npm run start` | Run the production build locally. |
| `npm run gen-assets` | Pre-generate building / character / ground PNGs into `public/assets/`. Costs OpenAI credits — run sparingly. |
| `npm run gen-memories` | Convert a Kaggle daily-habits CSV into the Gym Memory Pack the dev island consumes. |

---

## Status

Hackathon build (AI Engineer, May 2026). Optimized for the live demo, not feature completeness. Specifically out of scope:

- Continuous tick-based agent autonomy (agents move only on user-triggered events).
- Three-way+ collaborations (two agents max).
- Real Steam / Google Calendar / Obsidian sync (placeholders only — the Obsidian and wellness data are sanitized exports).
- User accounts, auth, persistence beyond `localStorage` for the saved dev island.
- Mobile responsive layout.

Anti-goals are covered in detail in `PROJECT.md`.

---

## License

TBD.
