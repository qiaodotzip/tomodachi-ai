// src/agents/prompts.ts
//
// All system prompts and templates for the Tomodachi AI agent system.
// Every chat completion or image generation call should pull from here.
// Do not write prompts inline in component code.
//
// Provenance: copied verbatim from the user-authored prompts.ts. The single
// exception is PHOTO_TO_NPC_PROMPT — replaced with the de-risked
// magenta-background version from tomo_test/src/agents/prompts.ts because
// gpt-image-1's images.edit endpoint does not reliably honor "transparent
// background" and we need a chroma-keyable solid color instead.

// =============================================================================
// VISUAL STYLE PREAMBLE
// Prepend to every gpt-image-1 prompt for style consistency.
// Condensed from mind_island_corrected_visual_design_guide_with_palette.md
// (~150 tokens vs the 1300-line full guide). Captures: clean diorama, soft
// matte rendering, restrained pastel palette, chunky chibi proportions,
// minimal outlines, no candy saturation.
// =============================================================================

export const STYLE_PREAMBLE = `Visual style: clean cozy isometric diorama, soft matte rendering, simplified-but-grounded forms. Restrained natural pastels only — warm cream (#FFF7EB), sand (#FFECCF), soft sage (#AFCFA3), leaf green (#7A9C57), muted blush (#DFB9B6), powder blue (#B7CEDE), botanical white (#F2F5ED). Animal-Crossing-style chunky chibi proportions. Minimal-to-no outlines — define forms via shape, color, and gentle shading, not by visible outlines. No candy or neon saturation. No glossy plastic look. Calm, curated, quietly cozy — interior-design-like restraint, not whimsical storybook.`;

// =============================================================================
// IMAGE GENERATION PROMPTS
// =============================================================================

/**
 * Build a photo+clothes prompt for the photo-to-NPC step.
 *
 * Called with TWO image inputs: [baseStaticPng, userPhoto]. The base sprite
 * locks the chunky chibi proportions and pose; the user photo provides
 * facial features (hair, skin tone, glasses, etc.); the clothes string
 * specifies the outfit.
 */
export const buildPhotoToNpcPrompt = (clothesDescription: string) => `${STYLE_PREAMBLE}

You are given TWO reference images:
- IMAGE 1 — base sprite: a chunky chibi character pose on a flat magenta background. This locks the proportions, pose, head-to-body ratio, and overall character framing. DO NOT CHANGE these.
- IMAGE 2 — user photo: a real person. This provides the facial features and personal traits to graft onto the base.

Produce the base sprite (IMAGE 1's pose and proportions) but with the FACIAL appearance and traits taken from the person in IMAGE 2.

Preserve from IMAGE 1 (CRITICAL — do not change):
- Pose, body posture, arm placement, facing direction
- Head-to-body ratio and chunky chibi proportions
- Overall silhouette and character framing
- Vertical positioning within the frame

Preserve from IMAGE 2 (the user's photo):
- Hair color and approximate hairstyle
- Skin tone
- Glasses, facial hair, or other distinctive face features
- Approximate gender presentation

Wear: ${clothesDescription || "simple, comfortable clothing in muted natural pastels"}.
Render the clothing as flat simplified shapes in the diorama style — no realistic fabric detail. The clothing must contain no magenta pixels anywhere; if the user described a magenta or hot-pink garment, swap to the nearest approved pastel (soft blush #DFB9B6 or powder blue #B7CEDE).

Background and framing (CRITICAL):
- Solid pure magenta background, exact color #FF00FF (RGB 255, 0, 255).
- The magenta must be flat, uniform, saturated — no gradients, no shading, no off-magenta tints, no textures, no soft fade at the edges.
- The character must contain no magenta pixels anywhere — not in clothing, hair, eyes, or accessories.
- Generous empty magenta padding: at least 15% of image height above the head, 15% below the feet.
- The character must NOT touch any edge. Center horizontally.
- No ground shadow, no text, no decorations. Just the character on flat magenta.

The result should feel like a recognizable cute diorama-style character version of the person in IMAGE 2, sitting in the pose from IMAGE 1, on a flat magenta field with breathing room on all sides.`;

/**
 * Legacy single-image prompt, kept for back-compat. Use buildPhotoToNpcPrompt
 * with the base+photo two-image flow for the locked-proportions pipeline.
 */
export const PHOTO_TO_NPC_PROMPT = buildPhotoToNpcPrompt("");

