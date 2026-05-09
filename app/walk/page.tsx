"use client";

import { ErrorBoundary } from "@/src/ui/ErrorBoundary";
import { WalkPreview } from "@/src/ui/WalkPreview";
import { useStore } from "@/src/world/state";
import { DEV_ISLAND_PERSONA } from "@/src/data/devIsland";

export default function WalkPage() {
  const characterImageUrl = useStore((s) => s.characterImageUrl);
  const walkFrames = useStore((s) => s.walkFrames);
  const isGenerating = useStore((s) => s.isGenerating);
  const generatingMessage = useStore((s) => s.generatingMessage);

  function loadDevCharacter() {
    useStore.setState({
      characterImageUrl: DEV_ISLAND_PERSONA.characterImageUrl,
    });
  }

  function generateWalk() {
    void useStore.getState().generateWalkSheet();
  }

  function reset() {
    useStore.setState({
      characterImageUrl: "",
      walkFrames: [],
      walkSheetUrl: "",
    });
  }

  const hasFrames = walkFrames.length === 4;
  const showSeed = !hasFrames;

  return (
    <main className="relative min-h-screen overflow-hidden px-6 py-10 text-ink">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-peach/24 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-sky-soft/24 to-transparent" />

      <ErrorBoundary>
        <WalkPreview onContinue={() => undefined} />
      </ErrorBoundary>

      {showSeed ? (
        <div className="pointer-events-auto absolute right-6 top-6 z-30 flex flex-col items-end gap-2 rounded-2xl border border-sage-deep/30 bg-white/85 p-3 backdrop-blur">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sage-deep">
            Test harness
          </p>
          <div className="flex gap-2">
            <button
              className="rounded-full border border-sage-deep/40 bg-cream px-3 py-1.5 text-xs font-bold transition hover:bg-mist disabled:opacity-50"
              disabled={isGenerating}
              onClick={loadDevCharacter}
            >
              1. Load dev character
            </button>
            <button
              className="rounded-full border border-peach-deep/50 bg-peach/40 px-3 py-1.5 text-xs font-bold transition hover:bg-peach/60 disabled:opacity-50"
              disabled={!characterImageUrl || isGenerating}
              onClick={generateWalk}
            >
              {isGenerating
                ? generatingMessage || "generating…"
                : "2. Generate walk sheet"}
            </button>
            <button
              className="rounded-full border border-stone-300 bg-white/80 px-3 py-1.5 text-xs font-bold transition hover:bg-white"
              onClick={reset}
            >
              Reset
            </button>
          </div>
          {!characterImageUrl ? (
            <p className="max-w-xs text-right text-[11px] leading-4 text-ink/55">
              Load the dev character first, then generate. Walk-gen needs a
              character to graft onto the base walk strip.
            </p>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
