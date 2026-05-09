"use client";

// src/world/state.ts
//
// Zustand store — the API between the backend agent (this file's owner)
// and the frontend agent (Codex). Backend defines actions; frontend reads
// state via useStore(s => ...) selectors and triggers backend behavior by
// calling action methods.
//
// Phase A scope: every type, every initial value, every pure setter is
// real. Backend-dependent actions (anything that needs /api/* calls or
// data files that don't exist yet) throw a descriptive Phase B stub error.
//
// Phase B (later) replaces the stubs with real implementations once the
// agent loops, templates, and devIsland data exist.

import { create } from "zustand";
import type {
  BuildingContext,
  PersonalitySliders,
} from "@/src/agents/prompts";
import {
  buildBuildingFromBaseHousePrompt,
  buildMainAgentSystemPrompt,
  buildPhotoToNpcPrompt,
  buildSoloWelcomePrompt,
  buildWalkStepPrompt,
  personalityToProse,
} from "@/src/agents/prompts";
import { getTemplate } from "@/src/data/templates";
import { getDevIsland } from "@/src/data/devIsland";
import {
  runCollaboration as runCollabFromAgents,
  postChat,
  extractTitle,
} from "@/src/agents/collaborate";
import { runDiscussion as runDiscussionFromAgents } from "@/src/agents/discussion";
import {
  generateGameEvent,
  generateScoldResponse,
} from "@/src/agents/gameEvent";
import {
  detectBackgroundColor,
  removeBackgroundKey,
} from "@/src/lib/chromaKey";
import { fileToBase64, urlToBase64 } from "@/src/lib/spriteSheet";

// Re-export so UI imports types and store from one place.
export type { PersonalitySliders };

// ----- types ----------------------------------------------------------------

export type Step =
  | "welcome"
  | "name"
  | "photo"
  | "walk_preview"
  | "personality"
  | "occupation"
  | "buildings"
  | "data"
  | "island_reveal"
  | "solo_artifact"
  | "invite_specialist"
  | "collaboration"
  | "final_artifact";

export interface BuildingFile {
  name: string;
  size: number;
  type: string;
  /** Full text content for .md uploads. PDF extraction lands later;
   *  PDFs leave this undefined and the click-to-inspect UI shows
   *  metadata only. */
  text?: string;
}

export interface Building extends BuildingContext {
  /** BUILDING_DESCRIPTORS key — "library", "office", "obsidian", etc.
   *  User-created buildings use "user" — no template, no preset sprite. */
  type: string;
  /** R3F world coords (x, y, z); y is typically 0 (ground plane). */
  position: [number, number, number];
  /** /assets/buildings/library.png or a generated data URL. */
  spriteUrl: string;
  /** True once the user accepts this building during onboarding. */
  active?: boolean;
  /** Files dropped into this building during the data step. The
   *  click-to-inspect UI on the island reads from here. */
  files?: BuildingFile[];
}

export interface Specialist {
  occupation: string;
  occupationLabel: string;
  personality: PersonalitySliders;
  characterImageUrl: string;
}

/** A resident agent the user added after onboarding via the Add-Agent flow.
 *  Lives on the island, walks around, has its own occupation and personality.
 *  Independent of the singular `specialist` slot used by collaboration. */
export interface ResidentAgent {
  id: string;
  name: string;
  characterImageUrl: string;
  walkFrames: string[];
  occupation: string;
  occupationLabel: string;
  personality: PersonalitySliders;
  /** Initial spawn position; the resident wanders around this anchor. */
  position: [number, number, number];
}

export type AgentId = "main" | "specialist";

/** Variants of a feed entry. `addFeedEntry` accepts this shape and fills in id + timestamp. */
export type FeedEntryInput =
  | { type: "agent_message"; agent: AgentId; text: string }
  | {
      type: "tool_use";
      agent: "specialist";
      tool: string;
      args: Record<string, unknown>;
    }
  | { type: "tool_result"; agent: "specialist"; tool: string; result: string }
  | { type: "agent_progress"; agent: AgentId; message: string }
  | { type: "artifact_created"; artifactId: string }
  | { type: "error"; message: string };

export type FeedEntry = FeedEntryInput & { id: string; timestamp: number };

export interface CollaborationContext {
  specialistOccupation: string;
  buildingName: string;
  goal: string;
}

export interface ArtifactInput {
  title: string;
  markdown: string;
  source: "solo" | "collaboration";
  collaborationContext?: CollaborationContext;
  /** When set, the artifact appears as an interactive object on the island
   *  at this position (typically near the building it was made about). UI
   *  renders a clickable sprite the user can inspect. Set by the collab
   *  action wrappers; solo-welcome artifacts leave this undefined. */
  worldPosition?: [number, number, number];
}

export interface Artifact extends ArtifactInput {
  id: string;
  createdAt: number;
}

export interface SpeechBubble {
  agentId: AgentId;
  text: string;
}

