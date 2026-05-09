"use client";

import {
  ChangeEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ImagePlus,
  SkipForward,
  Upload,
  Wand2,
} from "lucide-react";
import { useStore } from "@/src/world/state";
import { removeBackgroundKey } from "@/src/lib/chromaKey";
import { splitSpriteSheet } from "@/src/lib/spriteSheet";
import { Button } from "./Button";
import { Card } from "./Card";
import { cx } from "./cx";

function errorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  if (message.includes("Phase A stub")) {
    return "Photo transformation is not wired yet.";
  }

  return message || "The photo could not be transformed.";
}

export function PhotoUpload() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const spriteInputRef = useRef<HTMLInputElement>(null);
  const walkInputRef = useRef<HTMLInputElement>(null);
  const characterImageUrl = useStore((state) => state.characterImageUrl);
  const walkFrames = useStore((state) => state.walkFrames);
  const walkSheetUrl = useStore((state) => state.walkSheetUrl);
  const generateNPCFromPhoto = useStore((state) => state.generateNPCFromPhoto);
  const generateWalkSheet = useStore((state) => state.generateWalkSheet);
  const setCharacterImageUrl = useStore((state) => state.setCharacterImageUrl);
  const isGenerating = useStore((state) => state.isGenerating);
  const setCurrentStep = useStore((state) => state.setCurrentStep);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [clothes, setClothes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isTransforming, setIsTransforming] = useState(false);
  const [isChoosingAgain, setIsChoosingAgain] = useState(false);
  const [isWalkBuilding, setIsWalkBuilding] = useState(false);
  const hasCharacter = Boolean(characterImageUrl) && !isChoosingAgain;

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const selectedFileName = useMemo(() => file?.name ?? "", [file]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.target.files?.[0] ?? null;
    setFile(nextFile);
    setError(null);
    setIsChoosingAgain(true);

    setPreviewUrl((currentUrl) => {
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
      return nextFile ? URL.createObjectURL(nextFile) : null;
    });
  }

  async function handleTransform() {
    if (!file) {
      return;
    }

    setError(null);
    setIsTransforming(true);

    try {
      await generateNPCFromPhoto(file, clothes);
      if (!useStore.getState().characterImageUrl) {
        setError("No character image came back yet.");
        return;
      }
      setIsChoosingAgain(false);
    } catch (transformError) {
      setError(errorMessage(transformError));
    } finally {
      setIsTransforming(false);
    }
  }

  async function handleContinue() {
    setError(null);
    setIsWalkBuilding(true);
    let walkSucceeded = false;
    try {
      // Best-effort walking-sprite generation. If it fails, surface the error
      // but still advance — Resident falls back to the static sprite.
      await generateWalkSheet();
      walkSucceeded = useStore.getState().walkFrames.length === 4;
    } catch (walkError) {
      const message =
        walkError instanceof Error ? walkError.message : String(walkError);
      console.warn("[PhotoUpload] walk-sheet generation failed:", message);
      setError(`Walk animation skipped — ${message}`);
    } finally {
      setIsWalkBuilding(false);
      // If frames came back, drop into the preview screen so the user can
      // inspect playback / download / regenerate before continuing. Otherwise
      // skip ahead — the preview has nothing to show.
      setCurrentStep(walkSucceeded ? "walk_preview" : "personality");
    }
  }

  function handleSkipWalk() {
    setError(null);
    setCurrentStep("personality");
  }

  // Dev helper: skip gpt-image-1 and just take a sprite the user already has.
  // Reads the file as a data URL and pipes it straight into characterImageUrl.
  // Will be removed once the AI pipeline is solid enough to not need a bypass.
  function handleSpriteUpload(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!next) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setError("Could not read that file.");
        return;
      }
      setCharacterImageUrl(reader.result);
      setIsChoosingAgain(false);
    };
    reader.onerror = () =>
      setError(reader.error?.message ?? "Could not read that file.");
    reader.readAsDataURL(next);
  }

  // Dev helper: upload a 1×4 walk strip directly. Auto-keys magenta (so the
  // raw base walk PNG works as-is) and splits into 4 frames. Pre-keyed PNGs
  // pass through unchanged because no pixels match magenta.
  async function handleWalkSheetUpload(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!next) return;
    setError(null);
    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error("Could not read that file."));
        reader.onerror = () =>
          reject(reader.error ?? new Error("Could not read that file."));
        reader.readAsDataURL(next);
      });
      const keyed = await removeBackgroundKey(dataUrl, [255, 0, 255]);
      const frames = await splitSpriteSheet(keyed, 2, 2);
      useStore.setState({ walkFrames: frames, walkSheetUrl: keyed });
    } catch (uploadError) {
      const message =
        uploadError instanceof Error ? uploadError.message : String(uploadError);
      setError(`Walk sheet upload failed — ${message}`);
    }
  }

  function chooseAgain() {
    setError(null);
    setIsChoosingAgain(true);
  }

  function downloadCharacter() {
    if (!characterImageUrl) return;
    triggerDownload(characterImageUrl, "character.png");
  }

  function downloadWalkFrames() {
    walkFrames.forEach((frame, idx) => {
      triggerDownload(frame, `walk-frame-${idx + 1}.png`);
    });
  }

  function downloadWalkSheet() {
    if (!walkSheetUrl) return;
    triggerDownload(walkSheetUrl, "walk-sheet-keyed.png");
  }

  if (hasCharacter) {
    return (
      <section className="mx-auto w-full max-w-4xl">
        <Card className="grid grid-cols-[320px_1fr] items-center gap-10 p-10" tone="sage">
          <div className="flex min-h-[420px] items-center justify-center rounded-[8px] border border-sage/55 bg-mist/82 p-8 shadow-inner">
            <CharacterImage
              alt="Selected resident"
              className="max-h-[360px] max-w-full"
              src={characterImageUrl}
            />
          </div>
          <div>
            <p className="mb-4 text-sm font-bold uppercase tracking-[0.16em] text-sage-deep">
              Resident ready
            </p>
            <h1 className="text-5xl font-bold leading-tight">
              This is who will live on your island.
            </h1>
            <p className="mt-5 text-lg font-medium leading-8 text-ink/68">
              Next, tune how they think and speak before the island takes
              shape.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button
                disabled={isWalkBuilding}
                onClick={chooseAgain}
                variant="secondary"
              >
                Choose again
              </Button>
              <Button
                disabled={isWalkBuilding}
                icon={<Download className="h-5 w-5" />}
                onClick={downloadCharacter}
                variant="secondary"
              >
                Download
              </Button>
              {walkFrames.length === 4 ? (
                <Button
                  disabled={isWalkBuilding}
                  icon={<Download className="h-5 w-5" />}
                  onClick={downloadWalkFrames}
                  variant="secondary"
                >
                  Download walk frames
                </Button>
              ) : null}
              {walkSheetUrl ? (
                <Button
                  disabled={isWalkBuilding}
                  icon={<Download className="h-5 w-5" />}
                  onClick={downloadWalkSheet}
                  variant="secondary"
                >
                  Download walk sheet
                </Button>
              ) : null}
              <input
                ref={walkInputRef}
                accept="image/png,image/webp,image/jpeg"
                className="hidden"
                onChange={handleWalkSheetUpload}
                type="file"
              />
              <Button
                disabled={isWalkBuilding}
                icon={<Upload className="h-5 w-5" />}
                onClick={() => walkInputRef.current?.click()}
                variant="secondary"
              >
                Upload walk sheet
              </Button>
            </div>
            {walkSheetUrl ? (
              <div className="mt-5 rounded-[8px] border border-sage/45 bg-mist/82 p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
                  Walk sheet (pre-split)
                </p>
                <div
                  className="rounded-[6px] border border-sage/45 p-1"
                  style={{
                    backgroundImage:
                      "linear-gradient(45deg, rgba(0,0,0,0.05) 25%, transparent 25%), linear-gradient(-45deg, rgba(0,0,0,0.05) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(0,0,0,0.05) 75%), linear-gradient(-45deg, transparent 75%, rgba(0,0,0,0.05) 75%)",
                    backgroundSize: "16px 16px",
                    backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
                  }}
                >
                  <img
                    alt="keyed walk sheet"
                    className="h-32 w-full object-contain"
                    src={walkSheetUrl}
                  />
                </div>
                <p className="mt-2 text-[11px] font-medium leading-4 text-ink/55">
                  This is the full keyed sheet before slicing. If the four
                  poses aren&apos;t evenly spaced left-to-right with the
                  character at the same height in each cell, the cropping
                  below will look broken.
                </p>
              </div>
            ) : null}
            {walkFrames.length === 4 ? (
              <div className="mt-3 rounded-[8px] border border-sage/45 bg-mist/82 p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
                  Split frames (1 → 4)
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {walkFrames.map((frame, idx) => (
                    <div
                      className="rounded-[6px] border border-sage/45 bg-cream/60 p-1"
                      key={idx}
                    >
                      <img
                        alt={`walk frame ${idx + 1}`}
                        className="h-24 w-full object-contain"
                        src={frame}
                      />
                      <p className="mt-1 text-center text-[10px] font-bold text-ink/55">
                        {idx + 1}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                icon={<ArrowRight className="h-5 w-5" />}
                iconPosition="right"
                isLoading={isWalkBuilding}
                onClick={handleContinue}
                size="lg"
              >
                {isWalkBuilding ? "Teaching them to walk…" : "Continue"}
              </Button>
              <Button
                disabled={isWalkBuilding}
                icon={<SkipForward className="h-5 w-5" />}
                onClick={handleSkipWalk}
                variant="ghost"
              >
                Skip walk animation
              </Button>
            </div>
          </div>
        </Card>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-3xl">
      <div className="mb-6 flex items-center justify-between">
        <Button
          icon={<ArrowLeft className="h-5 w-5" />}
          onClick={() => setCurrentStep("name")}
          variant="ghost"
        >
          Back
        </Button>
      </div>

      <Card className="p-10" tone="warm">
        <p className="mb-4 text-sm font-bold uppercase tracking-[0.16em] text-sage-deep">
          Photo to resident
        </p>
        <h1 className="text-4xl font-bold leading-tight">
          Transform a photo into your island resident.
        </h1>
        <p className="mt-4 text-base font-medium leading-7 text-ink/64">
          Upload a portrait and tell us what they should wear. We&apos;ll keep
          the chunky diorama proportions locked.
        </p>
        <input
          ref={fileInputRef}
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
          type="file"
        />
        <button
          className="mt-7 flex min-h-[260px] w-full items-center justify-center rounded-[8px] border border-dashed border-peach-deep/55 bg-mist/82 p-5 text-center transition hover:border-peach-deep hover:bg-cream-deep/60"
          onClick={() => fileInputRef.current?.click()}
          type="button"
        >
          {previewUrl ? (
            <img
              alt="Photo preview"
              className="max-h-[230px] max-w-full rounded-[8px] object-contain"
              src={previewUrl}
            />
          ) : (
            <span className="flex flex-col items-center gap-4 text-ink/62">
              <ImagePlus className="h-12 w-12 text-sage-deep" />
              <span className="text-lg font-bold">Choose a photo</span>
            </span>
          )}
        </button>
        {selectedFileName ? (
          <p className="mt-3 truncate text-sm font-bold text-ink/58">
            {selectedFileName}
          </p>
        ) : null}
        <label className="mt-5 block">
          <span className="text-sm font-bold uppercase tracking-[0.14em] text-sage-deep">
            What are they wearing?
          </span>
          <textarea
            className="mt-2 h-20 w-full resize-none rounded-[8px] border border-peach-deep/45 bg-mist/82 p-3 text-sm font-medium leading-6 text-ink placeholder:text-ink/45 focus:border-peach-deep focus:outline-none"
            maxLength={140}
            onChange={(event) => setClothes(event.target.value)}
            placeholder="sage green hoodie, dark jeans, round glasses"
            value={clothes}
          />
        </label>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Button
            disabled={!file}
            icon={<Wand2 className="h-5 w-5" />}
            isLoading={isTransforming || isGenerating}
            onClick={handleTransform}
            size="lg"
          >
            Transform
          </Button>
          <input
            ref={spriteInputRef}
            accept="image/png,image/webp,image/jpeg"
            className="hidden"
            onChange={handleSpriteUpload}
            type="file"
          />
          <Button
            icon={<Upload className="h-5 w-5" />}
            onClick={() => spriteInputRef.current?.click()}
            variant="secondary"
          >
            Use existing sprite
          </Button>
          {error ? (
            <p className="rounded-[8px] border border-peach-deep/45 bg-mist/82 px-3 py-2 text-sm font-medium text-ink/70">
              {error}
            </p>
          ) : null}
        </div>
        <p className="mt-2 text-xs font-medium text-ink/55">
          Use existing sprite skips Transform — pick a PNG you already have.
        </p>
      </Card>
    </section>
  );
}

function triggerDownload(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function CharacterImage({
  alt,
  className,
  src,
}: {
  alt: string;
  className?: string;
  src: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        aria-label={alt}
        className={cx(
          "flex aspect-[2/3] w-24 items-center justify-center rounded-full bg-gradient-to-b from-peach-deep/75 via-pink-soft/60 to-sky-soft/60 shadow-inner",
          className
        )}
        role="img"
      >
        <span className="h-12 w-12 rounded-full bg-cream/80" />
      </div>
    );
  }

  return (
    <img
      alt={alt}
      className={cx("object-contain", className)}
      onError={() => setFailed(true)}
      src={src}
    />
  );
}
