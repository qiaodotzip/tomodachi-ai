<!--
  data/raw/obsidianPlaceholder.md
  Hand-authored placeholder source for the Obsidian Cottage building's
  Memory Pack. Designed to hit PROJECT.md line 54's gold-standard specifics:
    - "you've missed your protein target three of the last seven days"
    - "your last cardio session was Tuesday"
  ...so the Personal Trainer specialist on the dev island has real,
  quotable threads when it reads the Obsidian Cottage.

  Format: each note is delimited by `--- vault/<path>.md ---`. The
  converter (scripts/convertObsidianNotesToMemoryPack.ts) splits on this
  separator and treats each block as one ObsidianMemory record. Real
  Obsidian exports use the same path-prefixed format that
  test-harness's parseObsidian produces, so this drops in identically
  if a sanitized real vault replaces it.

  Inferred metadata:
    - noteType: from the path segment after vault/ (journal/goals/ideas/reading/projects)
    - dateWritten: from filename (YYYY-MM-DD.md) or first H1
    - tags: from inline `#tag` mentions
-->

--- vault/journal/2025-10-21.md ---
# Oct 21 — Tuesday cardio

Got the cardio in tonight. 3-mile loop, 28 min, easy pace, mood up afterward as usual.
Reminding myself this counts even when nothing else this week did. Sleep was 5.4h
last night and I felt every minute of it on the run, but I went anyway.

#cardio #self-trust

--- vault/journal/2025-10-22.md ---
# Oct 22 — quiet day

Skipped the protein shake at breakfast and lost the rest of the day to fixing things.
Total intake by 9pm: chicken sandwich at lunch, eggs late. Maybe 110g protein. Target
is 160g. Third miss this week. Not catastrophizing — but the pattern is too clear to keep
not naming.

#protein-target #pattern-recognition

--- vault/journal/2025-10-24.md ---
# Oct 24 — Thursday

Worked through lunch. Ordered a sandwich at 4pm and called it lunch. Step count by 8pm: 4,200.
Need to get the walk-during-Anna-call habit back. Sleep last night: 6.0h.

The pattern this week: any day with a 9am call goes sideways for movement and protein.

#movement #protein-target

--- vault/journal/2025-10-26.md ---
# Oct 26 — Saturday morning

Slept 8.4h. First full night this month. Made eggs + a real lunch + ate dinner before 8pm.
Protein landed at 168g. The thing I'm noticing: the body wants this, the schedule fights it.

Walked 6,800 steps to the cafe and back. Read for an hour. Did not open the laptop until 3pm.
Felt like a person.

#weekend-reset #protein-target #sleep

--- vault/goals/2025-Q4.md ---
# Q4 2025 goals

- [ ] **Hit daily protein target (160g) at least 5 of 7 days/week**
  - Last 7 days actuals: 175, 158, 142, 161, 138, 145, 168
  - Misses: Wed (142), Fri (138), Sat (145). Three of seven.
  - Pattern: misses cluster on call-heavy days. Not weekends.

- [ ] **Cardio at least 2x/week**
  - Last cardio: Tuesday Oct 21 (3-mile, 28 min).
  - Before that: Saturday Oct 18 (3-mile, easy).
  - On track for the week. Not on track for last week (only Tuesday).

- [ ] **Sleep avg 7h over the month**
  - Last 10 days: 6.5, 5.5, 5.8, 6.0, 5.4, 6.0, 8.4, 7.2, 6.5, 5.5
  - Avg = 6.28h. Below target. Saturday-only catch-up isn't sustainable.

- [ ] **Ship the Tomodachi hackathon demo**
  - Submission Oct 26 (today). Backend done, frontend cleaning up, demo script next.

- [ ] **Re-read DDIA chapter 11 (stream processing)**
  - 30 of 64 pages.

#goals

--- vault/goals/protein-target.md ---
# Protein target tracking

Daily target: 160g.

| Date | Total (g) | Hit? | Note |
|------|-----------|------|------|
| Oct 20 | 175 | yes | Sunday batch-cooked eggs |
| Oct 21 | 158 | no  | -2g, basically met |
| Oct 22 | 142 | no  | skipped breakfast |
| Oct 23 | 161 | yes | leftover salmon |
| Oct 24 | 138 | no  | sandwich-as-lunch day |
| Oct 25 | 145 | no  | call-heavy, snacks-as-meals |
| Oct 26 | 168 | yes | weekend reset |

Last 7 days: 4 hits, 3 misses. Misses on Tue, Thu, Fri.

Open question: should I shift the protein floor to 140g (lower bar, higher hit rate)?
Or hold the line and fix the call-day pattern?

#protein-target #review

--- vault/goals/cardio-log.md ---
# Cardio log (last 30 days)

Goal: 2x/week, anything 25min+ at any pace.

- Sat Sept 28 — 3-mile loop, 30 min
- Tue Sept 30 — 3-mile loop, 28 min
- Sun Oct 5 — 4-mile loop, 38 min (felt great)
- (skipped week of Oct 6 — fundraise crunch)
- Sat Oct 18 — 3-mile loop, easy
- Tue Oct 21 — 3-mile loop, 28 min ← last cardio session

