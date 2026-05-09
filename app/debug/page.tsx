"use client";

// app/debug/page.tsx
//
// Backend's hard E2E checkpoint per CLAUDE.md task #10. Five buttons that
// drive every store action a real demo touches, plus three pragmatic extras
// (Library+study collab, Reset, Stop generating). State snapshot + feed +
// artifact views render live as actions fire.
//
// This page is intentionally minimal — no Codex-owned components, no
// react-markdown — so the debug surface stays decoupled from frontend work
// in flight. It exists to confirm: store wiring + agent loop + collaborate
// chain + synthesis all work end-to-end before frontend integrates.

import { useEffect, useRef, useState } from "react";
import {
  useStore,
  type FeedEntry,
  type GameEvent,
  type Specialist,
} from "@/src/world/state";

const PERSONAL_TRAINER_DRAFT: Specialist = {
  occupation: "personal_trainer",
  occupationLabel: "Personal Trainer",
  personality: { curiosity: 2, playfulness: 2, optimism: 2, conciseness: 2, warmth: 2 },
  characterImageUrl: "/assets/characters/personal-trainer.png",
};

function summarizeEntry(e: FeedEntry): string {
  switch (e.type) {
    case "agent_message":
      return `[${e.agent}] ${e.text.slice(0, 80)}${e.text.length > 80 ? "…" : ""}`;
    case "tool_use":
      return `→ ${e.tool}(${JSON.stringify(e.args).slice(0, 60)})`;
    case "tool_result":
      return `← ${e.tool} → ${e.result.slice(0, 60).replace(/\n/g, " ")}${e.result.length > 60 ? "…" : ""}`;
    case "agent_progress":
      return `… ${e.message}`;
    case "error":
      return `❗ ${e.message}`;
    case "artifact_created":
      return `+ artifact ${e.artifactId}`;
  }
}

function StatusPill({ step }: { step: string }) {
  return (
    <span className="inline-block rounded-full border border-sage-deep/40 bg-sage/30 px-3 py-1 text-sm">
      {step}
    </span>
  );
}

