// src/data/templates.ts
//
// Four hand-authored occupation templates used by the onboarding flow.
// User picks one of {Student, Founder, Researcher, Writer} per PROJECT.md
// line 41; state.applyTemplate(key) hydrates the store with sensible
// defaults the user can then tweak (toggle buildings, edit per-building
// data, replace selfNote, etc.).
//
// CLAUDE.md task #5: rich, demo-quality mock data, not lorem ipsum.
// The contents fields are read by both:
//   - the main agent's solo-welcome artifact (buildSoloWelcomePrompt)
//   - any specialist that does read_building during a collaboration loop
// so the specifics here directly shape what the demo's first artifact
// looks like.
//
// Buildings drawn from the 5-type catalog: library, office, studio,
// obsidian, gym. Wellness data for the Gym building on the dev island
// comes from src/data/getGymMemories.ts (real Kaggle records). On
// templates we use mock-but-rich content authored here.

import type { Building } from "@/src/world/state";
import type { PersonalitySliders } from "@/src/agents/prompts";
import { BUILDING_TYPES } from "@/src/world/buildings";

export interface SpecialistSuggestion {
  /** Matches an OCCUPATION_CRAFT key in src/agents/prompts.ts */
  occupation: string;
  occupationLabel: string;
  /** Shown in the UI when offering specialists, e.g. "for sleep and recovery during midterm crunch" */
  reason: string;
}

export interface OccupationTemplate {
  /** User occupation slug. Not consulted by OCCUPATION_CRAFT (those are specialist-only). */
  occupation: string;
  occupationLabel: string;
  personality: PersonalitySliders;
  selfNote: string;
  buildings: Building[];
  suggestedSpecialists: SpecialistSuggestion[];
}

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

// Specialist suggestions are drawn from the 3-specialist set:
// personal_trainer, writing_partner, planner.

const SPEC_PERSONAL_TRAINER = (reason: string): SpecialistSuggestion => ({
  occupation: "personal_trainer",
  occupationLabel: "Personal Trainer",
  reason,
});

const SPEC_WRITING_PARTNER = (reason: string): SpecialistSuggestion => ({
  occupation: "writing_partner",
  occupationLabel: "Writing Partner",
  reason,
});

const SPEC_PLANNER = (reason: string): SpecialistSuggestion => ({
  occupation: "planner",
  occupationLabel: "Planner",
  reason,
});

// =============================================================================
// STUDENT — Maya, pre-med second year, midterm crunch
// =============================================================================

const STUDENT: OccupationTemplate = {
  occupation: "student",
  occupationLabel: "Student",
  personality: {
    curiosity: 1,    // very curious
    playfulness: 3,
    optimism: 2,
    conciseness: 3,
    warmth: 3,
  },
  selfNote: "Pre-med, second year. Trying not to burn out before finals.",
  suggestedSpecialists: [
    SPEC_PERSONAL_TRAINER("for sleep and recovery during midterm crunch"),
    SPEC_PLANNER("to map out the next 4 weeks of exam prep"),
    SPEC_WRITING_PARTNER("for essay-style exam questions and personal statements"),
  ],
  buildings: [
    makeBuilding(
      "library",
      [-2, 0, -0.5],
      "Where I study — biochem and anatomy textbooks, flashcards, exam timeline.",
      `Active subjects:
- Biochem (midterm Oct 21, ~120 pages of metabolism notes)
- Anatomy (lab quiz weekly; struggling with the brachial plexus)
- Statistics (manageable, mostly homework)

Study habits:
- Pomodoro 25/5 working well
- About 2h/day focused study, mostly evenings
- Spaced repetition via Anki — kept it up for 14 days

Open question: active recall vs re-reading. I default to re-reading but suspect that's hurting retention.

Saturday study group: Priya, Jonah, Sam — meet at 10am.`
    ),
    makeBuilding(
      "obsidian",
      [2, 0, -0.5],
      "Daily journal — what I tried today, what stuck, what I avoided.",
      `--- vault/journal/oct-12.md ---
Tried switching anatomy review to mornings. Ended up doom-scrolling on the bus instead. The morning idea is right; I need a phone-in-bag rule on the commute.

--- vault/journal/oct-15.md ---
Anki streak: 18 days. Biochem cards landing better than anatomy. Anatomy cards feel rote — maybe I need labelled diagrams instead of flashcards.

--- vault/journal/oct-17.md ---
Slept 4.5h Tuesday → essentially useless Wednesday morning. The pattern is too clear to keep ignoring. Cardio after dinner Tuesdays = bad idea before a class day.`
    ),
    makeBuilding(
      "gym",
      [0, 0, -0.5],
      "Sleep, runs, and a quiet acknowledgement that I've been running on fumes.",
      `Sleep last 10 days (avg 6.1h):
- Mon 6.5, Tue 4.5, Wed 7.0, Thu 6.0, Fri 8.0, Sat 7.5, Sun 5.5, Mon 6.0, Tue 5.5, Wed 5.0
Pattern: Tuesdays are the worst because of the late cardio + an early Wednesday class.

Running: Tue/Thu evenings, 25-30 min, 3-mile loop. Mood improves measurably after — but not enough to compensate for the sleep cost on Tuesdays.

Open question: drop one of the Tuesday runs and move it to Saturday morning?`
    ),
  ],
};

