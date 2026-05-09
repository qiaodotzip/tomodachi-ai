// src/world/buildings.ts
//
// Type registry: maps a building-type slug to its display name and sprite
// asset path. Slug values match BUILDING_DESCRIPTORS keys in
// src/agents/prompts.ts so the same string drives both image generation
// and runtime rendering.
//
// 5 symbolic data-buildings per PROJECT.md line 17 — buildings represent
// parts of the user's life (notes, projects, creative work, daily logs,
// wellness). Positions live in templates / devIsland.

export interface BuildingTypeDefinition {
  type: string;
  defaultName: string;
  spriteUrl: string;
}

// Sprite paths point at actual files in /public/assets/. Any building that
// doesn't have a PNG yet keeps a placeholder path; the frontend falls back
// to a colored box. Step 11 (asset gen) populates the missing ones.
export const BUILDING_TYPES: Record<string, BuildingTypeDefinition> = {
  library:  { type: "library",  defaultName: "Library",          spriteUrl: "/assets/library.png" },
  office:   { type: "office",   defaultName: "Project Office",   spriteUrl: "/assets/office.png" /* placeholder — not yet generated */ },
  studio:   { type: "studio",   defaultName: "Creative Studio",  spriteUrl: "/assets/studio.png" /* placeholder — not yet generated */ },
  obsidian: { type: "obsidian", defaultName: "Obsidian Hut",     spriteUrl: "/assets/obsidian_building.png" },
  gym:      { type: "gym",      defaultName: "Gym",              spriteUrl: "/assets/gym.png" },
  calendar: { type: "calendar", defaultName: "Calendar",         spriteUrl: "/assets/calendar.png" },
};

export function getBuildingTypeDef(
  type: string
): BuildingTypeDefinition | undefined {
  return BUILDING_TYPES[type];
}