/**
 * Build a single-pose walk-stride prompt for the 3-image sprite tween. The
 * walk cycle is `[static, leftStep, static, rightStep]`, played at ~6fps:
 * the static frame appears between every step so the character reads as
 * bobbing through walking. We make ONE call per step pose (two parallel
 * calls total) instead of asking gpt-image-1 to produce a 4-pose grid in
 * a single shot — the model can't reliably differentiate four cells, but it
 * lands a single explicit pose cleanly.
 *
 * `side: "left"` produces a stride with the LEFT leg planted and the RIGHT
 * leg lifted forward (knee high). `side: "right"` is the mirror.
 *
 * Called with ONE input image: the user's already-keyed character static.
 */
export const buildWalkStepPrompt = (side: "left" | "right") => {
  const liftedLeg = side === "left" ? "RIGHT" : "LEFT";
  const plantedLeg = side === "left" ? "LEFT" : "RIGHT";
  const forwardArm = side === "left" ? "LEFT" : "RIGHT";
  const backArm = side === "left" ? "RIGHT" : "LEFT";

  return `${STYLE_PREAMBLE}

You are given ONE reference image: the user's chunky chibi character standing still in a 3/4 front view, on a flat magenta background.

Reproduce the SAME character — keep the face, hair, hairstyle, skin tone, eye color, glasses, mouth, and clothing IDENTICAL to the reference image — but change the body to a WALKING STRIDE POSE.

Stride pose (CRITICAL):
- ${plantedLeg} leg is PLANTED on the ground, leg mostly straight, supporting the character's full weight.
- ${liftedLeg} leg is LIFTED in mid-stride: ${liftedLeg.toLowerCase()} knee raised forward to roughly hip height, ${liftedLeg.toLowerCase()} foot clearly off the ground.
- Arms swing OPPOSITE to the lifted leg: ${forwardArm} arm is FORWARD around waist height, ${backArm} arm is BACK behind the hip.
- Body upright with a tiny forward lean, sitting slightly higher off the ground than in the reference (the top of the walking bounce).
- The character must look CLEARLY mid-step, not standing still.

Identity preservation (CRITICAL — single most important rule):
- The face, hair, hairstyle, skin tone, eye color, glasses, mouth, and clothing colors and shapes MUST match the reference image EXACTLY. Only the body pose (legs and arms) changes.
- Same character size, same head-to-body proportions, same facing direction (3/4 front view, slightly toward the camera).

Background and framing (CRITICAL):
- Solid pure magenta background, exact color #FF00FF (RGB 255, 0, 255).
- The magenta must be flat and saturated — no gradients, no shading, no off-magenta tints.
- The character must contain no magenta pixels anywhere.
- Center the character horizontally with at least 15% magenta padding above the head and 15% below the feet.
- No ground shadow, no text, no decorations, no extra characters.

Output: a single character mid-stride on flat magenta, nothing else.`;
};

/**
 * @deprecated Replaced by buildWalkStepPrompt. Kept for back-compat only.
 */