// ----- game events (overheard agent banter) ---------------------------------

export type GameEventChoiceId = "make_artifact" | "scold" | "dismiss";

export interface GameEventChoice {
  id: GameEventChoiceId;
  label: string;
}

export type GameEventStatus =
  | "teaser"      // event surfaced (notification chip) — dialogue NOT yet generated
  | "loading"     // user opened the modal — generateGameEvent in flight
  | "pending"     // dialogue produced, awaiting user choice
  | "resolving"   // user picked a choice, follow-up running (e.g. scold lines, runDiscussion)
  | "resolved";   // choice complete; surfaced result (or just dismissed)

export interface GameEventLine {
  speaker: AgentId;
  text: string;
}

export interface GameEvent {
  id: string;
  createdAt: number;
  /** The building's data the agents are referencing. */
  buildingName: string;
  /** Short artifact-goal phrasing, used if the user picks make_artifact. */
  topic: string;
  /** 4 initial lines, plus any continuation appended after a "scold". */
  dialogue: GameEventLine[];
  /** Choices the user can pick (excludes "dismiss" — that's the close button). */
  choices: GameEventChoice[];
  status: GameEventStatus;
  /** Set once the user picks a choice (or dismisses). */
  resolvedChoice?: GameEventChoiceId;
  /** If make_artifact was picked, the resulting artifact id. */
  resolvedArtifactId?: string;
}

const NEUTRAL_PERSONALITY: PersonalitySliders = {
  curiosity: 3,
  playfulness: 3,
  optimism: 3,
  conciseness: 3,
  warmth: 3,
};

// ----- state shape ----------------------------------------------------------

/**
 * Which entry path the current session came in through.
 *   - "tutorial" — fresh user going through onboarding (Welcome → Name → Photo → …).
 *   - "demo"     — preset dev island loaded via loadDevIsland(). No onboarding.
 *
 * Codex reads this on the welcome screen + island view to gate the UI:
 * the demo path doesn't show photo upload / personality sliders / building picker
 * because the persona + buildings are already populated.
 */
export type AppMode = "tutorial" | "demo";

export interface AppState {
  // Flow control
  currentStep: Step;
  /** Tutorial vs demo entry path. See AppMode docstring above. */
  mode: AppMode;

  // User & main agent
  userName: string;
  islandName: string;
  characterImageUrl: string;
  personality: PersonalitySliders;
  selfNote: string;
  occupation: string;

  // Buildings
  buildings: Building[];

  // 4-frame walking animation strip for the main NPC, keyed transparent.
  // Empty until generateWalkSheet completes after photo→NPC.
  walkFrames: string[];
  /** Keyed walk sprite sheet (pre-split). Useful for visually verifying that
   *  the gpt-image-1 output has a clean 1×4 layout before splitting into
   *  individual frames. Empty when no walk sheet has been produced. */
  walkSheetUrl: string;

  // Specialist (null until invited)
  specialist: Specialist | null;

  /** Extra agents the user added after onboarding via the Add-Agent flow. */
  residents: ResidentAgent[];

  // Where each agent is currently parked. null = wandering (not assigned).
  // When both agents share a building, runDiscussion auto-fires from
  // assignAgentToBuilding. UI consumes this for sprite parking + side panel.
  placements: Record<AgentId, string | null>;

  // Conversation & artifacts
  feed: FeedEntry[];
  artifacts: Artifact[];
  currentSpeechBubbles: SpeechBubble[];

  // Game events — currentGameEvent drives the bottom-right notification +
  // VN-style modal in the UI; gameEvents is history. Distinct from `feed`
  // because feed is the running collab transcript and shouldn't be cluttered
  // with overheard banter.
  currentGameEvent: GameEvent | null;
  gameEvents: GameEvent[];

  // UI state
  isGenerating: boolean;
  generatingMessage: string;

  // ----- pure setters (Phase A) ---------------------------------------------
  setCurrentStep: (step: Step) => void;
  setUserName: (name: string) => void;
  setIslandName: (name: string) => void;
  setPersonality: (personality: PersonalitySliders) => void;
  setSelfNote: (note: string) => void;
  setOccupation: (occupation: string) => void;
  setBuildings: (buildings: Building[]) => void;
  toggleBuildingActive: (name: string) => void;
  setBuildingContents: (name: string, contents: string) => void;
  setSpecialistDraft: (specialist: Specialist | null) => void;
  clearSpecialist: () => void;
  /** Push a fully-built ResidentAgent onto the island. Returns the assigned id. */
  addResident: (draft: Omit<ResidentAgent, "id">) => string;
  /** Remove a resident by id. */
  removeResident: (id: string) => void;
  setCharacterImageUrl: (url: string) => void;
  addFeedEntry: (entry: FeedEntryInput) => void;
  clearFeed: () => void;
  setSpeechBubble: (agentId: AgentId, text: string) => void;
  clearSpeechBubble: (agentId: AgentId) => void;
  clearAllSpeechBubbles: () => void;
  addArtifact: (artifact: ArtifactInput) => void;
  setGenerating: (isGenerating: boolean, message?: string) => void;
  reset: () => void;
  /** Hydrate the store from src/data/templates.ts. No-op + warns if key is unknown. */
  applyTemplate: (occupationKey: string) => void;
  /** Toggle session mode. Normally set by reset() → "tutorial" and loadDevIsland() → "demo". */
  setMode: (mode: AppMode) => void;
  /** Park an agent at a building. Pass null to free them. When both agents
   *  end up at the same building, runDiscussion auto-fires with a derived
   *  default goal — the user dragged two NPCs together; that's the trigger. */
  assignAgentToBuilding: (
    agentId: AgentId,
    buildingName: string | null
  ) => void;
  /** Sugar for assignAgentToBuilding(agentId, null). */
  freeAgent: (agentId: AgentId) => void;