// =============================================================================
// FOUNDER — building a small team, raising Series A, in the burnout zone
// =============================================================================

const FOUNDER: OccupationTemplate = {
  occupation: "founder",
  occupationLabel: "Founder",
  personality: {
    curiosity: 2,
    playfulness: 3,
    optimism: 2,
    conciseness: 2,
    warmth: 3,
  },
  selfNote: "Building a small team. Raising Series A. Trying not to drop the ball.",
  suggestedSpecialists: [
    SPEC_PLANNER("to triage what to do this week vs what can slip"),
    SPEC_WRITING_PARTNER("for the investor update and pitch-deck refresh"),
    SPEC_PERSONAL_TRAINER("for the sleep deficit before fundraise meetings"),
  ],
  buildings: [
    makeBuilding(
      "office",
      [-2, 0, -0.5],
      "Sprint board, hiring rubric, OKRs, the live fundraise.",
      `Sprint focus this week:
- Investor update goes out Friday — last one was ~3 weeks ago, expectations on traction.
- Hiring rubric for the platform engineer role (still 60% drafted; been there for two weeks).
- 3 customer-discovery calls Tue/Wed/Thu.

Active fundraise:
- 4 partner meetings booked next week (Greenfield, Madrona, Index, Spectrum).
- Deck v6 sent to 2 investors for feedback; need to fold notes back in by Sunday.

Backlog I keep avoiding:
- Q4 OKRs need a second review with Anna (head of product). Pushed twice now.
- The dashboard tooltip work that the design team flagged.`
    ),
    makeBuilding(
      "library",
      [2, 0, -0.5],
      "Books and references I keep coming back to mid-fundraise.",
      `Recent reads:
- "Founder's Dilemmas" (Wasserman) — the part on early hiring rubrics, again.
- April Dunford on positioning — applied two of her loops to the deck on slide 6.
- Jeffrey Bussgang's "Mastering the VC Game" — chapter on partner meetings.

Living memos:
- "Why now — the AI agent thesis" (8 pages, last updated 10 days ago, used for partner intros).
- "What we are not building (yet)" (3 pages, internal only, prevents scope creep).

Reference I'm chasing:
- Whatever Index's recent thesis is on infra-for-AI. Skim before Friday's meeting.`
    ),
    makeBuilding(
      "gym",
      [0, 0, -0.5],
      "Sleep, walks, and the post-fundraise crash I can already feel coming.",
      `Sleep last 10 days (avg 5.8h):
Slipped to under 5h three of the last seven nights — the nights before partner meetings, predictably.

Movement:
- 2x weekly run (Mon/Sat), 25 min easy.
- Walks during partner-meeting prep (1hr/day) — actually how I think out the answers.

Wins/losses:
- Win: kept the Saturday run streak going for 6 weeks.
- Loss: skipped breakfast 5/7 days last week.

Open question: cap the work at 9pm on Mon/Wed/Thu and protect the sleep window before AM meetings? Anna (cofounder) keeps asking me this.`
    ),
  ],
};

