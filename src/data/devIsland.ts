// src/data/devIsland.ts
//
// The personal-demo island. Hit "Load saved island" on the welcome screen
// and the store hydrates from getDevIsland() — no onboarding, no photo
// upload, straight to the island reveal.
//
// Composition:
//   - Wellness Hut contents: wellness Memory Pack records via
//     summarizeMemoriesForAgent(getGymMemories())
//   - Obsidian Cottage contents: notes Memory Pack records via
//     summarizeObsidianMemoriesForAgent(getObsidianMemories())
//   - Memory Library: small hand-authored building for breadth in the
//     solo-welcome artifact
//
// Both Memory Packs are placeholders for real external integrations. They
// can be regenerated from real source data via the converter scripts:
//   - scripts/convertDailyHabitsToIslandMemory.ts (Kaggle wellness CSV → gym pack)
//   - scripts/convertObsidianNotesToMemoryPack.ts (.md vault → obsidian pack)
//
// The persona constants below are sensible defaults; change in one place
// to retarget the demo at a different person.

import {
  getGymMemories,
  summarizeMemoriesForAgent,
} from "./getGymMemories";
import {
  getObsidianMemories,
  summarizeObsidianMemoriesForAgent,
} from "./getObsidianMemories";
import {
  getSpecialistTemplate,
  toSpecialist,
} from "./specialistTemplates";
import { BUILDING_TYPES } from "@/src/world/buildings";
import type { Building, Specialist } from "@/src/world/state";
import type { PersonalitySliders } from "@/src/agents/prompts";

// ----- persona --------------------------------------------------------------

export const DEV_ISLAND_PERSONA = {
  userName: "Quinn",
  islandName: "Quinn's Island",
  occupation: "founder",
  occupationLabel: "Founder",
  selfNote:
    "Building Tomodachi for the OpenAI hackathon. Trying not to skip workouts during crunch.",
  characterImageUrl: "/assets/base/dev.png",
  personality: {
    curiosity: 1,
    playfulness: 2,
    optimism: 2,
    conciseness: 2,
    warmth: 2,
  } satisfies PersonalitySliders,
} as const;

// ----- shape ---------------------------------------------------------------

export interface DevIsland {
  userName: string;
  islandName: string;
  occupation: string;
  occupationLabel: string;
  personality: PersonalitySliders;
  selfNote: string;
  characterImageUrl: string;
  buildings: Building[];
  /** Pre-staged specialist on the demo island — Personal Trainer by default. */
  specialist: Specialist;
}

// ----- building factory (mirrors templates.ts) ------------------------------

function makeBuilding(
  type: string,
  position: [number, number, number],
  summary: string,
  contents: string,
  nameOverride?: string
): Building {
  const def = BUILDING_TYPES[type];
  return {
    type,
    name: nameOverride ?? def?.defaultName ?? type,
    summary,
    contents,
    position,
    spriteUrl: def?.spriteUrl ?? `/assets/buildings/${type}.png`,
    active: true,
  };
}

// ----- Library content (hand-authored) --------------------------------------

const LIBRARY_CONTENTS = `Currently reading:
- "Designing Data-Intensive Applications" by Martin Kleppmann — finally on ch. 11 (stream processing). Two years of attempting this.
- "How to Take Smart Notes" by Sönke Ahrens — re-reading because the Tomodachi Obsidian building inheritance pattern is basically a slipbox.

Project notes I keep coming back to:
- The OpenAI Cookbook entry on tool-using agents — the loop pattern in src/agents/agentLoop.ts is descended from this.
- Anthropic's "Effective agents" post — the warning against over-tooling really stuck. Three tools max for the specialist (list_buildings, read_building, finish).

Open question:
- Is there a way to test agent collaboration without burning real API budget every iteration? Maybe a recorded transcript replay mode, but that defeats the point of testing. Living with it for now.`;

// ----- Calendar content (hand-authored) -------------------------------------

