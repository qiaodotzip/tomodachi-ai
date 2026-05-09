# PROJECT.md — Shared Reference

This document is the single source of truth for context shared by both agents working on this project. When in doubt about scope, vision, demo flow, visual style, state shape, API contracts, or anti-goals, this file wins.

There are two agents working on this codebase in parallel:
- **Backend agent** (Claude Code) — owns `src/agents/`, `src/lib/`, `src/data/`, `src/world/state.ts`, `app/api/`. Sees `CLAUDE.md` for task-specific instructions.
- **Frontend agent** (Codex) — owns `src/ui/`, all page files, all styling, R3F scene components. Sees `AGENTS.md` for task-specific instructions.

Both agents read this file first.

---

## Product vision

We're building **Tomodachi Life for AI agents — where the island is you.**

The world is generated from someone's digital life: their notes, calendar, files, projects, and tasks. Each building represents a part of who they are — a library for notes and files, an office for projects, a studio for creative work, an Obsidian cottage for daily logs. The residents are autonomous AI agents with personalities, jobs, and opinions. They're not tools waiting for commands — they live there. They read your buildings, form opinions, talk to each other, and collaborate to create things.

You check in like a life sim and see what they've been up to. Conversations, plans, summaries, ideas, artifacts they made together. It's a cozy interface for autonomous agents — a tiny society of AI characters living inside your personal world.

The core inversion: instead of asking AI to do one task at a time, what happens when you place intelligent agents inside a world made of your data and let them live there?

The aesthetic is warm, hand-illustrated, storybook. Soft pastels. Cozy. The kind of place you want to spend time in. Visual references locked: A Short Hike, Cozy Grove, Animal Crossing chunky proportions, Gaziter cozy diorama style.

This is a hackathon build. **7 hours, solo developer, OpenAI track (Adaptation Labs).** Ship-ability matters more than feature completeness. The deliverable is a working URL that a stranger could try in under 5 minutes.

---

## The demo we're optimizing for

The demo has two halves and is the *whole point* of the build. Every architectural decision should make these two halves land harder.

### Half 1 — Scripted tutorial: "here's what anyone can build"

A clean, rehearsed walkthrough that introduces the product:

1. **Welcome.** App name, one button, soft music starts. Calm.
2. **Name.** "What's your name?" Single warm input.
3. **Photo upload → NPC transformation.** User uploads a photo. The cozy loader runs ("Sketching your character…"). Their NPC sprite is revealed — recognizably them, in the chunky storybook style. **First wow moment.**
4. **Personality assignment.** Five sliders, optional one-liner. Curiosity, playfulness, optimism, conciseness, warmth. This becomes the prose persona for the main agent.
5. **Occupation pick.** Card-based picker (Student, Founder, Researcher, Writer, etc.).
6. **Building suggestions.** Based on occupation. User accepts/rejects each.
7. **Per-building data.** "Use template" (default, fast) or paste/upload `.txt`/`.md`. Templates are the safe demo path — pre-authored, rich, demo-quality content.
8. **Island generation.** Loader with the pop-in animation. Buildings appear one by one with a gentle bounce. The main agent (the user-NPC) walks across the island, pausing near each building like they're inspecting it, then settles in the center. **Second wow moment — the world is alive.**
9. **Solo artifact.** The main agent produces a "Welcome to [your island]" artifact: their honest first take on what's here and what they'd like to work on. Renders as a beautiful card. Specific, in their voice, drawn from real building contents.
10. **Invite specialist.** "Want to invite a specialist?" User picks an occupation different from the main agent's, sets personality. Specialist NPC walks onto the island.
11. **Pick a building + artifact goal.** Inline picker.
12. **Collaboration plays out.** Both agents converge on the chosen building. Speech bubbles appear over their heads as they talk. Side panel shows the running transcript. **The specialist autonomously reads buildings via tools** — "Specialist is reading the Library…" indicator pulses on the building. This is the demonstrable agent moment: visible autonomy with visible tool use.
13. **Synthesis.** "They're putting it together…" loader, 3-5 seconds. Build anticipation.
14. **Final artifact card slides in.** Markdown, sectioned, specific to what was discussed. **The demo's payoff.** Everything in the stack exists to make this card good.

### Half 2 — Personal demo: "here's what it looks like with my actual life"

Reset. Click "Load saved island." The dev's pre-saved island loads — their NPC, their actual buildings, their real data. The Obsidian building contains real exported notes (calorie tracking, goals, daily logs — sanitized but real). The Personal Trainer specialist is already there or invited live. They collaborate to produce a relaxing-Sunday plan informed by real recent data. Because the data is real, the artifact says something specific — *"you've missed your protein target three of the last seven days,"* *"your last cardio session was Tuesday,"* not generic advice.