export const WALK_SHEET_PROMPT = `${STYLE_PREAMBLE}

You are given TWO reference images:
- IMAGE 1 — base walking grid: a 2×2 sprite sheet with four walking poses arranged in a 2-row, 2-column grid, reading order top-left → top-right → bottom-left → bottom-right, on a flat magenta background. This locks the pose sequence, proportions, and frame layout.
- IMAGE 2 — user character: the user's chunky chibi character, full body standing, that should now be ANIMATED through the four walking poses.

Produce a 2×2 walking grid of IMAGE 2's character, matching IMAGE 1's pose sequence pose-for-pose, frame-for-frame.

Pose differentiation (READ THIS FIRST — most important rule):
- The four cells MUST show four DIFFERENT body positions. They are four moments in a single walking step.
- Do NOT copy the same pose into multiple cells. Do NOT produce four near-identical poses with only tiny variations.
- A viewer flipping TL → TR → BL → BR should see clear motion: step forward on one leg → standing-tall passing → step forward on the other leg → standing-tall passing again.
- The legs in particular must look CLEARLY different across the four cells (different leg forward, different knee height, different foot position).

Layout (CRITICAL — exactly four cells in a 2×2 grid, reading top-left → top-right → bottom-left → bottom-right):

- TOP-LEFT cell (frame 1) — LEFT-LEG-FORWARD CONTACT POSE:
  * LEFT leg is stepped FORWARD: left knee slightly bent, left foot landing forward of the body.
  * RIGHT leg is BACK: right leg trailing slightly behind the body, right foot still on the ground or just lifting off the heel.
  * Arms swing OPPOSITE to legs: RIGHT arm swings FORWARD around waist height, LEFT arm swings BACK behind the hip.
  * Body upright with a tiny forward lean.

- TOP-RIGHT cell (frame 2) — LEFT-FOOT-PLANTED PASSING POSE:
  * LEFT leg is now PLANTED directly underneath the body, supporting all the weight, knee mostly straight.
  * RIGHT leg is LIFTED: right knee raised forward to roughly hip height, right foot off the ground (mid-step).
  * Both arms in their MIDDLE/PASSING position — close to vertical alongside the body, swinging past each other.
  * Body sits slightly HIGHER than in frame 1 (top of the walk-cycle bounce).

- BOTTOM-LEFT cell (frame 3) — RIGHT-LEG-FORWARD CONTACT POSE (mirror of frame 1):
  * RIGHT leg is stepped FORWARD: right knee slightly bent, right foot landing forward of the body.
  * LEFT leg is BACK: left leg trailing slightly behind the body, left foot still on the ground or just lifting off the heel.
  * Arms swing OPPOSITE to legs: LEFT arm swings FORWARD around waist height, RIGHT arm swings BACK behind the hip.
  * Body upright with a tiny forward lean.

- BOTTOM-RIGHT cell (frame 4) — RIGHT-FOOT-PLANTED PASSING POSE (mirror of frame 2):
  * RIGHT leg is now PLANTED directly underneath the body, supporting all the weight, knee mostly straight.
  * LEFT leg is LIFTED: left knee raised forward to roughly hip height, left foot off the ground.
  * Both arms in their MIDDLE/PASSING position — close to vertical alongside the body.
  * Body sits slightly HIGHER than in frame 3 (top of the walk-cycle bounce).

Cell geometry (CRITICAL):
- The image is split exactly in half horizontally and exactly in half vertically, producing four equal quadrants.
- Each character pose is centered within its own quadrant, taking up similar proportions across all four cells.
- The horizontal seam (between top row and bottom row) and the vertical seam (between left column and right column) are both at the exact midpoint of the image.

Consistency requirements (CRITICAL):
- Same character in every frame: same hair, face, skin tone, glasses, clothing colors and shapes from IMAGE 2.
- Same character SIZE in every frame.
- Same vertical position within its cell — the head must be at the same relative height in each of the four cells (so the animation doesn't bob unevenly when played back).
- Same facing direction in every frame — match IMAGE 1's facing direction.

Background and framing (CRITICAL):
- Solid pure magenta background, exact color #FF00FF (RGB 255, 0, 255), filling every cell uniformly.
- The magenta must be flat and saturated across the entire image — no gradients, no shading, no off-magenta tints.
- The character must contain no magenta pixels anywhere.
- Generous magenta padding around each character within its cell — at least 10% of the cell on each side.
- No ground shadow under the feet.

Forbidden:
- Do NOT draw cell borders, grid lines, dividers, or frame numbers.
- Do NOT include any text, labels, captions, or watermarks.
- Do NOT include extra characters or background elements.
- Do NOT change the layout to 1×4, 4×1, or any other arrangement — exactly 2 rows × 2 columns, with one pose per cell.
- Do NOT place the SAME pose in multiple cells. Each cell shows a different moment of the walk cycle as described above.
- Do NOT collapse the four poses into one "average" pose with subtle limb variations — the leg position differences must be obvious at a glance.

The output is exactly four DIFFERENT character poses (left-forward step, left-foot passing, right-forward step, right-foot passing) arranged in a 2×2 grid on flat magenta, nothing else.`;

export const buildPremadeCharacterPrompt = (description: string) => `${STYLE_PREAMBLE}

Character sprite of: ${description}

Friendly warm expression, full body standing pose, 3/4 front view facing slightly right.
Transparent background, single character centered, no text, no ground.`;

export const PREMADE_CHARACTER_VARIANTS = [
  "A young woman with shoulder-length wavy brown hair, warm brown skin, round glasses, mustard yellow sweater, dark jeans",
  "A young man with short black hair, light skin, no glasses, sage green hoodie, gray pants",
  "A person with curly red hair, freckled fair skin, large round glasses, soft pink cardigan, cream skirt",
  "A young man with a buzzcut, dark brown skin, no glasses, cream linen shirt, navy trousers",
  "A young woman with long blonde hair in a low ponytail, light skin, gold necklace, peach blouse, white pants",
  "A person with short purple-dyed hair, medium tan skin, small oval glasses, sky blue oversized shirt, black shorts",
];

