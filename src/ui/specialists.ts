// src/ui/specialists.ts
//
// Frontend-side specialist registry. Templates own the *suggestions* per
// occupation (which keys to offer, with what reason). This file owns the
// per-key *visual + persona defaults* the UI feeds into setSpecialistDraft.
// Backend's `inviteSpecialist` is still a Phase B stub, so until it lands,
// we hand-build the Specialist record here from these defaults.

import type { PersonalitySliders } from "@/src/world/state";

export interface SpecialistEntry {
  occupation: string;
  occupationLabel: string;
  /** Path under /public. Falls back to FallbackSprite if missing. */
  characterImageUrl: string;
  personality: PersonalitySliders;
  /** Short blurb shown on the picker card. */
  tagline: string;
}

export const SPECIALISTS: Record<string, SpecialistEntry> = {
  personal_trainer: {
    occupation: "personal_trainer",
    occupationLabel: "Personal Trainer",
    characterImageUrl: "/assets/characters/personal-trainer.png",
    personality: {
      curiosity: 3,
      playfulness: 4,
      optimism: 5,
      conciseness: 4,
      warmth: 5,
    },
    tagline: "Energetic, kind, no-nonsense about recovery.",
  },
  writing_partner: {
    occupation: "writing_partner",
    occupationLabel: "Writing Partner",
    characterImageUrl: "/assets/characters/writing-partner.png",
    personality: {
      curiosity: 5,
      playfulness: 4,
      optimism: 4,
      conciseness: 2,
      warmth: 4,
    },
    tagline: "Curious reader, generous editor, finds the line.",
  },
  researcher: {
    occupation: "researcher",
    occupationLabel: "Researcher",
    characterImageUrl: "/assets/characters/researcher.png",
    personality: {
      curiosity: 5,
      playfulness: 2,
      optimism: 3,
      conciseness: 4,
      warmth: 3,
    },
    tagline: "Methodical, sharp, asks the next question.",
  },
  marketer: {
    occupation: "marketer",
    occupationLabel: "Marketer",
    characterImageUrl: "/assets/characters/marketer.png",
    personality: {
      curiosity: 4,
      playfulness: 5,
      optimism: 4,
      conciseness: 3,
      warmth: 4,
    },
    tagline: "Storyteller. Finds the thread that connects.",
  },
  founder: {
    occupation: "founder",
    occupationLabel: "Founder",
    characterImageUrl: "/assets/characters/founder.png",
    personality: {
      curiosity: 4,
      playfulness: 4,
      optimism: 5,
      conciseness: 4,
      warmth: 3,
    },
    tagline: "Decisive, big-picture, ruthless about priorities.",
  },
  designer: {
    occupation: "designer",
    occupationLabel: "Designer",
    characterImageUrl: "/assets/characters/designer.png",
    personality: {
      curiosity: 4,
      playfulness: 5,
      optimism: 4,
      conciseness: 3,
      warmth: 4,
    },
    tagline: "Visual thinker, sees the structure others miss.",
  },
  software_engineer: {
    occupation: "software_engineer",
    occupationLabel: "Software Engineer",
    characterImageUrl: "/assets/characters/software-engineer.png",
    personality: {
      curiosity: 4,
      playfulness: 3,
      optimism: 3,
      conciseness: 4,
      warmth: 3,
    },
    tagline: "Pragmatic, builds in the small, ships.",
  },
};

/** Used when the active occupation has no template/suggestions. */
export const DEFAULT_SPECIALIST_KEYS: readonly string[] = [
  "personal_trainer",
  "writing_partner",
  "researcher",
];

export function getSpecialist(key: string): SpecialistEntry | undefined {
  return SPECIALISTS[key];
}