export default function DebugPage() {
  // Live selectors
  const currentStep = useStore((s) => s.currentStep);
  const userName = useStore((s) => s.userName);
  const islandName = useStore((s) => s.islandName);
  const occupation = useStore((s) => s.occupation);
  const isGenerating = useStore((s) => s.isGenerating);
  const generatingMessage = useStore((s) => s.generatingMessage);
  const buildings = useStore((s) => s.buildings);
  const specialist = useStore((s) => s.specialist);
  const feed = useStore((s) => s.feed);
  const artifacts = useStore((s) => s.artifacts);
  const currentGameEvent = useStore((s) => s.currentGameEvent);
  const gameEvents = useStore((s) => s.gameEvents);

  const [busy, setBusy] = useState<string | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [feed.length]);

  async function run(label: string, fn: () => Promise<void> | void) {
    if (busy) return;
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error(`[debug] ${label} failed:`, e);
      useStore.getState().addFeedEntry({ type: "error", message: `${label}: ${message}` });
    } finally {
      setBusy(null);
    }
  }

  const Btn = ({
    label,
    onClick,
    variant = "primary",
  }: {
    label: string;
    onClick: () => void;
    variant?: "primary" | "secondary" | "danger";
  }) => {
    const base =
      "rounded-full border px-4 py-2 text-sm font-bold transition disabled:opacity-50";
    const variants = {
      primary: "border-peach-deep bg-peach text-ink hover:-translate-y-0.5",
      secondary: "border-sage-deep/40 bg-cream text-ink hover:bg-white",
      danger: "border-red-300 bg-red-50 text-red-800 hover:bg-red-100",
    };
    return (
      <button
        className={`${base} ${variants[variant]}`}
        disabled={busy !== null}
        onClick={onClick}
      >
        {busy === label ? `${label}…` : label}
      </button>
    );
  };

  return (
    <main className="min-h-screen bg-cream p-6 text-ink">
      <header className="mb-6 flex items-center gap-3">
        <h1 className="text-2xl font-bold">Debug — backend E2E</h1>
        <StatusPill step={currentStep} />
        {isGenerating && (
          <span className="text-sm italic text-stone-600">
            … {generatingMessage || "working"}
          </span>
        )}
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-bold">Actions</h2>
          <div className="flex flex-wrap gap-2">
            <Btn
              label="Load template (student)"
              onClick={() =>
                run("Load template (student)", () => {
                  useStore.getState().setUserName("Maya");
                  useStore.getState().applyTemplate("student");
                })
              }
            />
            <Btn
              label="Load dev island"
              onClick={() => run("Load dev island", () => useStore.getState().loadDevIsland())}
            />
            <Btn
              label="Run solo artifact"
              onClick={() => run("Run solo artifact", () => useStore.getState().runSoloArtifact())}
              variant="secondary"
            />
            <Btn
              label="Invite Personal Trainer"
              onClick={() =>
                run("Invite Personal Trainer", () =>
                  useStore.getState().setSpecialistDraft(PERSONAL_TRAINER_DRAFT)
                )
              }
              variant="secondary"
            />
            <Btn
              label="Run collab (Obsidian + relaxing Sunday)"
              onClick={() =>
                run("Run collab (Obsidian + relaxing Sunday)", () =>
                  useStore
                    .getState()
                    .runCollaboration(
                      "Obsidian",
                      "relaxing-Sunday plan informed by recent wellness data"
                    )
                )
              }
            />
            <Btn
              label="Run collab (Library + study plan)"
              onClick={() =>
                run("Run collab (Library + study plan)", () =>
                  useStore
                    .getState()
                    .runCollaboration("Library", "study plan for the next 4 days")
                )
              }
            />
            <Btn
              label="Run discussion (Obsidian + relaxing Sunday)"
              onClick={() =>
                run("Run discussion (Obsidian + relaxing Sunday)", () =>
                  useStore
                    .getState()
                    .runDiscussion(
                      "Obsidian",
                      "relaxing-Sunday plan informed by recent wellness data"
                    )
                )
              }
            />
            <Btn
              label="Trigger game event"
              onClick={() =>
                run("Trigger game event", () =>
                  useStore.getState().triggerGameEvent()
                )
              }
            />
            <Btn
              label="Reset"
              onClick={() => run("Reset", () => useStore.getState().reset())}
              variant="danger"
            />
            <Btn
              label="Stop generating"
              onClick={() => run("Stop generating", () => useStore.getState().setGenerating(false))}
              variant="danger"
            />
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-bold">Snapshot</h2>
          <pre className="rounded-2xl border border-sage-deep/30 bg-white/70 p-4 text-xs leading-relaxed">
{JSON.stringify(
  {
    currentStep,
    userName,
    islandName,
    occupation,
    isGenerating,
    generatingMessage,
    buildings: buildings.map((b) => `${b.name} (${b.type})`),
    specialist: specialist ? specialist.occupationLabel : null,
    feedCount: feed.length,
    artifactCount: artifacts.length,
  },
  null,
  2
)}
          </pre>
        </section>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold">
          Game event (current){" "}
          <span className="ml-2 text-xs font-normal text-stone-500">
            backend verification — Codex builds the real notification + VN modal
            against `currentGameEvent` and `respondToGameEvent` / `dismissGameEvent`
          </span>
        </h2>
        <GameEventPanel
          event={currentGameEvent}
          history={gameEvents}
          run={run}
          busy={busy}
        />
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold">Feed (last 20)</h2>
        <ol className="h-64 overflow-y-auto rounded-2xl border border-sage-deep/30 bg-white/70 p-4 text-xs leading-relaxed">
          {feed.slice(-20).map((e) => (
            <li
              key={e.id}
              className={
                e.type === "error"
                  ? "py-0.5 text-red-700"
                  : e.type === "agent_message"
                    ? "py-0.5 font-medium"
                    : "py-0.5 text-stone-600"
              }
            >
              <span className="mr-2 inline-block w-32 text-right text-stone-400">
                {e.type}
              </span>
              {summarizeEntry(e)}
            </li>
          ))}
          <div ref={feedEndRef} />
        </ol>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold">Artifacts ({artifacts.length})</h2>
        {artifacts.length === 0 ? (
          <p className="text-sm text-stone-500">none yet</p>
        ) : (
          artifacts.map((a) => (
            <details
              key={a.id}
              className="mb-2 rounded-2xl border border-sage-deep/30 bg-white/70 p-4"
            >
              <summary className="cursor-pointer font-bold">
                {a.title}{" "}
                <span className="ml-2 text-xs font-normal text-stone-500">
                  ({a.source}, {a.markdown.length} chars)
                </span>
              </summary>
              <pre className="mt-2 whitespace-pre-wrap text-xs leading-relaxed">
                {a.markdown}
              </pre>
            </details>
          ))
        )}
      </section>
    </main>
  );
}