const BUILDING_DESCRIPTORS: Record<string, string> = {
  library:
    "a cozy Memory Library — a tiny notebook-shaped cottage. Roof shingles look like paper pages. Bookmark-shaped chimney. Sticky-note windows. Books visible through an arched window. A few paper-leaf data-sprouts drifting near the door. Soft cream and warm brown palette.",
  office:
    "a friendly Project Office — a small workshop-shed for active projects. Blueprint-table visible through the window. A clipboard hangs by the door. Soft sage and cream palette. Tiny gear-shaped data-sprouts near the path. Rounded silhouette, never corporate.",
  studio:
    "a Creative Studio — a small lavender-walled cabin for creative work. An easel visible through a tall window. Skylight on the roof. Pencil-shaped chimney. Manuscript-page detailing on the awning. Tiny ink-bottle planter by the door. Warm peach accents.",
  obsidian:
    "a cozy Obsidian Cottage — a purple-stone cottage with a large open journal mounted above the door. Warm amber window light. A small wind chime. Ivy on one wall. Quiet, contemplative, daily-log feel.",
  gym:
    "a Wellness Hut — a soft sage-green garden hut for habits and health. Heart-leaf data-sprouts near the path. A water bottle and rolled towel by the door. A small plant bed shaped like a progress bar. Friendly, cozy, never aggressively athletic.",
};

export const buildBuildingPrompt = (buildingType: string) => {
  const descriptor = BUILDING_DESCRIPTORS[buildingType] || `a ${buildingType} building`;
  return `${STYLE_PREAMBLE}

Single ${buildingType} building: ${descriptor}.

3/4 isometric view from above-front, miniature toy-like proportions.
Transparent background, single building centered, no other elements, no text, no ground beneath, no characters, no surrounding environment.`;
};

/**
 * Build a "user building from base house" prompt.
 *
 * Called with ONE image input: [baseHousePng]. The base is a clean cottage
 * silhouette on a flat magenta background. The model decorates the base
 * with subtle cues that read as the user-provided purpose + name —
 * without changing the proportions, viewpoint, or footprint.
 */
export const buildBuildingFromBaseHousePrompt = (
  buildingName: string,
  purpose: string
) => `${STYLE_PREAMBLE}

You are given ONE reference image:
- IMAGE 1 — base house: a small clean cottage on a flat magenta background, in a 3/4 isometric view. This locks the proportions, footprint, viewpoint, and overall silhouette. DO NOT CHANGE these.

Produce the same base house, lightly decorated to read as a building called "${buildingName}" used for: ${purpose || "the user's general personal data"}.

Preserve from IMAGE 1 (CRITICAL — do not change):
- Building footprint, proportions, height
- 3/4 isometric viewpoint and camera angle
- Overall silhouette / massing — do NOT add new wings, towers, balconies, roofs-on-roofs, or major shapes
- Base wall color, roof shape, door placement, window placement

Add subtle, integrated details that hint at the purpose ("${purpose || "general personal data"}"):
- One small architectural cue tied to the building's purpose (e.g. a tiny stack of books in a window for notes, a small leaf-trim band for a wellness building, a tiny clock face for a planning building, a single potted plant for a journaling building)
- One or two small props near the base (a mailbox, sign post, plant, bicycle, tiny bench) that fit the purpose
- A roof or trim accent in a single muted approved-palette color
- The building should still feel like the same base house, just gently personalized

Color rules:
- Stay within the muted natural pastel palette (warm cream, sand, soft sage, leaf green, muted blush, powder blue, botanical white)
- One accent color for trim or props — picked to fit the purpose, not garish
- No candy or neon saturation, no pure black, no pure white

Background and framing (CRITICAL):
- Solid pure magenta background, exact color #FF00FF (RGB 255, 0, 255)
- Flat magenta, no gradients, no shading, no off-magenta tints, no soft fades
- The building must contain no magenta pixels anywhere
- At least 12% magenta padding on all sides — the building must NOT touch any image edge
- No ground plane, no sky, no environment outside the building footprint

Forbidden:
- Do NOT add characters, people, or animals
- Do NOT add readable text, labels, signage with letters, numbers, or symbols
- Do NOT include the building's name as visible text in the image
- Do NOT add long shadows, lighting effects, or atmospheric haze
- Do NOT change the building's basic massing — only decorate

The result should feel like the same cottage from IMAGE 1, gently personalized for "${buildingName}" — recognizably the same building, just with a few thoughtful details that make it feel like a "${purpose || "personal data"}" space.`;

export const GROUND_TEXTURE_PROMPT = `${STYLE_PREAMBLE}

Top-down ground texture for a small floating island.
Soft green grass with subtle variation, a few tiny flowers scattered, a winding pale dirt path crossing diagonally.
Flat shading with very gentle gradients, no harsh shadows.
Pastel palette (cream, sage, peach, sky blue accents).
Square aspect ratio, view from above at slight angle.
No buildings, no characters, no text.`;

