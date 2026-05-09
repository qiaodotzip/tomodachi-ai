# AGENTS.md — Frontend Agent Instructions

You are the **frontend agent** on this project. A separate backend agent (Claude Code) is working in parallel on agent logic and API routes. **Read PROJECT.md first** for shared context (product, demo, tech stack, state contract, API contracts, visual style, anti-goals). This file covers only your frontend-specific responsibilities.

## What you own

- `src/ui/` — every React UI component
- `app/page.tsx`, `app/layout.tsx` — page entry points and layout
- All Tailwind config (`tailwind.config.ts`) and global styles (`app/globals.css`)
- Font setup (Google Fonts loading)
- All Framer Motion animations and transitions
- The R3F scene: `Island.tsx`, `Resident.tsx`, `Building.tsx`, scene composition
- Visual polish: day/night overlay, particles, sound, loaders

## What you must NOT touch

- `src/agents/` — backend owns prompts and agent logic
- `src/lib/openai.ts` — backend owns OpenAI client
- `src/data/` — backend owns templates and data
- `app/api/` — backend owns server routes
- `src/world/state.ts` — backend defines the store actions; you read state and call actions, but do not modify the store's structure or implementation
- `src/world/buildings.ts` — backend owns; you read it for layout/sprite paths

If you find yourself wanting to change a prompt, write OpenAI logic, or restructure the store, you're outside scope. Ask the human or the backend agent.

## Reference: working test code

`/test-harness/` contains de-risking code from last night including:
- A working R3F scene with billboarded sprites and verified sprite sorting
- A working orthographic camera setup with the correct angle
- A working photo upload flow

**Read these before writing your equivalents.** Especially the R3F sprite sorting — match the approach used in the test harness.

## Your task queue (in order)

1. **Tailwind theme + fonts (15 min).** Configure `tailwind.config.ts` with the palette tokens from PROJECT.md (`cream`, `sage`, `peach`, `pink-soft`, `sky-soft`, `ink`). Load Quicksand or Nunito via `next/font/google` in `app/layout.tsx`. Set up base typography in `globals.css`.

2. **UI primitives (20 min).** Build reusable components in `src/ui/`:
   - `Loader.tsx` — full-screen cozy loader with rotating copy lines (the copy comes from `state.generatingMessage`)
   - `Button.tsx` — warm rounded button, primary/secondary variants
   - `Card.tsx` — soft-shadowed card container
   - `ErrorBoundary.tsx` — friendly fallback if something throws

3. **Welcome + Name screens (15 min).** Two-step intro flow. Big rounded "Begin" button on welcome. Single name input on the second screen. Use Framer Motion for the transition between them. State updates: `setCurrentStep`, `setUserName`.

4. **PhotoUpload screen (30 min).** Three options:
   - Upload a photo (file input, preview, "Transform" button → calls `state.generateNPCFromPhoto(file)`)
   - Pick a premade character (gallery of 6 from `/public/assets/characters/premade-N.png`)
   - Skip / use random
   Show the cozy loader while transformation runs (`state.isGenerating`). On success, show the resulting NPC sprite for confirmation before moving on.

5. **Personality + Occupation + Buildings + Data screens (45 min).** Multi-step questionnaire:
   - 5 personality sliders (curiosity, playfulness, optimism, conciseness, warmth — 1 to 5 each)
   - Optional one-liner self-note (textarea)
   - Occupation picker (cards with icon + label, from `state.occupation` options)
   - Building suggestions (based on occupation, user accepts/rejects each with a checkbox)
   - Per-building data step: "Use template" (default) or "Paste/upload .txt or .md"
   Each step uses Framer Motion for transitions. Save state via store actions.

6. **R3F Island scene (60 min).** This is the heart of the visual experience. In `src/ui/Island.tsx`:
   - Orthographic camera positioned at roughly `[10, 10, 10]` looking at origin (match test harness)
   - Ground plane with the ground texture from `/public/assets/ground.png`
   - Building sprites at fixed world positions (positions from `src/world/buildings.ts`)
   - Main NPC billboarded sprite (from `state.characterImageUrl`)
   - Specialist NPC billboarded sprite when `state.specialist` is non-null
   - Sprite sorting must work — characters can pass behind/in front of buildings (match test harness approach)
   - No orbit controls. Camera is locked.
   - Optional: subtle camera bob/sway via `useFrame` for ambient life

7. **Resident component (30 min).** `Resident.tsx` is a billboarded sprite with:
   - Idle bob animation (gentle y-axis sine wave)
   - `walkTo(position)` capability via `@react-spring/three`
   - Speech bubble rendered above when `state.currentSpeechBubbles` has an entry for this agent
   - Optional: subtle facing direction (mirror sprite when walking left)