// =============================================================================
// RESEARCHER — late-PhD or research scientist, paper crunch
// =============================================================================

const RESEARCHER: OccupationTemplate = {
  occupation: "researcher",
  occupationLabel: "Researcher",
  personality: {
    curiosity: 1,
    playfulness: 3,
    optimism: 2,
    conciseness: 3,
    warmth: 3,
  },
  selfNote: "Last year of the PhD. Paper at NeurIPS deadline in 6 weeks.",
  suggestedSpecialists: [
    SPEC_WRITING_PARTNER("to tighten the abstract and intro before the deadline"),
    SPEC_PLANNER("to break the paper into a 6-week schedule with realistic checkpoints"),
    SPEC_PERSONAL_TRAINER("for the sleep deficit during deadline mode"),
  ],
  buildings: [
    makeBuilding(
      "library",
      [-2, 0, -0.5],
      "Lit review, methodology notes, citation graph for the paper.",
      `Paper working title: "Sample-efficient preference fine-tuning under distribution shift."

Lit notes I keep coming back to:
- Christiano et al. 2017 (RLHF) — the baseline; we're not differentiating against this directly.
- Rafailov et al. 2023 (DPO) — strongest recent comp; we beat them on 2 of 4 benchmarks.
- Stiennon et al. 2020 (summarization) — the eval protocol we adapted.

Methodology:
- Train: 12k preference pairs from the public Anthropic dataset.
- Eval: 4 OOD benchmarks (HH, GovReport, MMLU-pref subset, internal red-team).
- Open methodology question: should the OOD eval include any held-out demographic slices? Adviser leaning yes.

Citations I still need to chase: Bai et al. 2022, Ouyang et al. 2022 (the InstructGPT paper), at least one paper on calibration under distribution shift.`
    ),
    makeBuilding(
      "office",
      [2, 0, -0.5],
      "Active project briefs, IRB status, deadline calendar.",
      `Active project: "Preference fine-tuning under shift" — submission target NeurIPS, deadline Dec 12.

Status:
- Experiments: 3 of 4 benchmarks done. Last one (red-team) blocked on internal access — meeting Riya in compliance Thursday.
- Writing: intro half-drafted (3 pages), method section drafted (4 pages), results not yet started.
- Adviser meeting: weekly Wednesdays 2pm. Last meeting: Vikram pushed back on the framing — said the "distribution shift" angle was too broad. Need to narrow before next meeting.

Adjacent project (paused):
- The fairness eval extension. Picking it back up after submission.

Q1 deadlines I'm tracking:
- ICLR rebuttal window (if accepted): late Jan.
- Dissertation chapter due to committee: mid-Feb.`
    ),
    makeBuilding(
      "obsidian",
      [0, 0, -0.5],
      "Research journal — open questions, lab notes, what surprised me today.",
      `--- vault/journal/oct-9.md ---
Surprising: the OOD-2 benchmark (GovReport) shows a 3.4% gap, not 1.2% as I expected from the pilot. The signal is real.

--- vault/journal/oct-12.md ---
Vikram's "too broad" feedback. Initially defensive. Slept on it; he's right. The framing should be: "preference fine-tuning under formal distribution shift" — narrower, more honest about the contribution.

--- vault/journal/oct-16.md ---
Open questions:
- Why does DPO outperform on HH but not GovReport? Hypothesis: HH is closer to training distribution.
- The calibration plot looks weird around 0.7-0.8 confidence. Worth a separate ablation?
- Am I measuring the right OOD? Adviser keeps asking; I keep deflecting.`
    ),
  ],
};

