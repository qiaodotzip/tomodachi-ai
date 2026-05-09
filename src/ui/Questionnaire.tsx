"use client";

import { ChangeEvent, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  FileText,
  Plus,
  Upload,
} from "lucide-react";
import { TEMPLATE_KEYS, TEMPLATES } from "@/src/data/templates";
import { useStore, type Building, type PersonalitySliders } from "@/src/world/state";
import { Button } from "./Button";
import { Card } from "./Card";
import { cx } from "./cx";

const SLIDERS: Array<{
  key: keyof PersonalitySliders;
  label: string;
  low: string;
  high: string;
}> = [
  {
    key: "curiosity",
    label: "Curiosity",
    low: "Exploratory",
    high: "Careful",
  },
  {
    key: "playfulness",
    label: "Playfulness",
    low: "Playful",
    high: "Focused",
  },
  {
    key: "optimism",
    label: "Optimism",
    low: "Possibility-first",
    high: "Risk-aware",
  },
  {
    key: "conciseness",
    label: "Conciseness",
    low: "Concise",
    high: "Expansive",
  },
  {
    key: "warmth",
    label: "Warmth",
    low: "Warm",
    high: "Direct",
  },
];

function activeBuildings(buildings: Building[]) {
  return buildings.filter((building) => building.active !== false);
}

export function PersonalityScreen() {
  const savedPersonality = useStore((state) => state.personality);
  const savedSelfNote = useStore((state) => state.selfNote);
  const setCurrentStep = useStore((state) => state.setCurrentStep);
  const setPersonality = useStore((state) => state.setPersonality);
  const setSelfNote = useStore((state) => state.setSelfNote);
  const [personality, setLocalPersonality] =
    useState<PersonalitySliders>(savedPersonality);
  const [selfNote, setLocalSelfNote] = useState(savedSelfNote);

  function updateSlider(key: keyof PersonalitySliders, value: number) {
    setLocalPersonality((current) => ({ ...current, [key]: value }));
  }

  function continueToUpload() {
    setPersonality(personality);
    setSelfNote(selfNote.trim());
    // Skip occupation + buildings — main agent represents the user holistically
    // and doesn't specialize. The data step is now a single PDF/MD upload.
    setCurrentStep("data");
  }

  return (
    <section className="mx-auto w-full max-w-4xl">
      <Card className="p-10" tone="warm">
        <Button
          icon={<ArrowLeft className="h-5 w-5" />}
          onClick={() => setCurrentStep("photo")}
          variant="ghost"
        >
          Back
        </Button>

        <div className="mt-8 grid grid-cols-[300px_1fr] gap-10">
          <div>
            <p className="mb-4 text-sm font-bold uppercase text-sage-deep">
              Personality
            </p>
            <h1 className="text-5xl font-bold leading-tight">
              Tune how your resident thinks.
            </h1>
            <p className="mt-5 text-lg font-medium leading-8 text-ink/68">
              These sliders shape the voice your main agent uses later.
            </p>
          </div>

          <div className="space-y-7">
            {SLIDERS.map((slider) => (
              <label className="block" key={slider.key}>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-base font-bold">{slider.label}</span>
                  <span className="rounded-full bg-peach/35 px-3 py-1 text-sm font-bold text-ink/70">
                    {personality[slider.key]}
                  </span>
                </div>
                <input
                  className="w-full accent-peach-deep"
                  max={5}
                  min={1}
                  onChange={(event) =>
                    updateSlider(slider.key, Number(event.target.value))
                  }
                  step={1}
                  type="range"
                  value={personality[slider.key]}
                />
                <div className="mt-2 flex justify-between text-sm font-bold text-ink/55">
                  <span>{slider.low}</span>
                  <span>{slider.high}</span>
                </div>
              </label>
            ))}

            <label className="block">
              <span className="text-base font-bold">One-line note</span>
              <textarea
                className="mt-3 h-28 w-full resize-none rounded-[8px] border border-peach/70 bg-white/80 p-4 text-base font-semibold leading-7 text-ink shadow-inner transition focus:border-peach-deep focus:outline-none"
                maxLength={180}
                onChange={(event) => setLocalSelfNote(event.target.value)}
                placeholder="Trying not to burn out before finals."
                value={selfNote}
              />
            </label>

            <div className="flex justify-end">
              <Button
                icon={<ArrowRight className="h-5 w-5" />}
                iconPosition="right"
                onClick={continueToUpload}
                size="lg"
              >
                Continue
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </section>
  );
}

