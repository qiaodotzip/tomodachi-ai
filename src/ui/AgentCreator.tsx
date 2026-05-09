"use client";

import {
  ChangeEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dices,
  ImagePlus,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import {
  buildPhotoToNpcPrompt,
  WALK_SHEET_PROMPT,
  type PersonalitySliders,
} from "@/src/agents/prompts";
import {
  detectBackgroundColor,
  removeBackgroundKey,
} from "@/src/lib/chromaKey";
import {
  fileToBase64,
  splitSpriteSheet,
  urlToBase64,
} from "@/src/lib/spriteSheet";
import { useStore } from "@/src/world/state";
import { SPECIALISTS } from "./specialists";
import { Button } from "./Button";
import { Card } from "./Card";
import { cx } from "./cx";

type Step = "name" | "photo" | "walk" | "occupation" | "personality";

const STEPS: ReadonlyArray<{ key: Step; label: string }> = [
  { key: "name", label: "Name" },
  { key: "photo", label: "Look" },
  { key: "walk", label: "Walk" },
  { key: "occupation", label: "Specialty" },
  { key: "personality", label: "Vibe" },
];

const RESIDENT_SLOTS: ReadonlyArray<[number, number, number]> = [
  [-2.2, 0, 1.6],
  [2.2, 0, 1.6],
  [-3, 0, -0.4],
  [3, 0, -0.4],
  [0, 0, 2.4],
  [-1.4, 0, -2.6],
  [1.4, 0, -2.6],
];

interface AgentDraft {
  name: string;
  clothes: string;
  characterImageUrl: string;
  walkFrames: string[];
  occupation: string;
  occupationLabel: string;
  personality: PersonalitySliders;
}

const EMPTY_DRAFT: AgentDraft = {
  name: "",
  clothes: "",
  characterImageUrl: "",
  walkFrames: [],
  occupation: "",
  occupationLabel: "",
  personality: { curiosity: 3, playfulness: 3, optimism: 3, conciseness: 3, warmth: 3 },
};

function rollPersonality(): PersonalitySliders {
  const r = () => 1 + Math.floor(Math.random() * 5);
  return {
    curiosity: r(),
    playfulness: r(),
    optimism: r(),
    conciseness: r(),
    warmth: r(),
  };
}

function vibeLabel(p: PersonalitySliders): string {
  const adjectives: Array<{ trait: keyof PersonalitySliders; low: string; high: string }> = [
    { trait: "curiosity", low: "Curious", high: "Cautious" },
    { trait: "playfulness", low: "Playful", high: "Focused" },
    { trait: "optimism", low: "Sunny", high: "Skeptical" },
    { trait: "conciseness", low: "Concise", high: "Expansive" },
    { trait: "warmth", low: "Warm", high: "Direct" },
  ];
  const ranked = adjectives
    .map((a) => {
      const v = p[a.trait];
      const distance = Math.abs(v - 3);
      const label = v <= 2 ? a.low : v >= 4 ? a.high : null;
      return { distance, label };
    })
    .filter((x) => x.label !== null)
    .sort((a, b) => b.distance - a.distance);
  if (ranked.length === 0) return "Even-keeled";
  if (ranked.length === 1) return ranked[0].label!;
  return `${ranked[0].label} & ${ranked[1].label}`;
}

interface PostImageBody {
  prompt: string;
  inputImage?: string;
  inputImages?: string[];
  size?: "1024x1024" | "1024x1536" | "1536x1024";
}

interface PostImageResult {
  url: string;
  base64: string;
}

async function postImage(body: PostImageBody): Promise<PostImageResult> {
  const res = await fetch("/api/image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text().catch(() => "");
    throw new Error(`/api/image ${res.status}: ${err.slice(0, 200)}`);
  }
  const data = (await res.json()) as
    | PostImageResult
    | { error: { code: string; message: string } };
  if ("error" in data) {
    throw new Error(`${data.error.code}: ${data.error.message}`);
  }
  return data;
}

interface AgentCreatorProps {
  onClose: () => void;
}

export function AgentCreator({ onClose }: AgentCreatorProps) {
  const addResident = useStore((s) => s.addResident);
  const residents = useStore((s) => s.residents);
  const setSpecialistDraft = useStore((s) => s.setSpecialistDraft);
  const [step, setStep] = useState<Step>("name");
  const [draft, setDraft] = useState<AgentDraft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);

  function patch(p: Partial<AgentDraft>) {
    setDraft((d) => ({ ...d, ...p }));
  }

  function gotoStep(next: Step) {
    setError(null);
    setStep(next);
  }

  return (
    <AnimatePresence>
      <motion.div
        animate={{ opacity: 1 }}
        className="fixed inset-0 z-40 flex items-center justify-center bg-ink/45 backdrop-blur-sm px-6 py-8"
        exit={{ opacity: 0 }}
        initial={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      >
        <motion.div
          animate={{ scale: 1, opacity: 1, y: 0 }}
          className="w-full max-w-2xl"
          exit={{ scale: 0.96, opacity: 0, y: 10 }}
          initial={{ scale: 0.96, opacity: 0, y: 10 }}
          transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
        >
          <Card className="relative max-h-[85vh] overflow-y-auto p-8" tone="warm">
            <button
              aria-label="Close"
              className="absolute right-5 top-5 rounded-full border border-transparent p-1.5 text-ink/55 transition hover:border-peach-deep/45 hover:bg-mist/82 hover:text-ink"
              onClick={onClose}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
            <StepRail current={step} />
            {error ? (
              <p className="mt-4 rounded-[8px] border border-pink-soft/85 bg-pink-soft/30 px-3 py-2 text-sm font-medium text-ink/82">
                {error}
              </p>
            ) : null}
            {step === "name" && (
              <NameStep
                onContinue={(name) => {
                  patch({ name });
                  gotoStep("photo");
                }}
                value={draft.name}
              />
            )}
            {step === "photo" && (
              <PhotoStep
                clothes={draft.clothes}
                onBack={() => gotoStep("name")}
                onCharacterReady={(url) => {
                  patch({ characterImageUrl: url });
                  gotoStep("walk");
                }}
                onClothesChange={(value) => patch({ clothes: value })}
                onError={setError}
              />
            )}
            {step === "walk" && (
              <WalkStep
                characterImageUrl={draft.characterImageUrl}
                onBack={() => gotoStep("photo")}
                onError={setError}
                onFramesReady={(frames) => {
                  patch({ walkFrames: frames });
                  gotoStep("occupation");
                }}
                onSkip={() => gotoStep("occupation")}
              />
            )}
            {step === "occupation" && (
              <OccupationStep
                onBack={() => gotoStep("walk")}
                onSelect={(occupation, label) => {
                  patch({
                    occupation,
                    occupationLabel: label,
                    // Seed personality from the specialty's defaults so the
                    // first roll feels in-character; user can re-roll if they
                    // want pure chance.
                    personality:
                      SPECIALISTS[occupation]?.personality ?? rollPersonality(),
                  });
                  gotoStep("personality");
                }}
                selected={draft.occupation}
              />
            )}
            {step === "personality" && (
              <PersonalityStep
                name={draft.name}
                occupationLabel={draft.occupationLabel}
                onBack={() => gotoStep("occupation")}
                onSubmit={(personality) => {
                  // Runs inside a button click handler, so calling addResident
                  // here is safe — it batches with the parent's modal-close
                  // setState. Earlier version wrapped this in setDraft's
                  // updater, which broke React's "no setState during render"
                  // rule.
                  handleSubmitWithDraft({ ...draft, personality });
                }}
                personality={draft.personality}
              />
            )}
          </Card>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );

  function handleSubmitWithDraft(d: AgentDraft) {
    if (!d.name.trim() || !d.characterImageUrl || !d.occupation) {
      setError("Some fields are still empty.");
      return;
    }
    const slot =
      RESIDENT_SLOTS[residents.length % RESIDENT_SLOTS.length];
    addResident({
      name: d.name.trim(),
      characterImageUrl: d.characterImageUrl,
      walkFrames: d.walkFrames,
      occupation: d.occupation,
      occupationLabel: d.occupationLabel,
      personality: d.personality,
      position: [slot[0], slot[1], slot[2]],
    });
    // Mirror the new agent into the singular `specialist` slot so the
    // existing collab + game-event pipelines (which read state.specialist)
    // can use the most-recently-added resident as the conversation partner.
    setSpecialistDraft({
      occupation: d.occupation,
      occupationLabel: d.occupationLabel,
      personality: d.personality,
      characterImageUrl: d.characterImageUrl,
    });
    onClose();
  }
}

// ---------------------------------------------------------------------------
// Step rail
// ---------------------------------------------------------------------------

function StepRail({ current }: { current: Step }) {
  const idx = STEPS.findIndex((s) => s.key === current);
  return (
    <div className="mb-6">
      <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-sage-deep">
        Add an agent · Step {idx + 1} of {STEPS.length}
      </p>
      <div className="flex items-center gap-1.5">
        {STEPS.map((s, i) => (
          <div
            className={cx(
              "h-1 flex-1 rounded-full transition",
              i <= idx ? "bg-peach-deep" : "bg-sage/35"
            )}
            key={s.key}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 1 — Name
// ---------------------------------------------------------------------------

function NameStep({
  onContinue,
  value,
}: {
  onContinue: (name: string) => void;
  value: string;
}) {
  const [name, setName] = useState(value);
  const trimmed = name.trim();
  return (
    <div>
      <h2 className="text-3xl font-bold leading-tight">Who's joining you?</h2>
      <p className="mt-2 text-base font-medium leading-7 text-ink/68">
        Give your new resident a name. They'll live on your island and have
        their own opinions.
      </p>
      <input
        autoFocus
        className="mt-6 h-14 w-full rounded-[8px] border border-peach-deep/45 bg-mist/82 px-4 text-xl font-bold text-ink placeholder:text-ink/45 focus:border-peach-deep focus:outline-none"
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && trimmed) onContinue(trimmed);
        }}
        placeholder="Mia, Alex, Jules…"
        value={name}
      />
      <div className="mt-7 flex justify-end">
        <Button
          disabled={!trimmed}
          icon={<ArrowRight className="h-5 w-5" />}
          iconPosition="right"
          onClick={() => onContinue(trimmed)}
        >
          Continue
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2 — Photo + clothes (NPC generation)
// ---------------------------------------------------------------------------

function PhotoStep({
  clothes,
  onBack,
  onCharacterReady,
  onClothesChange,
  onError,
}: {
  clothes: string;
  onBack: () => void;
  onCharacterReady: (url: string) => void;
  onClothesChange: (value: string) => void;
  onError: (msg: string | null) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const spriteInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0] ?? null;
    setFile(next);
    onError(null);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return next ? URL.createObjectURL(next) : null;
    });
  }

  async function transform() {
    if (!file) return;
    onError(null);
    setIsWorking(true);
    try {
      const [baseB64, photoB64] = await Promise.all([
        urlToBase64("/assets/base/static.png"),
        fileToBase64(file),
      ]);
      const result = await postImage({
        prompt: buildPhotoToNpcPrompt(clothes.trim()),
        inputImages: [baseB64, photoB64],
        size: "1024x1536",
      });
      const detected = await detectBackgroundColor(result.url);
      const keyed = await removeBackgroundKey(result.url, detected);
      onCharacterReady(keyed);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsWorking(false);
    }
  }

  function uploadDirect(e: ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!next) return;
    onError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onCharacterReady(reader.result);
      else onError("Could not read that file.");
    };
    reader.onerror = () => onError("Could not read that file.");
    reader.readAsDataURL(next);
  }

  return (
    <div>
      <h2 className="text-3xl font-bold leading-tight">What do they look like?</h2>
      <p className="mt-2 text-base font-medium leading-7 text-ink/68">
        Same flow as your own NPC — drop in a portrait, describe the outfit,
        we'll keep the diorama proportions.
      </p>

      <input
        ref={fileInputRef}
        accept="image/*"
        className="hidden"
        onChange={handleFile}
        type="file"
      />
      <button
        className="mt-5 flex min-h-[200px] w-full items-center justify-center rounded-[8px] border border-dashed border-peach-deep/55 bg-mist/82 p-5 text-center transition hover:border-peach-deep hover:bg-cream-deep/60"
        onClick={() => fileInputRef.current?.click()}
        type="button"
      >
        {previewUrl ? (
          <img
            alt="portrait preview"
            className="max-h-[180px] max-w-full rounded-[8px] object-contain"
            src={previewUrl}
          />
        ) : (
          <span className="flex flex-col items-center gap-3 text-ink/62">
            <ImagePlus className="h-10 w-10 text-sage-deep" />
            <span className="text-base font-bold">Choose a portrait</span>
          </span>
        )}
      </button>

      <label className="mt-4 block">
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
          What are they wearing?
        </span>
        <textarea
          className="mt-2 h-16 w-full resize-none rounded-[8px] border border-peach-deep/45 bg-mist/82 p-3 text-sm font-medium leading-6 text-ink placeholder:text-ink/45 focus:border-peach-deep focus:outline-none"
          maxLength={140}
          onChange={(e) => onClothesChange(e.target.value)}
          placeholder="cream linen shirt, navy trousers"
          value={clothes}
        />
      </label>

      <input
        ref={spriteInputRef}
        accept="image/png,image/webp,image/jpeg"
        className="hidden"
        onChange={uploadDirect}
        type="file"
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Button
          disabled={isWorking}
          icon={<ArrowLeft className="h-5 w-5" />}
          onClick={onBack}
          variant="ghost"
        >
          Back
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            icon={<Upload className="h-5 w-5" />}
            onClick={() => spriteInputRef.current?.click()}
            variant="secondary"
          >
            Use existing sprite
          </Button>
          <Button
            disabled={!file}
            icon={<Wand2 className="h-5 w-5" />}
            isLoading={isWorking}
            onClick={transform}
          >
            Transform
          </Button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 3 — Walk generation
// ---------------------------------------------------------------------------

function WalkStep({
  characterImageUrl,
  onBack,
  onError,
  onFramesReady,
  onSkip,
}: {
  characterImageUrl: string;
  onBack: () => void;
  onError: (msg: string | null) => void;
  onFramesReady: (frames: string[]) => void;
  onSkip: () => void;
}) {
  const walkInputRef = useRef<HTMLInputElement>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [frames, setFrames] = useState<string[] | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const fired = useRef(false);

  async function generate() {
    if (!characterImageUrl) {
      onError("No character image — go back and produce one first.");
      return;
    }
    onError(null);
    setIsWorking(true);
    try {
      const [baseB64, charB64] = await Promise.all([
        urlToBase64("/assets/base/walk2.png"),
        urlToBase64(characterImageUrl),
      ]);
      const result = await postImage({
        prompt: WALK_SHEET_PROMPT,
        inputImages: [baseB64, charB64],
        size: "1024x1024",
      });
      const detected = await detectBackgroundColor(result.url);
      const keyed = await removeBackgroundKey(result.url, detected);
      const split = await splitSpriteSheet(keyed, 2, 2);
      setSheetUrl(keyed);
      setFrames(split);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsWorking(false);
    }
  }

  // Auto-fire on enter (once).
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    void generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function uploadSheet(e: ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!next) return;
    onError(null);
    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error("Could not read that file."));
        reader.onerror = () => reject(reader.error ?? new Error("Could not read"));
        reader.readAsDataURL(next);
      });
      const keyed = await removeBackgroundKey(dataUrl, [255, 0, 255]);
      const split = await splitSpriteSheet(keyed, 2, 2);
      setSheetUrl(keyed);
      setFrames(split);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div>
      <h2 className="text-3xl font-bold leading-tight">Teach them to walk.</h2>
      <p className="mt-2 text-base font-medium leading-7 text-ink/68">
        Same 2×2 walking grid as your own character. Auto-running when you
        landed here — usually about 25 seconds.
      </p>

      <input
        ref={walkInputRef}
        accept="image/png,image/webp,image/jpeg"
        className="hidden"
        onChange={uploadSheet}
        type="file"
      />

      {isWorking ? (
        <div className="mt-6 rounded-[8px] border border-sage/45 bg-mist/82 px-4 py-6 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-sage-deep animate-loader-drift" />
          <p className="mt-3 text-sm font-bold text-ink">Sketching the walk…</p>
        </div>
      ) : null}

      {sheetUrl && !isWorking ? (
        <div className="mt-5 rounded-[8px] border border-sage/45 bg-mist/82 p-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
            Walk sheet
          </p>
          <img
            alt="walk sheet"
            className="h-32 w-full object-contain"
            src={sheetUrl}
          />
        </div>
      ) : null}

      {frames && frames.length === 4 && !isWorking ? (
        <div className="mt-3 grid grid-cols-4 gap-2">
          {frames.map((f, i) => (
            <div
              className="rounded-[6px] border border-sage/45 bg-cream/60 p-1"
              key={i}
            >
              <img
                alt={`frame ${i + 1}`}
                className="h-20 w-full object-contain"
                src={f}
              />
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Button
          disabled={isWorking}
          icon={<ArrowLeft className="h-5 w-5" />}
          onClick={onBack}
          variant="ghost"
        >
          Back
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            disabled={isWorking}
            icon={<Upload className="h-5 w-5" />}
            onClick={() => walkInputRef.current?.click()}
            variant="secondary"
          >
            Upload walk sheet
          </Button>
          <Button
            disabled={isWorking}
            onClick={onSkip}
            variant="secondary"
          >
            Skip walk
          </Button>
          <Button
            disabled={isWorking || !frames || frames.length !== 4}
            icon={<ArrowRight className="h-5 w-5" />}
            iconPosition="right"
            onClick={() => frames && onFramesReady(frames)}
          >
            Continue
          </Button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4 — Occupation pick
// ---------------------------------------------------------------------------

function OccupationStep({
  onBack,
  onSelect,
  selected,
}: {
  onBack: () => void;
  onSelect: (occupation: string, label: string) => void;
  selected: string;
}) {
  const entries = useMemo(() => Object.values(SPECIALISTS), []);
  return (
    <div>
      <h2 className="text-3xl font-bold leading-tight">What's their thing?</h2>
      <p className="mt-2 text-sm font-medium leading-6 text-ink/64">
        This is the AI agent's specialisation — the craft they bring when
        they collaborate with you. Pick the angle you'd want a second
        opinion from.
      </p>
      <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {entries.map((entry) => {
          const isSelected = selected === entry.occupation;
          return (
            <button
              className={cx(
                "rounded-[8px] border px-4 py-3 text-left transition hover:-translate-y-0.5",
                isSelected
                  ? "border-peach-deep bg-peach/22"
                  : "border-sky-soft/65 bg-white/72 hover:border-peach/55 hover:bg-cream"
              )}
              key={entry.occupation}
              onClick={() => onSelect(entry.occupation, entry.occupationLabel)}
              type="button"
            >
              <p className="font-bold text-ink">{entry.occupationLabel}</p>
              <p className="mt-0.5 text-xs font-medium leading-5 text-ink/68">
                {entry.tagline}
              </p>
            </button>
          );
        })}
      </div>
      <div className="mt-6 flex justify-between">
        <Button
          icon={<ArrowLeft className="h-5 w-5" />}
          onClick={onBack}
          variant="ghost"
        >
          Back
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 5 — Random personality reveal
// ---------------------------------------------------------------------------

const SLIDER_LABELS: Array<{ key: keyof PersonalitySliders; label: string; low: string; high: string }> = [
  { key: "curiosity", label: "Curiosity", low: "Curious", high: "Cautious" },
  { key: "playfulness", label: "Playfulness", low: "Playful", high: "Focused" },
  { key: "optimism", label: "Optimism", low: "Sunny", high: "Skeptical" },
  { key: "conciseness", label: "Conciseness", low: "Concise", high: "Expansive" },
  { key: "warmth", label: "Warmth", low: "Warm", high: "Direct" },
];

function PersonalityStep({
  name,
  occupationLabel,
  onBack,
  onSubmit,
  personality,
}: {
  name: string;
  occupationLabel: string;
  onBack: () => void;
  onSubmit: (p: PersonalitySliders) => void;
  personality: PersonalitySliders;
}) {
  const [current, setCurrent] = useState<PersonalitySliders>(personality);
  const [rollKey, setRollKey] = useState(0);

  function reroll() {
    setCurrent(rollPersonality());
    setRollKey((k) => k + 1);
  }

  return (
    <div>
      <h2 className="text-3xl font-bold leading-tight">A vibe roll for {name || "them"}.</h2>
      <p className="mt-2 text-sm font-medium leading-6 text-ink/64">
        We're rolling random personality knobs for your{" "}
        <span className="font-bold">{occupationLabel || "new agent"}</span>. Reroll
        until it feels right.
      </p>

      <motion.div
        animate={{ scale: 1, opacity: 1 }}
        className="mt-5 rounded-[8px] border border-peach-deep/45 bg-mist/82 px-5 py-4 text-center"
        initial={{ scale: 0.96, opacity: 0 }}
        key={rollKey}
        transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1] }}
      >
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-sage-deep">
          Vibe
        </p>
        <p className="mt-1 text-2xl font-bold text-ink">{vibeLabel(current)}</p>
      </motion.div>

      <div className="mt-5 space-y-3">
        {SLIDER_LABELS.map((slider) => {
          const value = current[slider.key];
          return (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="rounded-[8px] border border-sage/45 bg-cream/60 px-4 py-3"
              initial={{ opacity: 0, y: 6 }}
              key={`${rollKey}-${slider.key}`}
              transition={{ duration: 0.35, delay: 0.05 }}
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm font-bold text-ink">{slider.label}</span>
                <span className="rounded-full bg-peach-deep/20 px-2.5 py-0.5 text-xs font-bold text-peach-deep">
                  {value} / 5
                </span>
              </div>
              <div className="flex h-1.5 w-full items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span
                    className={cx(
                      "h-1.5 flex-1 rounded-full transition",
                      n <= value ? "bg-peach-deep" : "bg-sage/35"
                    )}
                    key={n}
                  />
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[11px] font-medium text-ink/55">
                <span>{slider.low}</span>
                <span>{slider.high}</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Button
          icon={<ArrowLeft className="h-5 w-5" />}
          onClick={onBack}
          variant="ghost"
        >
          Back
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            icon={<Dices className="h-5 w-5" />}
            onClick={reroll}
            variant="secondary"
          >
            Reroll
          </Button>
          <Button
            icon={<Check className="h-5 w-5" />}
            iconPosition="right"
            onClick={() => onSubmit(current)}
            size="lg"
          >
            Add to island
          </Button>
        </div>
      </div>
    </div>
  );
}