const CALENDAR_CONTENTS = `This week:
- Mon — OpenAI hackathon kickoff call, 9:00.
- Tue — investor coffee, 10:30.
- Wed — pair-programming with Mia on the agent loop, 14:00.
- Thu — demo dry-run with the team, 16:00.
- Fri — Tomodachi submission deadline, 17:00.

Recurring:
- Daily standup, 9:30.
- Weekly retro, Friday 16:30.
- Gym block, Mon/Wed/Fri 7:00 (skipped twice this week).

Upcoming:
- Sat — actual rest day. No demo work. Trying to mean it this time.
- Sun — long walk + read at the Library.`;

// ----- main composer --------------------------------------------------------

export function getDevIsland(): DevIsland {
  const gymMemories = getGymMemories();
  const gymContents =
    gymMemories.length > 0
      ? summarizeMemoriesForAgent(gymMemories)
      : "(no wellness records loaded yet — run scripts/convertDailyHabitsToIslandMemory.ts)";
  const gymSummary =
    gymMemories.length > 0
      ? `${gymMemories.length} recent wellness entries (sleep, steps, mood, energy).`
      : "Wellness records pending.";

  const obsidianMemories = getObsidianMemories();
  const obsidianContents =
    obsidianMemories.length > 0
      ? summarizeObsidianMemoriesForAgent(obsidianMemories)
      : "(no Obsidian notes loaded yet — run scripts/convertObsidianNotesToMemoryPack.ts)";
  // Surface the high-value threads in the summary so specialist agents
  // (e.g. Personal Trainer doing list_buildings) immediately see this
  // building has relevant data — protein/cardio targets, sleep tracking,
  // not just generic "journal entries."
  const obsidianSummary =
    obsidianMemories.length > 0
      ? `${obsidianMemories.length} recent vault notes — daily journal, goals tracking (protein target, cardio log), Q4 OKRs, idea sketches.`
      : "Obsidian notes pending.";

  // Tight side-by-side row at z=-0.5. 1.5-unit centers so 4 buildings fit
  // ~4.5 units wide — comfortable with the orthographic [10,10,10] camera
  // and leaves the character's home position [0, 0, 0.3] just in front.
  const buildings: Building[] = [
    makeBuilding(
      "library",
      [-2.25, 0, -0.5],
      "Currently reading + project notes I keep returning to.",
      LIBRARY_CONTENTS
    ),
    makeBuilding(
      "calendar",
      [-0.75, 0, -0.5],
      "This week's schedule, recurring blocks, and what's actually moving.",
      CALENDAR_CONTENTS
    ),
    makeBuilding(
      "gym",
      [0.75, 0, -0.5],
      gymSummary,
      gymContents
    ),
    makeBuilding(
      "obsidian",
      [2.25, 0, -0.5],
      obsidianSummary,
      obsidianContents
    ),
  ];

  // Pre-stage the Personal Trainer specialist so the demo island lands on
  // /island_reveal with the trainer already present — no manual invite step
  // needed before runCollaboration. Falls back to a hand-built record if
  // (for any reason) the template isn't registered.
  const trainerTemplate = getSpecialistTemplate("personal_trainer");
  const specialist: Specialist = trainerTemplate
    ? toSpecialist(trainerTemplate)
    : {
        occupation: "personal_trainer",
        occupationLabel: "Personal Trainer",
        personality: {
          curiosity: 3,
          playfulness: 3,
          optimism: 3,
          conciseness: 2,
          warmth: 2,
        },
        characterImageUrl: "/assets/characters/personal-trainer.png",
      };

  return {
    userName: DEV_ISLAND_PERSONA.userName,
    islandName: DEV_ISLAND_PERSONA.islandName,
    occupation: DEV_ISLAND_PERSONA.occupation,
    occupationLabel: DEV_ISLAND_PERSONA.occupationLabel,
    personality: { ...DEV_ISLAND_PERSONA.personality },
    selfNote: DEV_ISLAND_PERSONA.selfNote,
    characterImageUrl: DEV_ISLAND_PERSONA.characterImageUrl,
    buildings,
    specialist,
  };
}