Pattern: I keep one anchor (Saturday) and lose the second. The Tuesday slot is the one
I keep punting on call-heavy weeks.

#cardio #pattern-recognition

--- vault/journal/2025-10-12.md ---
# Oct 12 — Sunday

Slow morning. Coffee, walk, no laptop until 2pm. Read for 90 min — Robinson's "Gilead"
again, the part where the father writes the slowness of memory into the present tense.

Took the laptop out at 3pm and got 600 words on the agent loop's tool-result handling.
Cut 580. The 20 that stayed are probably right.

Note for self: Sundays without code aren't lost time. Quality on Monday tracks Sunday rest.

#journal #monday-trace

--- vault/journal/2025-10-15.md ---
# Oct 15 — fundraise prep

Three partner meetings booked Tuesday-Thursday next week. Spent today rewriting slide 6
of the deck — the "why now" angle. Anna pushed back on the framing this morning;
she was right.

Energy stable. Sleep 6.5h last night. Did not run.

#fundraise #journal

--- vault/journal/2025-10-18.md ---
# Oct 18 — rough day

Anxiety about the Friday investor update. Spent two hours rewriting one paragraph. Slept
poorly Thursday (5.4h) and it showed.

Ran in the evening — 3 miles, 32 min easy. Mood improved measurably. The pattern keeps
holding: a run on a low-sleep day still helps. A run on a low-sleep day at 9pm still
costs the next morning. The trade-off only works for late-afternoon runs.

#fundraise #cardio #pattern-recognition

--- vault/ideas/agents-as-residents.md ---
# Agents as residents

Why does Tomodachi feel different from a chatbot? Because the character is anchored to a
place that has its own contents. The agent isn't talking to me; it's looking at my notes,
reading my schedule, picking up the same threads I've been pulling.

The agent has an opinion because the *island* has a context. Most chat UIs make the model
the protagonist. Tomodachi makes the model a visitor.

Roadmap thought: when this works for one user, the next question is whether two users'
islands can visit each other. v2 problem.

#ideas #tomodachi

--- vault/ideas/specialist-as-craft.md ---
# Specialist as craft

The specialist agent shouldn't feel like a friendly assistant. It should feel like someone
who actually does the work — opinions, conventions, push-back. The OCCUPATION_CRAFT
prompts try to encode that, but the test is whether the artifact looks like real work
product, not like a generic LLM checklist.

Next pass: see if I can get the Personal Trainer to push back on a request that's too
ambitious given the sleep data.

#ideas #tomodachi #prompts

--- vault/ideas/quote-collection.md ---
# Lines I keep

- "She had always confused tenderness with attention." (Tyler)
- The image of the kitchen window looking onto the apple tree at dusk.
- "Their mother's silence was a third sibling, older than all of them." (mine)
- "Sundays without code are not lost time." (mine, repeating)
- "Progress beats perfection right now." (something Anna said in our last 1:1)

#ideas #quotes

--- vault/reading/ddia-ch11.md ---
# DDIA chapter 11 — stream processing

Currently on page 30 of 64. Two-year-old project to finish this book. Notes:

- Event-time vs processing-time distinction is the part I keep forgetting.
- The Lambda architecture critique (parallel batch+stream) — Kreps' point about it being
  operational complexity in a trench coat. I'm convinced.
- Watermarks are the abstraction I underrated.

Open question: do any of these ideas apply to the agent loop's tool-result handling? I think
"event-time" maps to "the moment a building's contents were last edited." Worth a separate
note.

#reading #ddia

--- vault/reading/effective-agents.md ---
# Anthropic — Effective Agents

Read it twice. Best line: "Use the simplest pattern that works." Three tools max for the
specialist (list_buildings, read_building, finish) — the warning against over-tooling
landed.

Counterargument I'm sitting with: tool count isn't the right proxy for complexity. The
loop's branching is the real cost.

#reading #anthropic #agents

--- vault/projects/tomodachi-shipping-plan.md ---
# Tomodachi shipping plan

Submission Oct 26.

Backend: done.
- /api/chat, /api/image, agent loop, collaboration chain, synthesis, dev island, Memory Packs.
- Last open thread: Obsidian Memory Pack (~today).

Frontend (Codex):
- Welcome screen with two paths (try-it / see-my-island).
- R3F island scene + sprite sorting verified.
- Speech bubble flow during collab.
- Artifact card.

Demo script:
- Half 1 — onboarding from blank.
- Half 2 — load saved island, invite Personal Trainer, relaxing-Sunday plan.

Risk: the Memory Pack-grounded artifact has to feel real-real. If it's generic, demo's dead.

#projects #tomodachi

--- vault/projects/open-questions.md ---
# Open questions

- Why does the specialist sometimes only read one building when 2-3 would help? Tighter
  Turn-2 prompt? Examples in the system prompt?
- Should the synthesis quote source-paths from the building contents (e.g. "from
  Obsidian/goals/protein-target.md")? Or is that too cute?
- Is the personality slider system actually doing work, or is it decorative? Ablation TBD.

#projects #open-questions