This is the moment that separates the build from a tech demo. **"This is what I've been living with."**

Stretch (only if hour 6+ has time): Writer building with fanfiction notes + Writing Partner specialist. Steam, Google Calendar, etc. are roadmap items mentioned in the pitch — **not built**.

### What makes this demo land

In priority order:
1. **The artifact at the end.** Specific, in-character, useful. Optimize the entire stack for this single output.
2. **The personal-data half.** Real Obsidian notes producing real-feeling output. The "this is real" moment.
3. **The photo-to-NPC moment.** Recognizable cute version of the user. The audience instantly buys into the world.
4. **The island reveal.** Warm, cozy, the agent walking around inspecting buildings. The world feels lived-in.
5. **Visible autonomy.** Specialist reading buildings via tools, with UI indicators. Real agent behavior, not just LLM output.
6. **Visual coherence.** Every asset feels like the same world. No style drift between buildings, characters, ground.

What does NOT make the demo land: feature count, technical sophistication invisible to the viewer, mobile responsiveness, account systems, integrations that don't render in 3 minutes.

---

## Tech stack — locked

- **Next.js 15 (App Router)** + TypeScript
- **React Three Fiber + @react-three/drei** for the 2.5D scene (2D sprites in 3D world, orthographic camera)
- **@react-spring/three** for sprite tweens
- **Tailwind CSS** for UI styling
- **Zustand** for state
- **Framer Motion** for non-3D UI animations
- **OpenAI SDK only** (`openai` npm package). No Anthropic SDK, no LangChain, no agent frameworks.
- **react-markdown + remark-gfm** for artifact rendering
- **lucide-react** for icons
- Models: `gpt-4.1` for agent reasoning, `gpt-image-1` for image generation, `gpt-4o` if vision fallback needed
- Deploy: **Vercel**
- Env vars: `OPENAI_API_KEY` (server-only, never exposed to client)

---

## File structure & ownership

```
project-root/
├── CLAUDE.md                ← backend agent reads this
├── AGENTS.md                ← frontend agent reads this
├── PROJECT.md               ← both read this (this file)
├── /test-harness/           ← reference test code from de-risking phase
├── /public/
│   └── /assets/
│       ├── /buildings/      ← pre-generated building PNGs
│       ├── /characters/     ← pre-generated NPC PNGs
│       └── /ground/         ← ground texture
├── /app/
│   ├── layout.tsx           ← FRONTEND owns
│   ├── page.tsx             ← FRONTEND owns
│   └── /api/
│       ├── /chat/route.ts   ← BACKEND owns
│       └── /image/route.ts  ← BACKEND owns
└── /src/
    ├── /agents/             ← BACKEND owns
    │   ├── prompts.ts
    │   ├── agentLoop.ts
    │   ├── collaborate.ts
    │   └── personalities.ts
    ├── /lib/                ← BACKEND owns
    │   └── openai.ts
    ├── /data/               ← BACKEND owns
    │   ├── templates.ts
    │   ├── questionnaire.ts
    │   ├── devIsland.ts
    │   └── obsidianExport.json
    ├── /world/
    │   ├── state.ts         ← BOTH read; BACKEND defines actions, FRONTEND uses
    │   └── buildings.ts     ← BOTH read; BACKEND defines, FRONTEND uses for layout
    └── /ui/                 ← FRONTEND owns
        ├── Questionnaire.tsx
        ├── PhotoUpload.tsx
        ├── Island.tsx
        ├── Resident.tsx
        ├── Building.tsx
        ├── SpeechBubble.tsx
        ├── Feed.tsx
        ├── ArtifactCard.tsx
        ├── DayNightOverlay.tsx
        └── Loader.tsx
```

**Boundary rule:** an agent must not edit a file outside its ownership zone. If the boundary needs to move, the human moves it.

---

## Agent design — what the residents are

### The main agent (the user-NPC)

This agent IS the user. Speaks in first person. Has full knowledge of every building's contents (passed in system prompt). Personality from the 5 sliders, translated into prose at prompt-build time so the model doesn't see numbers.

Used for: solo welcome artifact, opening turn of collaboration (Turn 1), closing turn of collaboration (Turn 3).

**No tool calls.** Direct chat completions only. Predictable. The main agent's job is to bring CONTEXT — what's actually in the buildings, what matters right now, what's been tried.

### Specialist agents (occupation-based)