export function OccupationScreen() {
  const applyTemplate = useStore((state) => state.applyTemplate);
  const setCurrentStep = useStore((state) => state.setCurrentStep);

  function selectOccupation(key: string) {
    applyTemplate(key);
    setCurrentStep("buildings");
  }

  return (
    <section className="mx-auto w-full max-w-6xl">
      <div className="mb-8 flex items-center justify-between">
        <Button
          icon={<ArrowLeft className="h-5 w-5" />}
          onClick={() => setCurrentStep("personality")}
          variant="ghost"
        >
          Back
        </Button>
        <p className="text-sm font-bold uppercase text-sage-deep">
          Occupation
        </p>
      </div>

      <div className="mb-8 max-w-3xl">
        <h1 className="text-5xl font-bold leading-tight">
          Choose the work your island starts from.
        </h1>
        <p className="mt-4 text-lg font-medium leading-8 text-ink/68">
          Each option loads buildings, starter data, and a useful default
          personality.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {TEMPLATE_KEYS.map((key) => {
          const template = TEMPLATES[key];

          return (
            <button
              className="rounded-[8px] border border-peach/55 bg-white/72 p-6 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-peach-deep hover:bg-white"
              key={key}
              onClick={() => selectOccupation(key)}
              type="button"
            >
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] bg-sage/35 text-sage-deep">
                  <BriefcaseBusiness className="h-6 w-6" />
                </span>
                <span>
                  <span className="block text-2xl font-bold">
                    {template.occupationLabel}
                  </span>
                  <span className="mt-2 block text-base font-semibold leading-7 text-ink/66">
                    {template.selfNote}
                  </span>
                </span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="rounded-full bg-cream px-3 py-1 text-sm font-bold text-ink/64">
                  {template.buildings.length} buildings
                </span>
                {template.suggestedSpecialists.map((specialist) => (
                  <span
                    className="rounded-full bg-sky-soft/45 px-3 py-1 text-sm font-bold text-ink/64"
                    key={specialist.occupation}
                  >
                    {specialist.occupationLabel}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function BuildingsScreen() {
  const buildings = useStore((state) => state.buildings);
  const setCurrentStep = useStore((state) => state.setCurrentStep);
  const toggleBuildingActive = useStore((state) => state.toggleBuildingActive);
  const activeCount = useMemo(() => activeBuildings(buildings).length, [buildings]);

  return (
    <section className="mx-auto w-full max-w-6xl">
      <div className="mb-8 flex items-center justify-between">
        <Button
          icon={<ArrowLeft className="h-5 w-5" />}
          onClick={() => setCurrentStep("occupation")}
          variant="ghost"
        >
          Back
        </Button>
        <p className="text-sm font-bold uppercase text-sage-deep">
          Buildings
        </p>
      </div>

      <div className="mb-8 max-w-3xl">
        <h1 className="text-5xl font-bold leading-tight">
          Keep the buildings you want on the island.
        </h1>
        <p className="mt-4 text-lg font-medium leading-8 text-ink/68">
          The active buildings become the context your resident can use.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-5">
        {buildings.map((building) => {
          const checked = building.active !== false;

          return (
            <button
              className={cx(
                "rounded-[8px] border p-5 text-left shadow-soft transition hover:-translate-y-0.5",
                checked
                  ? "border-sage-deep/55 bg-white/78"
                  : "border-ink/10 bg-white/42 opacity-70"
              )}
              key={building.name}
              onClick={() => toggleBuildingActive(building.name)}
              type="button"
            >
              <span className="mb-4 flex items-center justify-between">
                <span className="text-xl font-bold">{building.name}</span>
                <span
                  className={cx(
                    "flex h-8 w-8 items-center justify-center rounded-full border",
                    checked
                      ? "border-sage-deep bg-sage text-ink"
                      : "border-ink/20 bg-white"
                  )}
                >
                  {checked ? <Check className="h-5 w-5" /> : null}
                </span>
              </span>
              <span className="block text-sm font-bold uppercase text-sage-deep">
                {building.type.replaceAll("_", " ")}
              </span>
              <span className="mt-3 block text-base font-semibold leading-7 text-ink/64">
                {building.summary}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-8 flex items-center justify-between">
        <p className="text-base font-bold text-ink/64">
          {activeCount} active building{activeCount === 1 ? "" : "s"}
        </p>
        <Button
          disabled={activeCount === 0}
          icon={<ArrowRight className="h-5 w-5" />}
          iconPosition="right"
          onClick={() => setCurrentStep("data")}
          size="lg"
        >
          Continue
        </Button>
      </div>
    </section>
  );
}

const BUILDING_SLOTS: ReadonlyArray<[number, number, number]> = [
  [-2.5, 0, -1.5],
  [2.5, 0, -1.5],
  [-3, 0, 1.5],
  [3, 0, 1.5],
  [0, 0, -2.8],
];
const MAX_BUILDINGS = BUILDING_SLOTS.length;
const MAX_FILES_PER_BUILDING = 5;

function isAllowedFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return lower.endsWith(".pdf") || lower.endsWith(".md");
}

export function DataScreen() {
  const setCurrentStep = useStore((state) => state.setCurrentStep);
  const buildings = useStore((state) => state.buildings);
  const setBuildings = useStore((state) => state.setBuildings);
  const generateBuildingSprite = useStore(
    (state) => state.generateBuildingSprite
  );
  const setGenerating = useStore((state) => state.setGenerating);

  const [files, setFiles] = useState<File[]>([]);
  const [description, setDescription] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isRevealing, setIsRevealing] = useState(false);

  const slotsLeft = Math.max(0, MAX_BUILDINGS - buildings.length);
  const canAddMore = slotsLeft > 0;
  const canSubmit =
    files.length > 0 && name.trim().length > 0 && canAddMore && !isAdding;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const incoming = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (incoming.length === 0) return;

    const allowed = incoming.filter(isAllowedFile);
    const rejected = incoming.length - allowed.length;
    if (rejected > 0) {
      setError(`${rejected} file${rejected === 1 ? "" : "s"} skipped — only .pdf and .md are accepted.`);
    }

    const merged = [...files, ...allowed].slice(0, MAX_FILES_PER_BUILDING);
    if (files.length + allowed.length > MAX_FILES_PER_BUILDING) {
      setError(`Capped at ${MAX_FILES_PER_BUILDING} files per building.`);
    }
    setFiles(merged);
  }

  function removeFileAt(idx: number) {
    setFiles((current) => current.filter((_, i) => i !== idx));
  }

  function resetForm() {
    setFiles([]);
    setDescription("");
    setName("");
    setError(null);
  }

  async function handleAddBuilding() {
    if (!canSubmit) return;
    setError(null);
    setIsAdding(true);
    try {
      const fileMetadata = await Promise.all(
        files.map(async (file) => {
          const isMarkdown = file.name.toLowerCase().endsWith(".md");
          const text = isMarkdown ? await file.text() : undefined;
          return {
            name: file.name,
            size: file.size,
            type: file.type || (isMarkdown ? "text/markdown" : "application/pdf"),
            text,
          };
        })
      );

      const concatenated = fileMetadata
        .filter((m) => m.text)
        .map((m) => `## ${m.name}\n\n${m.text}`)
        .join("\n\n---\n\n");

      const trimmedName = name.trim();
      const trimmedSummary = description.trim();
      const newBuilding: Building = {
        name: trimmedName,
        summary:
          trimmedSummary ||
          `${files.length} file${files.length === 1 ? "" : "s"}`,
        contents: concatenated,
        type: "user",
        position: BUILDING_SLOTS[buildings.length],
        spriteUrl: "",
        active: true,
        files: fileMetadata,
      };

      setBuildings([...buildings, newBuilding]);
      // Generation deferred to Reveal Island so we can show a single loader
      // for all buildings at once instead of trickling through the placeholder.
      resetForm();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(`Could not add building: ${message}`);
    } finally {
      setIsAdding(false);
    }
  }

  function handleRemoveBuilding(buildingName: string) {
    setBuildings(buildings.filter((b) => b.name !== buildingName));
  }

  async function handleReveal() {
    const toGenerate = buildings.filter((b) => !b.spriteUrl);
    if (toGenerate.length === 0) {
      setCurrentStep("island_reveal");
      return;
    }
    setIsRevealing(true);
    setGenerating(true, "Sketching your buildings…");
    try {
      // Parallel generation — each building hits gpt-image-1 with the base
      // house + its purpose. Errors are caught inside generateBuildingSprite
      // (logged to feed); buildings that fail just keep their placeholder.
      await Promise.all(
        toGenerate.map((b) => generateBuildingSprite(b.name))
      );
    } finally {
      setGenerating(false);
      setIsRevealing(false);
      setCurrentStep("island_reveal");
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl">
      <Card className="p-10" tone="warm">
        <div className="flex items-center justify-between gap-3">
          <Button
            icon={<ArrowLeft className="h-5 w-5" />}
            onClick={() => setCurrentStep("personality")}
            variant="ghost"
          >
            Back
          </Button>
          <span className="rounded-full border border-sage/55 bg-botanical/82 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
            {buildings.length} / {MAX_BUILDINGS} buildings
          </span>
        </div>

        <div className="mt-6">
          <p className="mb-4 text-sm font-bold uppercase tracking-[0.16em] text-sage-deep">
            Your buildings
          </p>
          <h1 className="text-4xl font-bold leading-tight">
            Drop in some files. Each upload becomes a building.
          </h1>
          <p className="mt-4 text-base font-medium leading-7 text-ink/64">
            Up to 5 PDF or MD files per building, up to 5 buildings on the
            island. Click a building later to see what&apos;s inside.
          </p>

          {canAddMore ? (
            <div className="mt-7 rounded-[8px] border border-sage/45 bg-mist/82 p-5">
              <label className="flex min-h-[140px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-peach-deep/55 bg-cream/72 p-5 text-center transition hover:border-peach-deep hover:bg-cream-deep/60">
                <Upload className="h-8 w-8 text-sage-deep" />
                <span className="text-base font-bold text-ink">
                  {files.length > 0 ? "Add more files" : "Choose .pdf or .md files"}
                </span>
                <span className="text-xs font-medium text-ink/55">
                  Up to {MAX_FILES_PER_BUILDING} files · {files.length}/{MAX_FILES_PER_BUILDING} added
                </span>
                <input
                  accept=".pdf,.md,application/pdf,text/markdown"
                  className="hidden"
                  multiple
                  onChange={handleFileChange}
                  type="file"
                />
              </label>

              {files.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {files.map((file, idx) => (
                    <li
                      className="flex items-center justify-between gap-3 rounded-[8px] border border-sage/45 bg-botanical/72 px-3 py-2"
                      key={`${file.name}-${idx}`}
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        <FileText className="h-4 w-4 shrink-0 text-sage-deep" />
                        <span className="truncate text-sm font-bold text-ink">
                          {file.name}
                        </span>
                        <span className="shrink-0 text-xs font-medium text-ink/55">
                          {(file.size / 1024).toFixed(1)} KB
                        </span>
                      </div>
                      <button
                        className="text-xs font-bold text-ink/55 underline-offset-2 hover:text-ink hover:underline"
                        onClick={() => removeFileAt(idx)}
                        type="button"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <label className="mt-4 block">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
                  What is this for?
                </span>
                <textarea
                  className="mt-2 h-16 w-full resize-none rounded-[8px] border border-peach-deep/45 bg-cream/72 p-3 text-sm font-medium leading-6 text-ink placeholder:text-ink/45 focus:border-peach-deep focus:outline-none"
                  maxLength={140}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="study notes, daily logs, fanfic drafts…"
                  value={description}
                />
              </label>

              <label className="mt-3 block">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
                  Building name
                </span>
                <input
                  className="mt-2 h-12 w-full rounded-[8px] border border-peach-deep/45 bg-cream/72 px-3 text-base font-bold text-ink placeholder:text-ink/45 focus:border-peach-deep focus:outline-none"
                  maxLength={40}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Library, Studio, Obsidian…"
                  value={name}
                />
              </label>

              {error ? (
                <p className="mt-3 rounded-[8px] border border-pink-soft/85 bg-pink-soft/30 px-3 py-2 text-sm font-medium text-ink/82">
                  {error}
                </p>
              ) : null}

              <div className="mt-4 flex justify-end">
                <Button
                  disabled={!canSubmit}
                  icon={<Plus className="h-5 w-5" />}
                  isLoading={isAdding}
                  onClick={handleAddBuilding}
                >
                  Add building
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-7 rounded-[8px] border border-sage/45 bg-botanical/72 px-4 py-3 text-sm font-medium text-ink/64">
              You&apos;ve filled all {MAX_BUILDINGS} building slots. Remove one
              below if you want to swap it.
            </div>
          )}

          {buildings.length > 0 ? (
            <div className="mt-6">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
                On the island so far
              </p>
              <ul className="space-y-2">
                {buildings.map((building, idx) => (
                  <li
                    className="flex items-start justify-between gap-3 rounded-[8px] border border-sage/55 bg-botanical/72 px-4 py-3"
                    key={building.name}
                  >
                    <div className="flex-1 overflow-hidden">
                      <p className="flex items-center gap-2">
                        <span className="rounded-full border border-sage-deep/35 bg-mist/82 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-sage-deep">
                          Slot {idx + 1}
                        </span>
                        <span className="font-bold text-ink">{building.name}</span>
                      </p>
                      <p className="mt-1 truncate text-sm font-medium text-ink/62">
                        {building.summary}
                      </p>
                      <p className="mt-1 text-xs font-medium text-ink/45">
                        {building.files?.length ?? 0} file
                        {(building.files?.length ?? 0) === 1 ? "" : "s"}
                      </p>
                    </div>
                    <button
                      className="text-sm font-bold text-ink/55 underline-offset-2 hover:text-ink hover:underline"
                      onClick={() => handleRemoveBuilding(building.name)}
                      type="button"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-8 flex items-center justify-between gap-5">
            <p className="text-base font-medium text-ink/60">
              {buildings.length === 0
                ? "Or skip — your island will start empty."
                : "Reveal whenever you're ready."}
            </p>
            <Button
              disabled={isRevealing}
              icon={<ArrowRight className="h-5 w-5" />}
              iconPosition="right"
              isLoading={isRevealing}
              onClick={handleReveal}
              size="lg"
            >
              {isRevealing ? "Sketching buildings…" : "Reveal island"}
            </Button>
          </div>
        </div>
      </Card>
    </section>
  );
}
