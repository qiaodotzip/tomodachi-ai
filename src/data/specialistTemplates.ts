// src/data/specialistTemplates.ts
//
// Data-side specialist registry. Mirrors the 3 craft entries in
// src/agents/prompts.ts:OCCUPATION_CRAFT — personal_trainer, writing_partner,
// planner — so any flow that wants a pre-defined Specialist record (the
// dev island, future tutorial-flow invite, debug page) reuses the same
// shape and the agent system actually has craft to invoke.
//
// Slider values match the personalityToProse direction (1 = lean to first
// pole, 5 = lean to second pole, 3 = balanced) so each specialist's prose
// in the system prompt aligns with their OCCUPATION_CRAFT block and
// PROJECT.md vibe.
//
// Sprite paths are placeholders under /assets/characters/ — Step 11 (asset
// gen) populates them. The frontend falls back to a colored quad when the
// PNG 404s, so demo flows work today.
//
// Note: Codex maintains a separate UI-side registry at src/ui/specialists.ts
// with a broader 7-entry list. The two have diverged (their list includes
// occupations that don't have OCCUPATION_CRAFT entries on the backend).
// Reconciling is a follow-up; both files coexist for now.

import type { Specialist } from "@/src/world/state";

export interface SpecialistTemplate extends Specialist {
  /** Optional one-line UI tagline (mirrors Codex's UI registry shape). */
  tagline: string;
}

export const SPECIALIST_TEMPLATES: Record<string, SpecialistTemplate> = {
  personal_trainer: {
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
    tagline: "Reads the data. Pushes back when it says rest.",
  },

  writing_partner: {
    occupation: "writing_partner",
    occupationLabel: "Writing Partner",
    personality: {
      curiosity: 2,
      playfulness: 3,
      optimism: 3,
      conciseness: 3,
      warmth: 2,
    },
    characterImageUrl: "/assets/characters/writing-partner.png",
    tagline: "Asks one good question instead of five.",
  },

  planner: {
    occupation: "planner",
    occupationLabel: "Planner",
    personality: {
      curiosity: 3,
      playfulness: 4,
      optimism: 3,
      conciseness: 1,
      warmth: 3,
    },
    characterImageUrl: "/assets/characters/planner.png",
    tagline: "Doesn't pad. Names the next concrete move.",
  },
};

export function getSpecialistTemplate(
  key: string
): SpecialistTemplate | undefined {
  return SPECIALIST_TEMPLATES[key];
}

/** Stable ordering for any UI dropdowns / pickers driven by this registry. */
export const SPECIALIST_TEMPLATE_KEYS: ReadonlyArray<
  keyof typeof SPECIALIST_TEMPLATES
> = ["personal_trainer", "writing_partner", "planner"];

/**
 * Strip the UI-only fields and return just the canonical Specialist record
 * the store consumes. Used by devIsland (and future tutorial-invite flow)
 * when populating state.specialist.
 */
export function toSpecialist(template: SpecialistTemplate): Specialist {
  return {
    occupation: template.occupation,
    occupationLabel: template.occupationLabel,
    personality: { ...template.personality },
    characterImageUrl: template.characterImageUrl,
  };
}
