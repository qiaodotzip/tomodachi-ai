# Agent 3 Updated Instructions: Local Data Pipeline / Memory Pack Agent

## Context

We are no longer using Adaption Labs.

The project will use a lightweight local data pipeline instead. The pipeline converts raw Kaggle/mock data into clean `IslandMemory` records that the app can use.

The current Kaggle source file is:

```txt
Daily_Habit_Tracker.csv
```

The app should not depend directly on Kaggle column names. Kaggle is only the first source. The app should depend on the normalized `IslandMemory` schema.

---

## Your Role

You are **Agent 3: Data Pipeline Agent**.

Your job is to prepare the data layer for the island app.

You should:

- Build the data contract.
- Build the local converter.
- Build the Gym / Wellness Hut memory pack.
- Expose clean loader functions for the rest of the app.

You should not:

- Build major UI.
- Use Adaption Labs.
- Scrape random sites.
- Call external APIs.
- Put raw Kaggle column logic inside UI components.

---

## Product Direction

The island has buildings.

Each building has a structured memory pack.

For this task, build:

```txt
Daily_Habit_Tracker.csv
→ local converter script
→ Gym / Wellness Hut Memory Pack
→ IslandMemory JSON
→ wellness coach agent
```

The final app story is:

> Each island building is powered by a structured Memory Pack. For the demo, the Gym / Wellness Hut uses a Memory Pack generated from public Kaggle habit data. Later, users could privately import their own personal-style data into the same format.

---

## Primary Goal

Create a local data pipeline for the **Gym / Wellness Hut** building.

Input:

```txt
Daily_Habit_Tracker.csv
```

Output:

```txt
src/data/gymMemoryPack.json
```

The output should be a clean list of `IslandMemory` records.

---

## Required Schema

Create or update this shared type:

```ts
export type IslandMemory = {
  id: string;
  buildingId: string;
  buildingType: string;
  title: string;
  summary: string;
  sourceType: string;
  content: string;
  agentHints: string[];
  metadata: {
    userId?: string | null;
    date?: string | null;
    wakeUpTime?: string | null;

    sleepHours?: number | null;
    steps?: number | null;
    caloriesBurned?: number | null;
    waterIntakeMl?: number | null;
    moodScore?: number | null;
    studyHours?: number | null;

    energyLevel?: "low" | "medium" | "high" | null;
    riskLevel?: "low" | "medium" | "high" | null;

    sourceRowIndex?: number;
  };
};
```

Avoid adding fields that do not exist in the dataset unless they are clearly derived.

Avoid these unless the raw CSV actually contains them:

```txt
exerciseMinutes
screenTime
workHours
mood as text
hydrationLevel as text
```

Use the actual Kaggle columns where possible.

---

## Expected Kaggle Columns

Inspect `Daily_Habit_Tracker.csv` before hardcoding.

The dataset may contain columns like:

```txt
User_ID
Date
Wake_Up_Time
Sleep_Hours
Steps
Calories_Burned
Water_Intake_ml
Mood_Score
Study_Hours
```

If a column is missing, handle it gracefully with `null`.

---

## Suggested File Structure

Prefer this structure, but adapt to the existing repo if needed:

```txt
src/types/islandMemory.ts
src/data/gymMemoryPack.json
src/data/getGymMemories.ts
scripts/convertDailyHabitsToIslandMemory.ts
```

Optional folders:

```txt
data/raw/Daily_Habit_Tracker.csv
data/generated/gymMemoryPack.full.json
src/data/gymMemoryPack.json
```

The app should use the small `src/data/gymMemoryPack.json`, not the full raw CSV.

---

## Converter Script Requirements

Create a script that:

1. Reads `Daily_Habit_Tracker.csv`.
2. Converts each row into an `IslandMemory`.
3. Derives a simple `energyLevel`.
4. Derives a simple `riskLevel`.
5. Writes the output to JSON.
6. Validates every output item.
7. Creates a small demo memory pack of around 10–25 records.

The script should not crash because of one bad row. If a row fails validation, skip it and log why.

---

## Example Output Record

```json
{
  "id": "gym-user-1-2024-01-01",
  "buildingId": "gym",
  "buildingType": "wellness",
  "title": "Balanced wellness day",
  "summary": "This day shows solid movement, reasonable sleep, and a positive mood score.",
  "sourceType": "daily_habit_tracker",
  "content": "Sleep: 7.5 hours. Steps: 9500. Calories burned: 420. Water intake: 2100 ml. Mood score: 8. Study hours: 3.",
  "agentHints": ["habit reflection", "wellness check-in", "activity encouragement"],
  "metadata": {
    "userId": "1",
    "date": "2024-01-01",
    "wakeUpTime": "07:00",
    "sleepHours": 7.5,
    "steps": 9500,
    "caloriesBurned": 420,
    "waterIntakeMl": 2100,
    "moodScore": 8,
    "studyHours": 3,
    "energyLevel": "high",
    "riskLevel": "low",
    "sourceRowIndex": 0
  }
}
```