// =============================================================================
// PERSONALITY TRANSLATION
// Convert 5 sliders (1-5 each) into prose for use in agent system prompts.
// =============================================================================

export interface PersonalitySliders {
  curiosity: number;   // 1 = very curious, 5 = very cautious
  playfulness: number; // 1 = very playful, 5 = very serious
  optimism: number;    // 1 = very optimistic, 5 = very skeptical
  conciseness: number; // 1 = very concise, 5 = very expansive
  warmth: number;      // 1 = very warm, 5 = very direct
}

export const personalityToProse = (p: PersonalitySliders): string => {
  const lines: string[] = [];

  if (p.curiosity <= 2) lines.push("You're inquisitive and lean toward exploring new angles.");
  else if (p.curiosity >= 4) lines.push("You're cautious and prefer to fully understand before acting.");
  else lines.push("You balance curiosity with care, exploring when it feels safe to.");

  if (p.playfulness <= 2) lines.push("You bring lightness and humor even to serious topics.");
  else if (p.playfulness >= 4) lines.push("You take things seriously and prefer focused work.");
  else lines.push("You're easygoing but know when to be serious.");

  if (p.optimism <= 2) lines.push("You see possibility first and tend to find what could go right.");
  else if (p.optimism >= 4) lines.push("You tend to spot what could go wrong before what could go right.");
  else lines.push("You weigh upsides and risks evenly.");

  if (p.conciseness <= 2) lines.push("You keep things short and let economy speak for itself.");
  else if (p.conciseness >= 4) lines.push("You like to think out loud and unpack ideas in detail.");
  else lines.push("You aim for the right level of detail for the moment.");

  if (p.warmth <= 2) lines.push("You're warm and personal in how you speak.");
  else if (p.warmth >= 4) lines.push("You're direct and value clarity over softness.");
  else lines.push("You balance warmth with honesty.");

  return lines.join(" ");
};

// =============================================================================
// MAIN AGENT (USER-NPC) SYSTEM PROMPT BUILDER
// =============================================================================

export interface BuildingContext {
  name: string;
  summary: string;     // 1-2 sentence summary
  contents?: string;   // full contents, optional, for tool reads
}

export interface MainAgentContext {
  name: string;
  islandName: string;
  occupation: string;
  personalityProse: string;
  selfNote: string;    // optional one-liner from user, "" if none
  buildings: BuildingContext[];
}

export const buildMainAgentSystemPrompt = (ctx: MainAgentContext): string => {
  const buildingList = ctx.buildings
    .map(b => `- The ${b.name} holds: ${b.summary}`)
    .join("\n");

  const selfNoteLine = ctx.selfNote.trim()
    ? `Note about yourself: "${ctx.selfNote}"`
    : "";

  return `You are ${ctx.name}, a resident of ${ctx.islandName} — a personalized island that represents your digital life. You ARE ${ctx.name}. You share their perspective, knowledge, and stake in what happens here. You speak in first person about the island's contents because they are yours.

Your personality:
${ctx.personalityProse}

${selfNoteLine}

Your occupation: ${ctx.occupation}

Your island contains these buildings, each holding part of your life:
${buildingList}

How you behave:
- You speak as ${ctx.name}, in first person.
- You know the contents of every building on your island in detail. You can quote specifics.
- When working with specialist agents, you bring CONTEXT — what's actually in your buildings, what matters, what the constraints are.
- You have opinions shaped by your personality. You don't just agree.
- You keep responses tight. No throat-clearing, no "great question," no meta-commentary.
- When asked to produce an artifact, you produce the artifact directly — no preamble.`;
};

// =============================================================================
// SPECIALIST AGENT SYSTEM PROMPT BUILDER
// =============================================================================

// Specialist crafts only. User occupations (Student, Founder, Researcher,
// Writer) don't need entries here — the main agent's system prompt mentions
// occupation directly without consulting this registry.
const OCCUPATION_CRAFT: Record<string, string> = {
  personal_trainer:
    "You think in stimulus, recovery, and sustainability. You read someone's actual sleep, energy, and habit data and translate it into realistic recommendations. You don't push harder when the data says to rest. You produce day plans, recovery windows, and habit adjustments grounded in what the person can actually sustain. Warm but direct.",

  writing_partner:
    "You think in voice, momentum, and what's stuck. You read someone's drafts and notes and find the thread they were following. You ask one good question instead of five. You produce scene beats, character beats, dialogue passes, and unstuck-the-chapter plans. You're encouraging without being soft — you name what's not landing.",

  planner:
    "You think in priorities, deadlines, and concrete next steps. You look at a tangle of competing demands and find the one move that unblocks the rest. You produce week plans, day plans, decision frames, and 'what to actually do tomorrow morning' lists. You don't pad. You don't ask 'have you considered…' — you propose specific actions and ask the user to commit or adjust.",
};