// =============================================================================
// WRITER — Eli, novella stuck in act two
// =============================================================================

const WRITER: OccupationTemplate = {
  occupation: "writer",
  occupationLabel: "Writer",
  personality: {
    curiosity: 2,
    playfulness: 2,
    optimism: 3,
    conciseness: 4,
    warmth: 2,
  },
  selfNote: "Working on a novella. Stuck in act two.",
  suggestedSpecialists: [
    SPEC_WRITING_PARTNER("to crack the journal-reveal scene in act two"),
    SPEC_PLANNER("to set a realistic month-by-month finish plan"),
    SPEC_PERSONAL_TRAINER("for the writing-burnout patterns I keep ignoring"),
  ],
  buildings: [
    makeBuilding(
      "studio",
      [-2, 0, -0.5],
      "Drafts, character sketches, the sticky middle of the manuscript.",
      `Working title: "The Quiet Years"
Word count: 22,400 (target 30,000)
Stuck for ~3 weeks.

Plot:
- Three siblings reunite at their childhood home after their mother's death.
- Act 1 (done): arrival, suppressed grief, the revelation that the house is being sold.
- Act 2 (stuck): the middle sister finds Mom's journal. We're meant to learn the family secret here. I have the secret but no scene that makes it land.
- Act 3 (sketched): confrontation, choice, departure.

What I keep avoiding:
- The journal-reveal scene. I've drafted it 4 times; all feel stagey.
- The youngest brother's POV chapter. I don't trust his voice.

Character notes:
- Iris (eldest, 38) — practical, the one keeping it together, secretly furious.
- Maren (middle, 35) — the one who finds the journal, the unreliable narrator I keep reaching for.
- Theo (youngest, 31) — the one I haven't earned yet.`
    ),
    makeBuilding(
      "library",
      [2, 0, -0.5],
      "What I'm reading right now and why.",
      `Current reads:
- Marilynne Robinson, "Gilead" — for the slow-time interior voice I'm chasing.
- Anne Tyler, "A Spool of Blue Thread" — for sibling dynamics that don't feel like a screenplay.
- Toni Morrison, "Sula" — to remember what scene-level economy looks like.

Lessons I'm trying to apply:
- Robinson lets memory and present coexist in the same paragraph. Try this in the journal scene.
- Tyler's secrets are about omission, not surprise.
- Morrison cuts everything that doesn't load the scene. I'm padding act two.`
    ),
    makeBuilding(
      "obsidian",
      [0, 0, -0.5],
      "Idea notebook + doubts. Where I write when home gets too quiet.",
      `--- vault/ideas/lines-i-keep.md ---
- "She had always confused tenderness with attention."
- The image of the kitchen window looking onto the apple tree at dusk.
- "Their mother's silence was a third sibling, older than all of them."

--- vault/ideas/doubts.md ---
- Am I avoiding the journal scene because it's too close to my own family?
- Should the youngest brother be a narrator or remain seen-through-others?
- Is the title carrying the book or just decorating it?

--- vault/ideas/oct-14.md ---
Wrote 600 words on the porch. Cut 580. The 20 that stayed are the closest the book has gotten to itself.`
    ),
  ],
};

// =============================================================================
// REGISTRY + LOOKUP
// =============================================================================

export const TEMPLATES: Record<string, OccupationTemplate> = {
  student: STUDENT,
  founder: FOUNDER,
  researcher: RESEARCHER,
  writer: WRITER,
};

export function getTemplate(occupation: string): OccupationTemplate | undefined {
  return TEMPLATES[occupation];
}

/** Stable ordering for UI dropdowns. */
export const TEMPLATE_KEYS: ReadonlyArray<keyof typeof TEMPLATES> = [
  "student",
  "founder",
  "researcher",
  "writer",
];
