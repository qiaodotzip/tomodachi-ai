"use client";

import { ErrorBoundary } from "@/src/ui/ErrorBoundary";
import { Island } from "@/src/ui/Island";
import { useStore } from "@/src/world/state";

export default function IslandPage() {
  const buildingCount = useStore((s) => s.buildings.length);

  const loadDev = () => useStore.getState().loadDevIsland();
  const loadTemplate = () => {
    useStore.getState().setUserName("Maya");
    useStore.getState().applyTemplate("student");
  };
  const reset = () => useStore.getState().reset();

  return (
    <main className="relative min-h-screen overflow-hidden p-6 text-ink">
      <ErrorBoundary>
        <Island />
      </ErrorBoundary>
      <div className="pointer-events-auto absolute left-10 top-10 z-20 flex gap-2">
        {buildingCount === 0 ? (
          <>
            <button
              className="rounded-full border border-sage-deep/40 bg-cream/90 px-4 py-2 text-sm font-bold backdrop-blur transition hover:-translate-y-0.5"
              onClick={loadDev}
            >
              Load dev island
            </button>
            <button
              className="rounded-full border border-sage-deep/40 bg-cream/90 px-4 py-2 text-sm font-bold backdrop-blur transition hover:-translate-y-0.5"
              onClick={loadTemplate}
            >
              Load template (student)
            </button>
          </>
        ) : (
          <button
            className="rounded-full border border-stone-300 bg-white/80 px-3 py-1.5 text-xs font-bold backdrop-blur transition hover:bg-white"
            onClick={reset}
          >
            Reset
          </button>
        )}
      </div>
    </main>
  );
}