---

## ID Generation

Generate stable IDs using available row values.

Preferred pattern:

```txt
gym-user-{userId}-{date}
```

Fallback pattern:

```txt
gym-row-{sourceRowIndex}
```

Sanitize spaces, slashes, and special characters.

---

## Derived Logic

Use simple transparent rules. Do not overcomplicate this.

### Energy Level

Suggested logic:

```txt
high:
- sleepHours >= 7
- steps >= 8000
- moodScore >= 7

medium:
- sleepHours >= 6
- moodScore >= 5

low:
- otherwise
```

### Risk Level

Suggested logic:

```txt
high:
- sleepHours < 5 OR moodScore <= 3 OR waterIntakeMl < 1000

medium:
- sleepHours < 6 OR steps < 3000 OR moodScore <= 5

low:
- otherwise
```

These are not medical labels. They are only app-level signals for gentle coaching.

---

## Summary Rules

Generated summaries should be:

```txt
gentle
non-medical
friendly
short
useful for a wellness coach agent
```

Do not:

- Diagnose.
- Give medical advice.
- Shame the user.
- Invent private details.
- Make strong claims from weak data.

Good summary examples:

```txt
This day suggests a lower-energy wellness pattern, with limited sleep and a lower mood score.
```

```txt
This day shows strong movement and a positive mood score, making it a good candidate for encouragement and habit reflection.
```

```txt
This day has mixed signals: decent study time, but lower sleep and hydration may call for a gentler plan.
```

---

## Title Rules

Titles should be short and useful.

Examples:

```txt
Balanced wellness day
Low-energy recovery day
Strong activity day
Hydration check-in
Study-focused day
Gentle reset day
```

---

## Agent Hints

Each record should include 2–5 short hints.

Examples:

```txt
habit reflection
wellness check-in
activity encouragement
gentle recovery
hydration reminder
sleep reflection
study balance
positive reinforcement
```

Choose hints based on the row values.

---

## Loader Function

Expose one simple function for the rest of the app:

```ts
export function getGymMemories(): IslandMemory[] {
  // load and return gym memory pack
}
```

Optional helper:

```ts
export function getGymMemoriesForUser(userId: string): IslandMemory[] {
  // filter by metadata.userId
}
```

Agents 1 and 2 should only need to call `getGymMemories()`.

They should not need to know anything about Kaggle, CSVs, or raw columns.

---

## Validation

Add a simple validator function.

It should check:

```txt
id exists
buildingId exists
buildingType exists
title exists
summary exists
sourceType exists
content exists
agentHints is an array
metadata exists
```

If a record fails validation:

1. Log the reason.
2. Skip the record.
3. Continue processing.

---

## Recommended Implementation Notes

Use a CSV parser rather than manual string splitting.

For TypeScript projects, use one of:

```txt
csv-parse
papaparse
```

If the repo does not already have a CSV parser, use the simplest dependency that fits the project.

Keep the converter script separate from runtime app code.

The UI should never parse CSV directly.

---

## Initial Seed Data Requirement

Create a small starter memory pack with around **10–25 records**.

Do not import the full Kaggle dataset into the app yet.

Recommended outputs:

```txt
data/generated/gymMemoryPack.full.json
src/data/gymMemoryPack.json
```

Where:

```txt
gymMemoryPack.full.json = full converted dataset
gymMemoryPack.json = small demo subset used by the app
```

---

## Integration Contract With Agents 1 and 2

Agents 1 and 2 may build the island UI and agent behavior while you work.

To avoid merge conflicts:

- Do not heavily edit UI components.
- Do not rename shared app folders unless necessary.
- Only expose stable data functions and types.
- Communicate that `getGymMemories()` is the main integration point.

The contract is:

```txt
Agents 1 and 2 call getGymMemories()
Agent 3 owns how the data is generated and validated
```

---

## Do Not Do

Do not use Adaption Labs.

Do not scrape random websites.

Do not call external APIs.

Do not build a giant dataset platform.

Do not put raw Kaggle column logic inside React components.

Do not make the wellness agent depend directly on CSV rows.

Do not generate medical advice.

Do not upload or process private personal data.

---

## Success Criteria

You are done when:

1. The app has a stable `IslandMemory` type.
2. There is a local converter from `Daily_Habit_Tracker.csv` to `IslandMemory`.
3. There is a small Gym / Wellness Hut memory pack.
4. The app can load Gym memories using `getGymMemories()`.
5. Records are validated before use.
6. The generated data is clean enough for an AI agent to summarize or create a wellness card.
7. Agents 1 and 2 can continue working without merge conflicts.

---

## Final Framing

The project should not say:

> We use Adaption Labs to make datasets.

The project should say:

> Each island building is powered by a structured Memory Pack. For the demo, the Gym / Wellness Hut uses a Memory Pack generated from public Kaggle habit data. Later, users could privately import their own personal-style data into the same format.

This keeps the app simple, local, and demo-ready.