8. **Building component (15 min).** `Building.tsx` is a sprite quad with:
   - Optional glow effect when collaboration is happening at this building
   - Optional pulse when the specialist is reading from this building (`feed` entry of type `tool_use` with this building name)

9. **SpeechBubble + Feed + ArtifactCard (45 min).**
   - `SpeechBubble.tsx` — floating bubble in 3D space above an agent, fades in/out
   - `Feed.tsx` — side panel showing the conversation log, tool uses, recent activity. Auto-scrolls.
   - `ArtifactCard.tsx` — fully styled markdown artifact, slides in from the right when produced. Uses `react-markdown` + `remark-gfm`. Has a "Save" or "Copy" button. **This is the demo's payoff moment — make it beautiful.**

10. **Collaboration UX flow (30 min).** When the user clicks "Invite specialist" → through to the artifact:
    - Specialist NPC walks onto the island (use `walkTo`)
    - User picks a building + artifact goal (modal or inline)
    - Both agents converge on the chosen building
    - Speech bubbles appear during turns 1, 2, 3
    - "Specialist is reading the Library…" indicator when tool calls happen
    - "They're putting it together…" loader for the synthesis call
    - ArtifactCard slides in

11. **Polish (60 min).** In priority order, do as many as time allows:
    - Day/night CSS gradient overlay (warm peach morning → golden afternoon → lavender dusk)
    - Soft drop shadow under each character (separate sprite, slightly transparent ellipse)
    - Subtle particle effects (floating dust motes, fireflies at dusk)
    - Background ambient audio (looping lofi from Pixabay) + soft chimes on artifact creation
    - Chimney smoke or other building idle animations
    - Loader copy variations ("Sketching your character…", "Building your library…", "Waking up the residents…")
    - About page or info modal explaining what's real vs roadmap

## Critical implementation notes

**State integration.** Always read state via `useStore` (Zustand). Always trigger actions via store action methods. Do NOT call `/api/...` routes directly from UI components — go through the store actions, which the backend implements.

**Sprite sorting.** Use `renderOrder` based on z-position (or whatever pattern the test harness uses). Verify early that characters can walk behind/in front of buildings before building anything else on top of the scene.

**Texture loading.** Use `useTexture` from drei. Set `texture.minFilter` and `magFilter` to `THREE.LinearFilter` (smooth, since the style is painterly, not pixel art). Disable mipmaps to avoid blur at the camera distance.

**Animation philosophy.** Cozy = slow, gentle, soft easing. Use Framer Motion's `easeInOut` or custom cubic beziers like `[0.25, 0.1, 0.25, 1]`. Avoid bouncy springs except for tiny accents (button presses, character idle bob).

**Demo mode awareness.** The backend has a `DEMO_MODE` that returns canned responses. Your UI should look identical in demo mode — that's the whole point of demo mode. Do not condition any UI on whether you're in demo mode.

**The personal demo button.** Add a "Load saved island" button on the welcome screen (or as a small option near "Begin") that calls `state.loadDevIsland()`. This is what the user uses for the personal demo half. After loading, jump straight to the island view, skipping all onboarding.

## Anti-goals (frontend specific)

- Do NOT add an auth flow, login, or sign-up screen.
- Do NOT add a settings page, profile page, or account management.
- Do NOT make the layout mobile responsive. Desktop only.
- Do NOT add a dark mode toggle. The aesthetic is fixed.
- Do NOT add a chat input where the user types messages to agents. The user observes; the agents act.
- Do NOT use a UI component library (no Material, no Chakra, no shadcn). Tailwind utilities + custom components only.
- Do NOT add real Three.js lights, shadow maps, or custom shaders. Lighting is faked with CSS overlays only.
- Do NOT regenerate images at runtime. All static assets come from `/public/assets/`. Photo transformation is the one exception.
- Do NOT use 3D character models. All characters are billboarded 2D sprites.

## Definition of done for frontend

- `npm run dev` works without console errors.
- Full demo flow runs: welcome → name → photo upload → personality → occupation → buildings → data → island reveal → solo artifact → invite specialist → collaboration → artifact card.
- "Load saved island" button works and jumps to the island with the dev's data preloaded.
- Visual style is consistent across all screens (palette, fonts, spacing).
- R3F scene runs at 60fps with no jank.
- Speech bubbles appear and disappear smoothly.
- Artifact card looks beautiful — this is the demo payoff.
- Vercel preview deploy renders correctly.
- Day/night overlay or some atmospheric polish is in place.