function GameEventPanel({
  event,
  history,
  run,
  busy,
}: {
  event: GameEvent | null;
  history: GameEvent[];
  run: (label: string, fn: () => Promise<void> | void) => Promise<void>;
  busy: string | null;
}) {
  const userName = useStore((s) => s.userName);
  const specialist = useStore((s) => s.specialist);
  const characterImageUrl = useStore((s) => s.characterImageUrl);

  const speakerSprite = (s: "main" | "specialist") =>
    s === "main"
      ? characterImageUrl || "/assets/characters/premade-1.png"
      : specialist?.characterImageUrl || "/assets/characters/personal-trainer.png";

  const speakerLabel = (s: "main" | "specialist") =>
    s === "main" ? userName || "You" : specialist?.occupationLabel || "Specialist";

  if (!event) {
    return (
      <div className="rounded-2xl border border-sage-deep/30 bg-white/70 p-4 text-sm text-stone-500">
        No active game event.
        {history.length > 0 && (
          <span className="ml-2 text-xs">
            ({history.length} in history; resolved: {history.filter((e) => e.status === "resolved").length})
          </span>
        )}
      </div>
    );
  }

  const isResolving = event.status === "resolving" || busy !== null;

  return (
    <div className="rounded-2xl border border-peach-deep/40 bg-cream/60 p-4 shadow-sm">
      <header className="mb-2 flex items-baseline gap-3 text-sm">
        <span className="font-bold">@ {event.buildingName}</span>
        <span className="text-xs italic text-stone-600">topic: {event.topic}</span>
        <span className="ml-auto text-xs uppercase tracking-wide text-stone-500">
          {event.status}
          {event.resolvedChoice ? ` (${event.resolvedChoice})` : ""}
        </span>
      </header>
      <ol className="mb-3 space-y-2">
        {event.dialogue.map((line, i) => {
          const isMain = line.speaker === "main";
          return (
            <li
              key={i}
              className={`flex items-start gap-3 ${isMain ? "" : "flex-row-reverse text-right"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={speakerSprite(line.speaker)}
                alt={speakerLabel(line.speaker)}
                className="h-12 w-12 shrink-0 rounded-full border border-sage-deep/30 bg-white object-cover"
              />
              <div
                className={`max-w-[80%] rounded-2xl border px-3 py-2 text-sm ${
                  isMain
                    ? "border-sky-soft/60 bg-sky-soft/20"
                    : "border-peach-deep/30 bg-peach/30"
                }`}
              >
                <div className="text-xs font-bold opacity-70">
                  {speakerLabel(line.speaker)}
                </div>
                <div>{line.text}</div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        {event.choices.map((c) => (
          <button
            key={c.id}
            disabled={isResolving || event.status === "resolved"}
            onClick={() =>
              run(`respond:${c.id}`, () =>
                useStore.getState().respondToGameEvent(c.id)
              )
            }
            className={`rounded-full border px-4 py-1.5 text-sm font-bold transition disabled:opacity-50 ${
              c.id === "make_artifact"
                ? "border-peach-deep bg-peach text-ink hover:-translate-y-0.5"
                : "border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
            }`}
          >
            {c.label}
          </button>
        ))}
        <button
          disabled={isResolving}
          onClick={() => useStore.getState().dismissGameEvent()}
          className="rounded-full border border-sage-deep/40 bg-white px-4 py-1.5 text-sm transition hover:bg-stone-50 disabled:opacity-50"
        >
          ✕ Dismiss
        </button>
      </div>
    </div>
  );
}