  // ----- backend-dependent actions (Phase B stubs) --------------------------
  generateNPCFromPhoto: (
    file: File,
    clothesDescription: string
  ) => Promise<void>;
  generateWalkSheet: () => Promise<void>;
  generateBuildingSprites: () => Promise<void>;
  /** Generate a sprite for a single named building from /assets/base_house.png.
   *  Fire-and-forget: the caller doesn't wait. When the keyed result lands,
   *  the building's spriteUrl is updated and the placeholder swaps over. */
  generateBuildingSprite: (buildingName: string) => Promise<void>;
  inviteSpecialist: (
    draft: Omit<Specialist, "characterImageUrl">
  ) => Promise<void>;
  runSoloArtifact: () => Promise<void>;
  runCollaboration: (
    buildingName: string,
    artifactGoal: string
  ) => Promise<void>;
  /** Tightened collaboration variant. Pre-loads the meeting building's
   *  contents into the specialist's prompt, tells the main agent which
   *  buildings the specialist consulted, and salvages instead of erroring
   *  when the specialist exhausts MAX_AGENT_STEPS without finish(). */
  runDiscussion: (
    buildingName: string,
    artifactGoal: string
  ) => Promise<void>;

  // ----- game events --------------------------------------------------------
  /** Surface a new overheard-banter teaser between main + specialist about a
   *  random active building. Creates the event in "teaser" status — the
   *  dialogue is NOT generated until the user clicks "View conversation"
   *  (modal calls loadGameEventDialogue). Throws if no specialist or no
   *  buildings. The UI's notification chip appears on currentGameEvent !== null. */
  triggerGameEvent: (buildingName?: string) => Promise<void>;
  /** Generate the dialogue for the current event. Called from the modal when
   *  the user opens a teaser event. No-op if status !== "teaser". */
  loadGameEventDialogue: () => Promise<void>;
  /** Apply the user's choice on the current event. dismiss = clear without
   *  follow-up. scold = generate 2 chastened lines and append. make_artifact
   *  = run the existing runDiscussion against the event's topic + building,
   *  then mark resolved with the resulting artifact id. */
  respondToGameEvent: (choice: GameEventChoiceId) => Promise<void>;
  /** Clear the current event without applying a choice. Equivalent to
   *  respondToGameEvent("dismiss") for the close-button case. */
  dismissGameEvent: () => void;

  loadDevIsland: () => Promise<void>;
}

// ----- helpers --------------------------------------------------------------

let _idCounter = 0;
const nextId = () =>
  `${Date.now().toString(36)}-${(_idCounter++).toString(36)}`;

const notImplemented = (name: string): Promise<void> =>
  Promise.reject(
    new Error(
      `[state.ts] ${name} is a Phase A stub. Implementation lands in Phase B (after CLAUDE.md steps 5/6/8/9).`
    )
  );

/**
 * Default artifact goal when assignAgentToBuilding auto-fires runDiscussion —
 * the user dragged two NPCs onto a building without typing a goal, so we
 * shape one from (specialist craft × building). Keep these phrasings tight
 * and reusable across buildings.
 */
function deriveDefaultGoal(
  occupation: string | undefined,
  buildingName: string
): string {
  switch (occupation) {
    case "personal_trainer":
      return `a recovery-focused plan grounded in what's at the ${buildingName}`;
    case "writing_partner":
      return `a writing pass grounded in what's at the ${buildingName}`;
    case "planner":
      return `a tight week plan grounded in what's at the ${buildingName}`;
    default:
      return `a useful artifact grounded in what's at the ${buildingName}`;
  }
}

/**
 * World position for an artifact spawned from a collab at `buildingName`.
 * Returns the building's position offset slightly so the sprite sits "in
 * front of the door" rather than overlapping the building. Returns
 * undefined if the building isn't in state (caller treats as no world pos).
 */
