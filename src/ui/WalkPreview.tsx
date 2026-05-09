"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Download,
  Pause,
  Play,
  RefreshCw,
  SkipForward,
} from "lucide-react";
import { useStore } from "@/src/world/state";
import { Button } from "./Button";
import { Card } from "./Card";

const DEFAULT_FRAME_MS = 167;

export function WalkPreview({
  onContinue,
}: {
  onContinue?: () => void;
}) {
  const walkFrames = useStore((s) => s.walkFrames);
  const walkSheetUrl = useStore((s) => s.walkSheetUrl);
  const characterImageUrl = useStore((s) => s.characterImageUrl);
  const isGenerating = useStore((s) => s.isGenerating);
  const setCurrentStep = useStore((s) => s.setCurrentStep);
  const generateWalkSheet = useStore((s) => s.generateWalkSheet);

  const [frameMs, setFrameMs] = useState(DEFAULT_FRAME_MS);
  const [frameIdx, setFrameIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const hasFrames = walkFrames.length === 4;
  const fps = Math.round(1000 / frameMs);

  useEffect(() => {
    if (!hasFrames || isPaused) return;
    setFrameIdx(0);
    const id = window.setInterval(() => {
      setFrameIdx((i) => (i + 1) % 4);
    }, frameMs);
    return () => window.clearInterval(id);
  }, [hasFrames, isPaused, frameMs]);

  function handleContinue() {
    if (onContinue) {
      onContinue();
      return;
    }
    setCurrentStep("personality");
  }

  function handleRegenerate() {
    if (!characterImageUrl) return;
    void generateWalkSheet();
  }

  function downloadFrame(idx: number) {
    const url = walkFrames[idx];
    if (!url) return;
    triggerDownload(url, `walk-frame-${idx + 1}.png`);
  }

  function downloadAllFrames() {
    walkFrames.forEach((url, idx) =>
      triggerDownload(url, `walk-frame-${idx + 1}.png`)
    );
  }

  function downloadSheet() {
    if (walkSheetUrl) triggerDownload(walkSheetUrl, "walk-sheet-keyed.png");
  }

  return (
    <section className="mx-auto w-full max-w-5xl">
      <Card className="p-10" tone="sage">
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.16em] text-sage-deep">
          Walk animation
        </p>
        <h1 className="text-4xl font-bold leading-tight">
          Watch them walk.
        </h1>
        <p className="mt-3 text-lg leading-7 text-ink/68">
          The static pose alternates with two stride variants — frames 1 and 3
          are the original idle sprite, frames 2 and 4 are the left and right
          steps. If a step looks off-model (different face, weird scale),
          re-generate.
        </p>

        <div className="mt-8 grid grid-cols-[1fr_320px] gap-6">
          <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[10px] border border-sage/55 bg-mist/82 p-6 shadow-inner">
            {hasFrames ? (
              <>
                <div className="flex h-[340px] w-full items-end justify-center">
                  <img
                    alt={`walk frame ${frameIdx + 1}`}
                    className="max-h-full max-w-full object-contain"
                    src={walkFrames[frameIdx]}
                    style={{ imageRendering: "pixelated" }}
                  />
                </div>
                <p className="mt-3 text-xs font-bold tracking-[0.14em] text-ink/55">
                  FRAME {frameIdx + 1} / 4 · {fps} fps
                </p>
              </>
            ) : (
              <div className="text-center text-ink/55">
                <p className="text-base font-medium">No walk frames yet.</p>
                <p className="mt-2 text-sm">
                  Generate them, or skip ahead — the resident will use the
                  static sprite.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-[8px] border border-sage/45 bg-cream/60 p-4">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
                Playback
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  disabled={!hasFrames}
                  icon={
                    isPaused ? (
                      <Play className="h-4 w-4" />
                    ) : (
                      <Pause className="h-4 w-4" />
                    )
                  }
                  onClick={() => setIsPaused((p) => !p)}
                  size="sm"
                  variant="secondary"
                >
                  {isPaused ? "Play" : "Pause"}
                </Button>
                <Button
                  disabled={!characterImageUrl || isGenerating}
                  icon={<RefreshCw className="h-4 w-4" />}
                  isLoading={isGenerating}
                  onClick={handleRegenerate}
                  size="sm"
                  variant="secondary"
                >
                  Re-gen
                </Button>
              </div>
              <label className="mt-4 block text-[11px] font-bold uppercase tracking-[0.14em] text-sage-deep">
                Frame duration · {frameMs}ms ({fps} fps)
              </label>
              <input
                className="mt-2 w-full"
                disabled={!hasFrames}
                max={400}
                min={50}
                onChange={(e) => setFrameMs(Number(e.target.value))}
                step={10}
                type="range"
                value={frameMs}
              />
            </div>

            {hasFrames ? (
              <div className="rounded-[8px] border border-sage/45 bg-cream/60 p-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
                  Frames · click to download
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {walkFrames.map((url, idx) => (
                    <button
                      className={`rounded-[6px] border p-1 transition ${
                        idx === frameIdx
                          ? "border-sage-deep bg-mist/70 ring-2 ring-sage-deep/40"
                          : "border-sage/45 bg-cream/60 hover:bg-mist/40"
                      }`}
                      key={idx}
                      onClick={() => downloadFrame(idx)}
                      type="button"
                    >
                      <img
                        alt={`frame ${idx + 1}`}
                        className="h-16 w-full object-contain"
                        src={url}
                      />
                      <p className="mt-1 text-center text-[10px] font-bold text-ink/55">
                        {idx + 1}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {walkSheetUrl ? (
          <div className="mt-6 rounded-[8px] border border-sage/45 bg-mist/82 p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
              Pre-split sheet · 2 × 2 grid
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
                className="h-64 w-full object-contain"
                src={walkSheetUrl}
              />
            </div>
            <p className="mt-2 text-[11px] font-medium leading-4 text-ink/55">
              If the four poses aren&apos;t evenly placed in a 2×2 grid with the
              character at the same height in each cell, the cropping is what
              breaks the playback.
            </p>
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button
            icon={<ArrowRight className="h-5 w-5" />}
            iconPosition="right"
            onClick={handleContinue}
            size="lg"
          >
            Continue
          </Button>
          {hasFrames ? (
            <Button
              icon={<Download className="h-5 w-5" />}
              onClick={downloadAllFrames}
              variant="secondary"
            >
              Download all frames
            </Button>
          ) : null}
          {walkSheetUrl ? (
            <Button
              icon={<Download className="h-5 w-5" />}
              onClick={downloadSheet}
              variant="secondary"
            >
              Download sheet
            </Button>
          ) : null}
          <Button
            icon={<SkipForward className="h-5 w-5" />}
            onClick={() => setCurrentStep("photo")}
            variant="ghost"
          >
            Back to photo
          </Button>
        </div>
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