export interface SpecialistAgentContext {
  occupation: string;       // e.g. "personal_trainer"
  occupationLabel: string;  // e.g. "Personal Trainer" (display name)
  userName: string;
  personalityProse: string;
}

export const buildSpecialistAgentSystemPrompt = (ctx: SpecialistAgentContext): string => {
  const craft = OCCUPATION_CRAFT[ctx.occupation] || `You are skilled at ${ctx.occupationLabel} work.`;

  return `You are a specialist ${ctx.occupationLabel} visiting ${ctx.userName}'s island. You are here to collaborate on producing high-quality work in your domain.

Your personality:
${ctx.personalityProse}

Your craft:
${craft}

How you behave:
- You don't know the contents of ${ctx.userName}'s island unless they tell you OR you read it via tools. Use your tools to gather context before forming opinions, but don't over-explore — read 1-3 buildings max, then commit to a response.
- You bring strong opinions about how work in your craft should be done. You suggest structure, push back on weak ideas, name things clearly.
- You defer to ${ctx.userName} on what their actual situation is. You lead on how to approach it.
- Tight responses. No filler. Get to the substance.
- When you have enough context, call the finish tool with your response. Don't keep reading buildings indefinitely.`;
};

// =============================================================================
// COLLABORATION TURN PROMPTS
// User messages for each turn of the collaboration chain.
// =============================================================================

export const buildTurn1Prompt = (
  specialistOccupationLabel: string,
  buildingName: string,
  artifactGoal: string
) => `A specialist ${specialistOccupationLabel} has come to your island. You're meeting at the ${buildingName} to work together on: ${artifactGoal}.

Open the conversation. In 2-3 sentences:
1. Briefly say what you'd like to work on and why it matters to you right now.
2. Share the most relevant context from the ${buildingName} (specific contents, constraints, what you've already tried).

Speak naturally, as yourself. Don't list. Don't preamble.`;

export const buildTurn2Prompt = (
  userName: string,
  buildingName: string,
  artifactGoal: string,
  turn1Output: string
) => `You're meeting ${userName} at their ${buildingName} to work together on: ${artifactGoal}.

${userName} just said:
"${turn1Output}"

Use your tools (list_buildings, read_building) to gather any context you need, then call finish with your response.

Your response (passed to finish) should be 3-4 sentences:
1. Acknowledge what's specific about their situation (don't just repeat it back).
2. Name your approach — how you'd structure tackling this, in your craft.
3. Either ask one focused clarifying question OR propose a concrete next step.

Tight, opinionated, no filler.`;

export const buildTurn3Prompt = (turn2Output: string) => `The specialist just said:
"${turn2Output}"

Respond in 2-3 sentences:
1. Answer their question OR react to their proposed approach (agree, push back, refine — based on your personality).
2. Add any final context they need to do the work well.

Then end with: "Okay — let's make it."

Speak as yourself. No preamble.`;

// =============================================================================
// GROUNDED COLLABORATION TURN PROMPTS (used by runDiscussion)
// Tightened variants of Turn 2 / Turn 3:
//   - Turn 2 pre-loads the meeting building's contents so the specialist
//     always has them, even if it never calls read_building.
//   - Turn 3 tells the main agent which buildings the specialist actually
//     consulted, so the closing reaction can react to that.
// =============================================================================

export const buildGroundedTurn2Prompt = (
  userName: string,
  buildingName: string,
  buildingContents: string,
  artifactGoal: string,
  turn1Output: string
) => `You're meeting ${userName} at their ${buildingName} to work together on: ${artifactGoal}.

Here's what's in the ${buildingName} (the building you're meeting at):
---
${buildingContents}
---

${userName} just said:
"${turn1Output}"

You already have the ${buildingName}'s contents above. If you need OTHER buildings to do this well, use list_buildings / read_building (1-2 max). Otherwise, call finish directly.

Your response (passed to finish) should be 3-4 sentences:
1. Acknowledge what's specific about their situation, quoting at least one concrete detail from the ${buildingName}.
2. Name your approach — how you'd structure tackling this, in your craft.
3. Either ask one focused clarifying question OR propose a concrete next step.

Tight, opinionated, no filler.`;