These come from outside. They have craft knowledge (Personal Trainer thinks in stimulus/recovery/sustainability; Writing Partner thinks in voice/momentum/what's stuck; etc.). They do NOT know the island until they read it.

**Specialists use tools.** Three tools: `list_buildings`, `read_building`, `finish`. Bounded loop, MAX_STEPS=5. Their tool use is rendered in the UI as visible activity ("Specialist is reading the Library…") — this is the demonstrable agent moment.

Used for: Turn 2 of collaboration. They bring the CRAFT — how to approach the work, structure, push-back, opinion.

### The collaboration

The headline moment of the demo. Four sequential calls:

1. **Turn 1** — Main agent opens. Names what they want to work on, shares specific context from the relevant building. Chat completion, no tools.
2. **Turn 2** — Specialist responds. Calls tools to read 1-3 buildings, then calls `finish` with their response. Acknowledges what's specific, names their approach, asks one focused question or proposes a next step.
3. **Turn 3** — Main agent closes. Reacts to the specialist's approach (agree/push back/refine based on personality), adds final context, ends with "Okay — let's make it."
4. **Synthesis** — Fresh prompt (artifact maker, not either agent's voice). Takes the full transcript, produces the final artifact in markdown.

The first three turns stream to the UI for live-feel. The synthesis does NOT stream — the artifact reveal is one moment, render it all at once.

This structure is deliberately predictable. Emergence is in Turn 2's tool use; the rest is reliable demo arc.

---

## State contract (Zustand store)

The store at `src/world/state.ts` is the API between the two agents. Backend writes; frontend reads. Frontend triggers backend actions via the action functions exposed on the store.

**Store shape (must match exactly across both agents' code):**

```typescript
interface AppState {
  // Flow control
  currentStep:
    | 'welcome' | 'name' | 'photo' | 'personality' | 'occupation'
    | 'buildings' | 'data' | 'island_reveal' | 'solo_artifact'
    | 'invite_specialist' | 'collaboration' | 'final_artifact';

  // User & main agent
  userName: string;
  islandName: string;
  characterImageUrl: string;
  personality: PersonalitySliders;
  selfNote: string;
  occupation: string;

  // Buildings
  buildings: Building[];

  // Specialist agent (null until invited)
  specialist: {
    occupation: string;
    occupationLabel: string;
    personality: PersonalitySliders;
    characterImageUrl: string;
  } | null;

  // Conversation & artifacts
  feed: FeedEntry[];
  artifacts: Artifact[];
  currentSpeechBubbles: { agentId: string; text: string }[];

  // UI state
  isGenerating: boolean;
  generatingMessage: string;

  // Actions (BACKEND implements; FRONTEND calls)
  setCurrentStep: (step: AppState['currentStep']) => void;
  setUserName: (name: string) => void;
  // ... full list in the actual state.ts
  generateNPCFromPhoto: (file: File) => Promise<void>;
  generateBuildingSprites: () => Promise<void>;
  runSoloArtifact: () => Promise<void>;
  runCollaboration: (buildingName: string, artifactGoal: string) => Promise<void>;
  loadDevIsland: () => Promise<void>;
}
```

Full type definitions live in `src/world/state.ts`. Backend implements actions. Frontend calls them and renders state.

---

## API route contracts

Both routes accept POST with JSON body, return JSON.

**`POST /api/chat`** — proxies to OpenAI chat completions, server-side.

Request:
```typescript
{
  systemPrompt: string;
  userMessage: string;
  tools?: ToolDefinition[];
  model?: string;
  conversationHistory?: Message[];
}
```

Response:
```typescript
{
  content: string;
  toolCalls?: { name: string; arguments: Record<string, unknown>; id: string }[];
  finished: boolean;
}
```

**`POST /api/image`** — proxies to gpt-image-1.

Request:
```typescript
{
  prompt: string;
  inputImage?: string;       // base64
  size?: '1024x1024' | '1024x1536' | '1536x1024';
}
```

Response:
```typescript
{
  url: string;               // data URL
  base64: string;
}
```

Both routes:
- Server-side only — never expose the OpenAI key to the client
- Timeout: 30s for chat, 90s for image
- One retry on transient errors (network, 5xx)
- Structured errors: `{ error: { message, code } }` with appropriate HTTP status
- Honor `DEMO_MODE` env var that returns canned/placeholder responses

---

## Visual style — locked

**Reference anchors:** A Short Hike, Cozy Grove, Animal Crossing (chunky character proportions), Gaziter cozy isometric diorama style.

**Style preamble for image generation prompts:**

> "In the visual style of A Short Hike and Cozy Grove, with Animal Crossing-style chunky character proportions. Soft pastel palette (cream, sage, peach, warm pink, sky blue), hand-illustrated 2D, gentle rounded chunky shapes, warm and cozy storybook feel. Soft pencil-texture outlines (not bold black). Subtle ambient shadows. Slightly painterly, like a children's picture book."

**Per-asset rules:**
- Buildings: single building, 3/4 isometric view, transparent background, no environment, no characters, centered.
- Characters: full body standing pose, 3/4 front view facing slightly right, transparent background, no ground shadow.
- Ground texture: top-down soft green grass, subtle variation, pastel palette match, no buildings/characters.

**Reference image strategy:** Generate library first as style anchor. Save best result. Pass it as `inputImage` to subsequent generations to maintain consistency across all assets.

**UI palette (Tailwind tokens):**
- `cream`: #FAF6EE
- `sage`: #B8C8A8
- `peach`: #F5C8A0
- `pink-soft`: #F5BCC0
- `sky-soft`: #BAD4E5
- `ink`: #2D2A26 (text)

**Typography:** Quicksand or Nunito (rounded, warm). Loaded from Google Fonts.

**Animation philosophy:** Cozy = slow, gentle, soft easing. Use Framer Motion's `easeInOut` or custom cubic beziers like `[0.25, 0.1, 0.25, 1]`. Avoid bouncy springs except for tiny accents.

---

## Hour-by-hour plan

- **Hour 1 (9:30–10:30):** Both agents start. Backend: env, openai.ts, API routes, prompts.ts wired. Frontend: Tailwind theme, primitives, Welcome + Name screens.
- **Hour 2 (10:30–11:30):** Backend: pre-generate all assets and save to `/public/assets/`. Frontend: Questionnaire + PhotoUpload + occupation/building/data screens.
- **Hour 3 (11:30–12:30):** Backend: agent loop + collaboration chain + dev island. Frontend: R3F Island scene (camera, ground, sprites, sprite sorting verified).
- **Hour 4 (12:30–13:30):** Backend: solo artifact end-to-end via debug panel. Frontend: Resident bobbing, Building glow, SpeechBubble, Feed.
- **Hour 5 (13:30–14:30):** **Demo-defining hour.** Backend: full collaboration end-to-end. Frontend: ArtifactCard, conversation transcript UI, speech bubble flow during collab.
- **Hour 6 (14:30–15:30):** Polish + integration. Day/night overlay, sound, transitions, "agent inspecting buildings" animation, the saved-island load button.
- **Hour 7 (15:30–16:30):** Deploy verify, demo script, two dry runs, fix the one broken thing, record video backup of personal demo.
- **Buffer (16:30–17:00):** Submit, write the README/about page, breathe.

---

## Anti-goals — things NOT to build

- A continuous tick-based agent loop. Agents move only on user-triggered events.
- Three-way or N-way collaboration. Two agents max.
- 3D character models or rigged characters. 2D sprite billboards only.
- Real-time multiplayer or shared islands.
- User accounts, auth, database.
- Steam, Google Calendar, real Obsidian sync, OAuth integrations.
- A general-purpose chat interface where the user types to agents. **The user observes; the agents act.**
- Mobile responsive layout.
- A fully procedural building/data system. Use 3-4 hand-authored templates.
- Streaming the synthesis call (stream conversation turns; reveal artifact all at once).
- Custom Three.js shaders, lighting, shadow maps.
- Persistence beyond localStorage for the saved dev island.
- A UI component library (Material, Chakra, shadcn). Tailwind utilities + custom only.

---

## Demo safety nets

- All `gpt-image-1` generated assets pre-saved as static PNGs in `/public/assets/`. **Do not regenerate during demo** except for the scripted tutorial's photo-upload step.
- A "Load saved island" button bypasses onboarding for the personal demo.
- A `DEMO_MODE=true` env var returns canned responses if APIs flake — every action must work end-to-end without network in this mode.
- A pre-recorded video of the personal demo run during hour 7 dry runs, as backup if the live run fails.
- Sanitized Obsidian export — skim it before the day, redact anything personal that shouldn't be readable from across the room.

---

## When in doubt — guidance for both agents

- **Cut features, not polish.** A polished MVP beats a feature-complete shell.
- **Templates over real data** wherever possible during the build.
- **The artifact at the end is the single most important output.** Optimize the whole stack — prompts, UI reveal, transcript context — to make that artifact good.
- **Don't add anything not described here** without checking against anti-goals.
- **The two agents must not edit each other's files.** The boundary is sacred. If the boundary needs to move, the human moves it.
- **The aesthetic is cozy, warm, slow.** When in doubt, choose the gentler option — softer color, slower easing, smaller effect.
- **Visible autonomy beats invisible cleverness.** A specialist reading three buildings with on-screen indicators is a stronger demo than a specialist that does ten times more reasoning silently.
- **Specific beats generic.** Every artifact, speech bubble, building summary, and loader copy line should be specific to what's actually happening, not a generic placeholder.