function deriveArtifactWorldPosition(
  buildings: Building[],
  buildingName: string
): [number, number, number] | undefined {
  const b = buildings.find((x) => x.name === buildingName);
  if (!b) return undefined;
  const [x, y, z] = b.position;
  // +0.6 in x and +0.5 in z = "next to the door, slightly forward of the
  // building's footprint". Keeps the artifact sprite from clipping into
  // the building geometry.
  return [x + 0.6, y, z + 0.5];
}

interface PostImageBody {
  prompt: string;
  inputImage?: string;
  inputImages?: string[];
  size?: "1024x1024" | "1024x1536" | "1536x1024";
}

interface PostImageResult {
  /** data:image/png;base64,... */
  url: string;
  /** raw base64 (no prefix) */
  base64: string;
}

async function postImage(body: PostImageBody): Promise<PostImageResult> {
  const res = await fetch("/api/image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`/api/image ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = (await res.json()) as
    | PostImageResult
    | { error: { code: string; message: string } };
  if ("error" in data) {
    throw new Error(`/api/image error ${data.error.code}: ${data.error.message}`);
  }
  return data;
}

function freshInitialData(): Pick<
  AppState,
  | "currentStep"
  | "mode"
  | "userName"
  | "islandName"
  | "characterImageUrl"
  | "personality"
  | "selfNote"
  | "occupation"
  | "buildings"
  | "walkFrames"
  | "walkSheetUrl"
  | "specialist"
  | "residents"
  | "placements"
  | "feed"
  | "artifacts"
  | "currentSpeechBubbles"
  | "currentGameEvent"
  | "gameEvents"
  | "isGenerating"
  | "generatingMessage"
> {
  return {
    currentStep: "welcome",
    mode: "tutorial",
    userName: "",
    islandName: "",
    characterImageUrl: "",
    personality: { ...NEUTRAL_PERSONALITY },
    selfNote: "",
    occupation: "",
    buildings: [],
    walkFrames: [],
    walkSheetUrl: "",
    specialist: null,
    residents: [],
    placements: { main: null, specialist: null },
    feed: [],
    artifacts: [],
    currentSpeechBubbles: [],
    currentGameEvent: null,
    gameEvents: [],
    isGenerating: false,
    generatingMessage: "",
  };
}

// ----- store ----------------------------------------------------------------

export const useStore = create<AppState>()((set, get) => ({
  ...freshInitialData(),

  setCurrentStep: (step) => set({ currentStep: step }),

  setUserName: (name) =>
    set((s) => ({
      userName: name,
      // Convenience: seed islandName from the user's name on first set.
      islandName: s.islandName || (name ? `${name}'s Island` : ""),
    })),

  setIslandName: (name) => set({ islandName: name }),
  setPersonality: (personality) => set({ personality }),
  setSelfNote: (note) => set({ selfNote: note }),
  setOccupation: (occupation) => set({ occupation }),

  setBuildings: (buildings) => set({ buildings }),

  toggleBuildingActive: (name) =>
    set((s) => ({
      buildings: s.buildings.map((b) =>
        b.name === name ? { ...b, active: !b.active } : b
      ),
    })),

  setBuildingContents: (name, contents) =>
    set((s) => ({
      buildings: s.buildings.map((b) =>
        b.name === name ? { ...b, contents } : b
      ),
    })),

  setSpecialistDraft: (specialist) => set({ specialist }),
  clearSpecialist: () => set({ specialist: null }),

  addResident: (draft) => {
    const id = nextId();
    set((s) => ({ residents: [...s.residents, { ...draft, id }] }));
    return id;
  },
  removeResident: (id) =>
    set((s) => ({ residents: s.residents.filter((r) => r.id !== id) })),

  setCharacterImageUrl: (url) => set({ characterImageUrl: url }),

  addFeedEntry: (entry) =>
    set((s) => ({
      feed: [
        ...s.feed,
        { ...entry, id: nextId(), timestamp: Date.now() } as FeedEntry,
      ],
    })),

  clearFeed: () => set({ feed: [] }),

  setSpeechBubble: (agentId, text) =>
    set((s) => {
      const others = s.currentSpeechBubbles.filter(
        (b) => b.agentId !== agentId
      );
      return { currentSpeechBubbles: [...others, { agentId, text }] };
    }),

  clearSpeechBubble: (agentId) =>
    set((s) => ({
      currentSpeechBubbles: s.currentSpeechBubbles.filter(
        (b) => b.agentId !== agentId
      ),
    })),

  clearAllSpeechBubbles: () => set({ currentSpeechBubbles: [] }),

  addArtifact: (artifact) =>
    set((s) => ({
      artifacts: [
        ...s.artifacts,
        { ...artifact, id: nextId(), createdAt: Date.now() },
      ],
    })),

  setGenerating: (isGenerating, message) =>
    set({ isGenerating, generatingMessage: message ?? "" }),

  reset: () => set(freshInitialData()),

  applyTemplate: (occupationKey) => {
    const t = getTemplate(occupationKey);
    if (!t) {
      console.warn(
        `[state.ts] applyTemplate(${JSON.stringify(occupationKey)}): no template found, leaving state unchanged.`
      );
      return;
    }
    set({
      occupation: t.occupation,
      personality: { ...t.personality },
      selfNote: t.selfNote,
      buildings: t.buildings.map((b) => ({ ...b })),
    });
  },

  setMode: (mode) => set({ mode }),

  // Records who's parked where AND auto-fires runDiscussion when both agents
  // end up at the same building. The user dragging two NPCs together is the
  // trigger — no explicit "submit" step. The default goal is derived from
  // (specialist occupation × building name) so the artifact lands grounded
  // even though the user didn't type a goal.
  assignAgentToBuilding: (agentId, buildingName) => {
    const before = get().placements;
    const next = { ...before, [agentId]: buildingName };
    set({ placements: next });

    if (!buildingName) return;

    const bothPresent =
      next.main === buildingName && next.specialist === buildingName;
    if (!bothPresent) return;

    // Don't double-fire if a discussion is already running for this building.
    const s = get();
    if (s.isGenerating) return;

    const goal = deriveDefaultGoal(s.specialist?.occupation, buildingName);
    void s.runDiscussion(buildingName, goal);
  },
  freeAgent: (agentId) =>
    set((s) => ({
      placements: { ...s.placements, [agentId]: null },
    })),

  // ----- Phase B stubs (image generation paths still pending) --------------
  generateBuildingSprites: () => notImplemented("generateBuildingSprites"),
  inviteSpecialist: () => notImplemented("inviteSpecialist"),

  // ----- Phase B (real, image-generation paths) ---------------------------

  generateNPCFromPhoto: async (file, clothesDescription) => {
    set({
      isGenerating: true,
      generatingMessage: "Sketching your character…",
    });
    try {
      const [baseStaticB64, userPhotoB64] = await Promise.all([
        urlToBase64("/assets/base/static.png"),
        fileToBase64(file),
      ]);
      const result = await postImage({
        prompt: buildPhotoToNpcPrompt(clothesDescription.trim()),
        inputImages: [baseStaticB64, userPhotoB64],
        size: "1024x1536",
      });
      const detected = await detectBackgroundColor(result.url);
      const keyed = await removeBackgroundKey(result.url, detected);
      set({ characterImageUrl: keyed });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      get().addFeedEntry({
        type: "error",
        message: `generateNPCFromPhoto: ${message}`,
      });
      throw e;
    } finally {
      set({ isGenerating: false, generatingMessage: "" });
    }
  },

  generateWalkSheet: async () => {
    const characterUrl = get().characterImageUrl;
    if (!characterUrl) {
      throw new Error(
        "generateWalkSheet: characterImageUrl is empty. Run generateNPCFromPhoto first."
      );
    }
    set({
      isGenerating: true,
      generatingMessage: "Teaching them to walk…",
    });
    try {
      const characterB64 = await urlToBase64(characterUrl);

      // Two parallel single-pose calls: left-leg-planted stride and
      // right-leg-planted stride. gpt-image-1 doesn't reliably produce a
      // multi-pose grid in one shot, but it lands a single targeted pose
      // cleanly. The static sprite (already in characterImageUrl) becomes
      // frames 0 and 2 of the cycle — the four-frame loop
      // [static, leftStep, static, rightStep] reads as walking at game
      // camera distance: idle → step → idle → step.
      const [leftStepRes, rightStepRes] = await Promise.all([
        postImage({
          prompt: buildWalkStepPrompt("left"),
          inputImages: [characterB64],
          size: "1024x1024",
        }),
        postImage({
          prompt: buildWalkStepPrompt("right"),
          inputImages: [characterB64],
          size: "1024x1024",
        }),
      ]);

      const [leftStepKeyed, rightStepKeyed] = await Promise.all([
        (async () => {
          const detected = await detectBackgroundColor(leftStepRes.url);
          return removeBackgroundKey(leftStepRes.url, detected);
        })(),
        (async () => {
          const detected = await detectBackgroundColor(rightStepRes.url);
          return removeBackgroundKey(rightStepRes.url, detected);
        })(),
      ]);

      const frames = [
        characterUrl,
        leftStepKeyed,
        characterUrl,
        rightStepKeyed,
      ];
      set({ walkFrames: frames, walkSheetUrl: "" });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      get().addFeedEntry({
        type: "error",
        message: `generateWalkSheet: ${message}`,
      });
      throw e;
    } finally {
      set({ isGenerating: false, generatingMessage: "" });
    }
  },

  generateBuildingSprite: async (buildingName) => {
    // Fire-and-forget per-building sprite generation. Doesn't toggle
    // isGenerating so the user can keep adding more buildings while the API
    // works. When the keyed result lands, the building's spriteUrl is
    // patched in place and the placeholder swaps to the AI sprite.
    const target = get().buildings.find((b) => b.name === buildingName);
    if (!target) {
      console.warn(
        `[state.ts] generateBuildingSprite: no building named "${buildingName}".`
      );
      return;
    }
    if (target.spriteUrl) return; // already has one — don't redo

    try {
      const baseHouseB64 = await urlToBase64("/assets/base_house.png");
      const result = await postImage({
        prompt: buildBuildingFromBaseHousePrompt(
          target.name,
          target.summary || ""
        ),
        inputImages: [baseHouseB64],
        size: "1024x1024",
      });
      // Store the RAW magenta-bg URL. Building.tsx renders via
      // useChromaKeyedAsset, which detects the actual bg color and keys at
      // render time — pre-keying here would double-key (the keyed PNG's
      // corner samples come back as ~(0,0,0,0), so the second pass would
      // erase any near-black pixels in the building).
      set((s) => ({
        buildings: s.buildings.map((b) =>
          b.name === buildingName ? { ...b, spriteUrl: result.url } : b
        ),
      }));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.warn(
        `[state.ts] generateBuildingSprite("${buildingName}") failed:`,
        message
      );
      get().addFeedEntry({
        type: "error",
        message: `Building sprite for "${buildingName}" failed: ${message}`,
      });
    }
  },

  // ----- Phase B (real, agent-backed) --------------------------------------

  runSoloArtifact: async () => {
    const s = get();
    const main = {
      name: s.userName,
      islandName: s.islandName,
      occupation: s.occupation,
      personalityProse: personalityToProse(s.personality),
      selfNote: s.selfNote,
      buildings: s.buildings
        .filter((b) => b.active !== false)
        .map((b) => ({ name: b.name, summary: b.summary, contents: b.contents })),
    };
    set({
      isGenerating: true,
      generatingMessage: "Sketching your welcome…",
      currentStep: "solo_artifact",
    });
    try {
      const md = await postChat("/api/chat", {
        systemPrompt: buildMainAgentSystemPrompt(main),
        userMessage: buildSoloWelcomePrompt(s.islandName || "your island"),
      });
      const title = extractTitle(md, `Welcome to ${s.islandName || "your island"}`);
      get().addArtifact({ title, markdown: md, source: "solo" });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      get().addFeedEntry({ type: "error", message });
    } finally {
      set({ isGenerating: false, generatingMessage: "" });
    }
  },

  runCollaboration: async (buildingName, artifactGoal) => {
    const s = get();
    if (!s.specialist) {
      const message = "[state.ts] runCollaboration: no specialist invited yet.";
      get().addFeedEntry({ type: "error", message });
      throw new Error(message);
    }
    const main = {
      name: s.userName,
      islandName: s.islandName,
      occupation: s.occupation,
      personalityProse: personalityToProse(s.personality),
      selfNote: s.selfNote,
      buildings: s.buildings
        .filter((b) => b.active !== false)
        .map((b) => ({ name: b.name, summary: b.summary, contents: b.contents })),
    };
    const specialist = {
      occupation: s.specialist.occupation,
      occupationLabel: s.specialist.occupationLabel,
      userName: s.userName,
      personalityProse: personalityToProse(s.specialist.personality),
    };
    const specialistOcc = s.specialist.occupation;

    set({
      isGenerating: true,
      generatingMessage: "They're meeting at the building…",
      currentStep: "collaboration",
    });
    try {
      await runCollabFromAgents({
        main,
        specialist,
        buildings: main.buildings,
        buildingName,
        artifactGoal,
        onEvent: (e) => {
          if (e.type === "turn_start") {
            get().setGenerating(true, e.message);
          } else if (e.type === "agent_message") {
            get().addFeedEntry({
              type: "agent_message",
              agent: e.agent,
              text: e.text,
            });
            get().setSpeechBubble(e.agent, e.text);
          } else if (e.type === "tool_call") {
            get().addFeedEntry({
              type: "tool_use",
              agent: "specialist",
              tool: e.name,
              args: e.args,
            });
          } else if (e.type === "tool_result") {
            get().addFeedEntry({
              type: "tool_result",
              agent: "specialist",
              tool: e.name,
              result: e.result,
            });
          } else if (e.type === "artifact") {
            get().addArtifact({
              title: e.title,
              markdown: e.markdown,
              source: "collaboration",
              collaborationContext: {
                specialistOccupation: specialistOcc,
                buildingName,
                goal: artifactGoal,
              },
              worldPosition: deriveArtifactWorldPosition(
                get().buildings,
                buildingName
              ),
            });
            get().clearAllSpeechBubbles();
            get().setCurrentStep("final_artifact");
          } else if (e.type === "error") {
            get().addFeedEntry({ type: "error", message: e.message });
          }
        },
      });
    } finally {
      set({ isGenerating: false, generatingMessage: "" });
    }
  },

  runDiscussion: async (buildingName, artifactGoal) => {
    const s = get();
    if (!s.specialist) {
      const message = "[state.ts] runDiscussion: no specialist invited yet.";
      get().addFeedEntry({ type: "error", message });
      throw new Error(message);
    }
    const main = {
      name: s.userName,
      islandName: s.islandName,
      occupation: s.occupation,
      personalityProse: personalityToProse(s.personality),
      selfNote: s.selfNote,
      buildings: s.buildings
        .filter((b) => b.active !== false)
        .map((b) => ({ name: b.name, summary: b.summary, contents: b.contents })),
    };
    const specialist = {
      occupation: s.specialist.occupation,
      occupationLabel: s.specialist.occupationLabel,
      userName: s.userName,
      personalityProse: personalityToProse(s.specialist.personality),
    };
    const specialistOcc = s.specialist.occupation;

    set({
      isGenerating: true,
      generatingMessage: "They're meeting at the building…",
      currentStep: "collaboration",
    });
    try {
      await runDiscussionFromAgents({
        main,
        specialist,
        buildings: main.buildings,
        buildingName,
        artifactGoal,
        onEvent: (e) => {
          if (e.type === "turn_start") {
            get().setGenerating(true, e.message);
          } else if (e.type === "agent_message") {
            get().addFeedEntry({
              type: "agent_message",
              agent: e.agent,
              text: e.text,
            });
            get().setSpeechBubble(e.agent, e.text);
          } else if (e.type === "tool_call") {
            get().addFeedEntry({
              type: "tool_use",
              agent: "specialist",
              tool: e.name,
              args: e.args,
            });
          } else if (e.type === "tool_result") {
            get().addFeedEntry({
              type: "tool_result",
              agent: "specialist",
              tool: e.name,
              result: e.result,
            });
          } else if (e.type === "artifact") {
            get().addArtifact({
              title: e.title,
              markdown: e.markdown,
              source: "collaboration",
              collaborationContext: {
                specialistOccupation: specialistOcc,
                buildingName,
                goal: artifactGoal,
              },
              worldPosition: deriveArtifactWorldPosition(
                get().buildings,
                buildingName
              ),
            });
            get().clearAllSpeechBubbles();
            get().setCurrentStep("final_artifact");
          } else if (e.type === "error") {
            get().addFeedEntry({ type: "error", message: e.message });
          }
        },
      });
    } finally {
      set({ isGenerating: false, generatingMessage: "" });
    }
  },

  // ----- game events --------------------------------------------------------

  triggerGameEvent: async (buildingName) => {
    const s = get();
    if (!s.specialist) {
      const message = "[state.ts] triggerGameEvent: no specialist invited yet.";
      get().addFeedEntry({ type: "error", message });
      throw new Error(message);
    }
    // If a current event is still on screen, don't clobber it. UI should
    // dismiss or resolve first.
    if (s.currentGameEvent && s.currentGameEvent.status !== "resolved") {
      return;
    }
    const activeBuildings = s.buildings.filter((b) => b.active !== false);
    if (activeBuildings.length === 0) {
      const message = "[state.ts] triggerGameEvent: no active buildings.";
      get().addFeedEntry({ type: "error", message });
      throw new Error(message);
    }
    const target = buildingName
      ? activeBuildings.find((b) => b.name === buildingName) ?? activeBuildings[0]
      : activeBuildings[Math.floor(Math.random() * activeBuildings.length)];

    // No API call here — just create the teaser. Dialogue is generated lazily
    // when the user opens the modal via loadGameEventDialogue.
    const event: GameEvent = {
      id: nextId(),
      createdAt: Date.now(),
      buildingName: target.name,
      topic: "",
      dialogue: [],
      choices: [
        { id: "make_artifact", label: "Make it an artifact" },
        { id: "scold", label: "Scold them" },
      ],
      status: "teaser",
    };
    set((cur) => ({
      currentGameEvent: event,
      gameEvents: [...cur.gameEvents, event],
    }));
  },

  loadGameEventDialogue: async () => {
    const s = get();
    const event = s.currentGameEvent;
    if (!event) return;
    if (event.status !== "teaser") return;
    if (!s.specialist) {
      const message = "[state.ts] loadGameEventDialogue: no specialist.";
      get().addFeedEntry({ type: "error", message });
      throw new Error(message);
    }
    const target = s.buildings.find((b) => b.name === event.buildingName);
    if (!target) {
      const message = `[state.ts] loadGameEventDialogue: building '${event.buildingName}' missing.`;
      get().addFeedEntry({ type: "error", message });
      throw new Error(message);
    }

    // Flip to "loading" so re-entry from useEffect double-fires no-op.
    set((cur) =>
      cur.currentGameEvent && cur.currentGameEvent.id === event.id
        ? { currentGameEvent: { ...cur.currentGameEvent, status: "loading" } }
        : {}
    );
    try {
      const result = await generateGameEvent({
        userName: s.userName,
        specialistOccupationLabel: s.specialist.occupationLabel,
        building: {
          name: target.name,
          summary: target.summary,
          contents: target.contents,
        },
        mainPersonalityProse: personalityToProse(s.personality),
        specialistPersonalityProse: personalityToProse(s.specialist.personality),
      });
      set((cur) => {
        if (!cur.currentGameEvent || cur.currentGameEvent.id !== event.id) {
          return {};
        }
        const filled: GameEvent = {
          ...cur.currentGameEvent,
          topic: result.topic,
          dialogue: result.dialogue,
          status: "pending",
        };
        return {
          currentGameEvent: filled,
          gameEvents: cur.gameEvents.map((ev) =>
            ev.id === filled.id ? filled : ev
          ),
        };
      });
    } catch (e) {
      // Roll back to teaser so the user can retry by re-opening.
      set((cur) =>
        cur.currentGameEvent && cur.currentGameEvent.id === event.id
          ? { currentGameEvent: { ...cur.currentGameEvent, status: "teaser" } }
          : {}
      );
      const message = e instanceof Error ? e.message : String(e);
      get().addFeedEntry({
        type: "error",
        message: `loadGameEventDialogue: ${message}`,
      });
      throw e;
    }
  },

  respondToGameEvent: async (choice) => {
    const s = get();
    const event = s.currentGameEvent;
    if (!event) return;

    if (choice === "dismiss") {
      const resolved: GameEvent = {
        ...event,
        status: "resolved",
        resolvedChoice: "dismiss",
      };
      set((cur) => ({
        currentGameEvent: null,
        gameEvents: cur.gameEvents.map((e) => (e.id === event.id ? resolved : e)),
      }));
      return;
    }

    // Mark resolving so UI can disable buttons / show a spinner.
    const resolvingEvent: GameEvent = { ...event, status: "resolving" };
    set((cur) => ({
      currentGameEvent: resolvingEvent,
      gameEvents: cur.gameEvents.map((e) =>
        e.id === event.id ? resolvingEvent : e
      ),
    }));

    try {
      if (choice === "scold") {
        if (!s.specialist) {
          throw new Error("respondToGameEvent(scold): specialist missing.");
        }
        const extra = await generateScoldResponse({
          userName: s.userName,
          specialistOccupationLabel: s.specialist.occupationLabel,
          buildingName: event.buildingName,
          priorDialogue: event.dialogue,
        });
        const resolved: GameEvent = {
          ...event,
          dialogue: [...event.dialogue, ...extra],
          status: "resolved",
          resolvedChoice: "scold",
        };
        set((cur) => ({
          currentGameEvent: resolved,
          gameEvents: cur.gameEvents.map((e) =>
            e.id === event.id ? resolved : e
          ),
        }));
      } else if (choice === "make_artifact") {
        // Reuse the existing tightened collaboration pipeline. This will
        // produce an artifact via addArtifact and flip currentStep, just
        // like the normal collab path. UI may want to close the game-event
        // modal once this is invoked — that's its choice.
        const beforeCount = get().artifacts.length;
        await get().runDiscussion(event.buildingName, event.topic);
        const after = get().artifacts;
        const newArtifact = after[beforeCount];
        const resolved: GameEvent = {
          ...event,
          status: "resolved",
          resolvedChoice: "make_artifact",
          resolvedArtifactId: newArtifact?.id,
        };
        set((cur) => ({
          // Clear the modal — the artifact reveal is the next moment.
          currentGameEvent: null,
          gameEvents: cur.gameEvents.map((e) =>
            e.id === event.id ? resolved : e
          ),
        }));
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      get().addFeedEntry({
        type: "error",
        message: `respondToGameEvent(${choice}): ${message}`,
      });
      // Roll status back so the user can retry.
      set((cur) => ({
        currentGameEvent: cur.currentGameEvent
          ? { ...cur.currentGameEvent, status: "pending" }
          : null,
        gameEvents: cur.gameEvents.map((e) =>
          e.id === event.id ? { ...e, status: "pending" } : e
        ),
      }));
      throw e;
    }
  },

  dismissGameEvent: () => {
    const event = get().currentGameEvent;
    if (!event) return;
    const resolved: GameEvent = {
      ...event,
      status: "resolved",
      resolvedChoice: "dismiss",
    };
    set((cur) => ({
      currentGameEvent: null,
      gameEvents: cur.gameEvents.map((e) => (e.id === event.id ? resolved : e)),
    }));
  },

  loadDevIsland: async () => {
    const island = getDevIsland();
    set({
      ...freshInitialData(),
      mode: "demo",
      userName: island.userName,
      islandName: island.islandName,
      occupation: island.occupation,
      personality: { ...island.personality },
      selfNote: island.selfNote,
      characterImageUrl: island.characterImageUrl,
      buildings: island.buildings.map((b) => ({ ...b })),
      specialist: {
        ...island.specialist,
        personality: { ...island.specialist.personality },
      },
      currentStep: "island_reveal",
    });
  },
}));