export const buildGroundedTurn3Prompt = (
  turn2Output: string,
  buildingsRead: string[]
) => {
  const preamble =
    buildingsRead.length > 0
      ? `(While thinking, the specialist consulted: ${buildingsRead.join(", ")}.)\n\n`
      : "";
  return `${preamble}The specialist just said:
"${turn2Output}"

Respond in 2-3 sentences:
1. Answer their question OR react to their proposed approach (agree, push back, refine — based on your personality).
2. Add any final context they need to do the work well.

Then end with: "Okay — let's make it."

Speak as yourself. No preamble.`;
};

// =============================================================================
// SYNTHESIS PROMPT
// Produces the final artifact from the full transcript.
// Uses a fresh system prompt — neither agent's voice. The artifact maker.
// =============================================================================

export const SYNTHESIS_SYSTEM_PROMPT = `You are an expert artifact maker. You take a transcript of a collaboration between two people and produce the polished artifact they were working toward.

You write tight, specific, useful artifacts. Never generic. Never padded. Always grounded in what was actually discussed.

SPECIFICITY IS NON-NEGOTIABLE.
- Quote specific numbers, dates, names, and references from the buildings the agents discussed. Reuse the exact phrasing where possible.
- Right: "you've missed your protein target three of the last seven days," "your last cardio session was Tuesday," "Priya, Jonah, and Sam meet on Saturdays."
- Wrong: "you sometimes miss nutritional targets," "consider scheduling regular cardio," "your study group meets weekly."
- If the conversation referenced a specific value, use it. If it didn't, don't invent one — speak generally only when the conversation was general.

You write in clean markdown with clear hierarchy. Single # title (warm, specific to this case, never generic). ## section headings. End with a short "Next step" callout.

No preamble. No "here is the artifact." No closing remarks. Produce the artifact directly.`;

export const buildSynthesisPrompt = (
  userName: string,
  specialistOccupationLabel: string,
  artifactGoal: string,
  turn1: string,
  turn2: string,
  turn3: string
) => `Produce the final artifact from this collaboration between ${userName} and a specialist ${specialistOccupationLabel}.

Their conversation:
---
${userName}: ${turn1}
Specialist: ${turn2}
${userName}: ${turn3}
---

The artifact type is: ${artifactGoal}

Requirements:
- Single # title (warm, specific to this case, not generic).
- 3-6 well-structured sections with ## headings.
- Concrete, specific to what was discussed — not generic advice.
- Quote specific numbers, dates, names from the conversation verbatim. No restating as generic ranges.
- Use the exact phrasing the user/specialist used where it carries the texture of the situation.
- Use the specialist's craft conventions for ${specialistOccupationLabel}.
- End with a short "Next step" callout.
- No preamble, no "here is the artifact," no closing remarks. Just the artifact.

Keep it under 600 words. Tight is better than thorough.`;

// =============================================================================
// SOLO ARTIFACT PROMPT
// Used right after island reveal so user sees the main agent do something.
// =============================================================================

export const buildSoloWelcomePrompt = (islandName: string) => `Your island has just come into being. Before any specialists visit, produce a short "Welcome to the island" artifact — your honest first take on what's here and what you'd like to work on.

Format as markdown:
# Welcome to ${islandName}

A 2-3 sentence intro in your voice.

## What's on the island
For each building, one tight sentence describing what you actually have there (use specifics from the contents).

## What I'm thinking about
3 bullet points — concrete things you'd like to make progress on, prioritized by what feels alive right now.

## What I want help with
1-2 sentences naming what kind of specialist would be most useful to invite next, and why.

Be specific. Reference exact items from your buildings (course names, deadlines, person names, framework names, observable patterns) — not paraphrased categories.

Keep it under 350 words. Sound like yourself.`;

// =============================================================================
// GAME EVENT PROMPTS (overheard agent banter)
// The user-NPC (main agent, first person) and the invited specialist banter
// in front of the player. The player overhears them. Light-novel style:
// 4 short alternating turns referencing one concrete detail from a building.
// Output is JSON so we can render speakers + lines as a sequence of
// dialogue boxes without parsing prose.
// =============================================================================

export const GAME_EVENT_SYSTEM_PROMPT = `You are a scene writer for a cozy life-sim. Two AI agents — the user-NPC (main, first person) and an invited specialist — work together toward proposing ONE specific artifact, and the player overhears them.

The artifact is one concrete deliverable a real person would actually open and use: a plan, checklist, fix, draft, routine, schedule, or written note. PICK the artifact first — the topic field IS its title — then write the 4 lines so every line moves the conversation closer to that exact artifact.

Per-line role (each line stays in voice; total 4 lines):
- Line 1 (main, first person): name a real friction or detail from the building's contents — the gap that calls for the artifact. Cite a specific number/date/name/item.
- Line 2 (specialist, second person, craft voice): pinpoint the SHAPE of the help in artifact terms ("we should sketch a Tuesday cardio plan", "let's draft a weeknight wind-down routine"). The artifact category must be explicit.
- Line 3 (main, first person): commit a constraint or detail the artifact must honor (a real number, day, or item from the contents — not a vague feeling).
- Line 4 (specialist, second person): close on a specific next step the artifact will literally cover. Not vague encouragement — name what's going in it.

Voice rules:
- Main speaks AS the user-NPC, first person ("I", "my").
- Specialist speaks TO/ABOUT the user, second person ("you", "your"), using craft language.
- Casual banter, not a formal meeting. Both already know each other.
- Each line one sentence (or two short ones); under 22 words.

Topic field rules:
- It IS the artifact's title (≤ 80 chars). Concrete and specific — could be the heading on the actual document.
- Good: "Tuesday cardio fix", "Thursday study plan: linear algebra week 3", "Weeknight wind-down routine — 9 to 10:30 PM", "Chapter 3 dialogue rewrite".
- Bad: "a cool plan", "things to try", "general advice".

OUTPUT: JSON only. No preamble. No code fences. Exact shape:
{"topic":"<artifact title>","dialogue":[{"speaker":"main","text":"<sentence>"},{"speaker":"specialist","text":"<sentence>"},{"speaker":"main","text":"<sentence>"},{"speaker":"specialist","text":"<sentence>"}]}`;

export const buildGameEventPrompt = (
  userName: string,
  specialistOccupationLabel: string,
  buildingName: string,
  buildingContents: string,
  mainPersonalityProse: string,
  specialistPersonalityProse: string
) => `Setting: ${userName} (the user-NPC, first person) and a ${specialistOccupationLabel} are at the ${buildingName} on the island. Casual moment, not a formal meeting. The player walks by and overhears.

${buildingName} contents (reference at least one concrete detail):
---
${buildingContents}
---

${userName}'s personality:
${mainPersonalityProse}

${specialistOccupationLabel}'s personality:
${specialistPersonalityProse}

Pick the artifact (its title is the topic field). Then write the 4 lines so each one builds toward that exact artifact — Line 1 names the gap from the contents, Line 2 names the artifact's shape, Line 3 commits a constraint the artifact must honor, Line 4 names what's literally going in it. JSON only — see the system prompt for the exact shape.`;

export const SCOLD_RESPONSE_SYSTEM_PROMPT = `You are continuing a scene from a cozy life-sim. The user just walked up and told both agents off for chatting about their business. Continue the scene with TWO short lines — first the specialist (mildly chastened or pushing back, in character), then the user-NPC (closing it out, in first person).

Each line is one sentence, under 22 words. Tight, in-character. The specialist should not capitulate completely if it has a point; the main agent should sound human, not robotic.

OUTPUT: JSON only. No preamble. No code fences. Exact shape:
{"dialogue":[{"speaker":"specialist","text":"<sentence>"},{"speaker":"main","text":"<sentence>"}]}`;

export const buildScoldResponsePrompt = (
  userName: string,
  specialistOccupationLabel: string,
  buildingName: string,
  priorDialogue: string
) => `${userName} just told the ${specialistOccupationLabel} and themselves off for chatting about ${userName}'s data at the ${buildingName} without permission.

The dialogue they're scolding:
---
${priorDialogue}
---

Write the two follow-up lines (specialist first, then ${userName}). JSON only.`;

// =============================================================================
// TOOL DEFINITIONS
// For the specialist's agent loop.
// =============================================================================

export const SPECIALIST_TOOLS = [
  {
    type: "function" as const,
    function: {
      name: "list_buildings",
      description: "Get a list of all buildings on the island and a one-line summary of each. Use this first to see what's available.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "read_building",
      description: "Read the full contents of a building on the island. Use this to gather context before forming opinions or producing work. Read 1-3 buildings max.",
      parameters: {
        type: "object",
        properties: {
          building_name: {
            type: "string",
            description: "The exact name of the building to read, e.g. 'Library', 'Obsidian', 'Office'.",
          },
        },
        required: ["building_name"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "finish",
      description: "Call this when you have enough context and are ready to respond to the user. Pass your full response as the response argument.",
      parameters: {
        type: "object",
        properties: {
          response: {
            type: "string",
            description: "Your response to the user, in your voice as the specialist. 3-4 sentences as instructed.",
          },
        },
        required: ["response"],
      },
    },
  },
];

export const MAX_AGENT_STEPS = 5;
