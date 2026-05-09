"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, User } from "lucide-react";
import { useStore, type Step } from "@/src/world/state";
import { ArtifactCard } from "./ArtifactCard";
import { GameEventModal } from "./GameEventModal";
import { GameEventNotification } from "./GameEventNotification";
import { Island } from "./Island";
import { Loader } from "./Loader";
import { NameScreen } from "./NameScreen";
import { PhotoUpload } from "./PhotoUpload";
import {
  BuildingsScreen,
  DataScreen,
  OccupationScreen,
  PersonalityScreen,
} from "./Questionnaire";
import { StepPlaceholder } from "./StepPlaceholder";
import { WalkPreview } from "./WalkPreview";
import { WelcomeScreen } from "./WelcomeScreen";

const shellTransition = {
  duration: 0.45,
  ease: [0.25, 0.1, 0.25, 1],
} as const;

const ISLAND_STEPS: ReadonlyArray<Step> = [
  "island_reveal",
  "solo_artifact",
  "invite_specialist",
  "collaboration",
  "final_artifact",
];

function isIslandStep(step: Step): boolean {
  return ISLAND_STEPS.includes(step);
}

export function AppShell() {
  const currentStep = useStore((state) => state.currentStep);
  const isGenerating = useStore((state) => state.isGenerating);
  const generatingMessage = useStore((state) => state.generatingMessage);
  const residents = useStore((state) => state.residents);
  const mode = useStore((state) => state.mode);
  const specialist = useStore((state) => state.specialist);
  const buildings = useStore((state) => state.buildings);
  const currentGameEvent = useStore((state) => state.currentGameEvent);
  const triggerGameEvent = useStore((state) => state.triggerGameEvent);

  // Modal state: true once user clicks "View conversation" on the chip.
  const [isGameEventModalOpen, setIsGameEventModalOpen] = useState(false);
  // Track whether the auto-trigger has fired this session — only the FIRST
  // event auto-fires; subsequent ones come from user/manual triggers.
  const hasAutoFiredRef = useRef(false);

  // Stable key for the five island steps so the R3F Canvas + spring
  // positions don't unmount/reset between currentStep transitions.
  const motionKey = isIslandStep(currentStep) ? "island-stage" : currentStep;

  // Auto-trigger: 10s after the second agent shows up (first ResidentAgent
  // added in tutorial mode) OR 10s after user toggles to demo mode. Fires
  // exactly once per session. Requires a specialist + at least one active
  // building, both of which are populated by the time these triggers fire.
  useEffect(() => {
    if (hasAutoFiredRef.current) return;
    if (currentGameEvent && currentGameEvent.status !== "resolved") return;
    if (!specialist) return;
    const hasActiveBuilding = buildings.some((b) => b.active !== false);
    if (!hasActiveBuilding) return;
    const eligibleByTutorial = mode === "tutorial" && residents.length >= 1;
    const eligibleByDemo = mode === "demo";
    if (!eligibleByTutorial && !eligibleByDemo) return;

    const id = window.setTimeout(() => {
      hasAutoFiredRef.current = true;
      void triggerGameEvent();
    }, 10_000);
    return () => window.clearTimeout(id);
  }, [
    mode,
    residents.length,
    specialist,
    buildings,
    currentGameEvent,
    triggerGameEvent,
  ]);

  // Reset the auto-fired flag if the user resets back to the welcome screen.
  useEffect(() => {
    if (currentStep === "welcome") {
      hasAutoFiredRef.current = false;
    }
  }, [currentStep]);

  // Auto-close the modal when the event resolves (e.g., user picks an option
  // and the resolution clears currentGameEvent).
  useEffect(() => {
    if (!currentGameEvent && isGameEventModalOpen) {
      setIsGameEventModalOpen(false);
    }
  }, [currentGameEvent, isGameEventModalOpen]);

  // The fullscreen loader covers the canvas, which would hide speech bubbles
  // and walking during collaboration. Suppress it for that step — the
  // CollabPanel + Feed already show contextual progress copy.
  const showFullscreenLoader = isGenerating && currentStep !== "collaboration";

  // Island steps want to fill the screen; onboarding steps stay narrow + centered.
  const islandActive = isIslandStep(currentStep);

  return (
    <main
      className={
        "relative min-h-screen overflow-hidden text-ink " +
        (islandActive ? "px-4 py-4" : "px-12 py-10")
      }
      data-app-shell
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-peach/24 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-sky-soft/24 to-transparent" />
      {/*
        BACKEND TEMP (2026-05-09): Mode switcher chip — lets a stranger on the
        deployed site flip between the tutorial flow ("Try yourself") and the
        preset demo island ("See the demo"). Codex, feel free to redesign /
        reposition. The state.mode field is the source of truth.
      */}
      <ModeSwitcher />
      <div
        className={
          "relative mx-auto flex min-h-[calc(100vh-2rem)] w-full items-center justify-center " +
          (islandActive ? "max-w-none" : "max-w-6xl min-h-[calc(100vh-5rem)]")
        }
      >
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="w-full"
            exit={{ opacity: 0, y: -18 }}
            initial={false}
            key={motionKey}
            transition={shellTransition}
          >
            <StepView step={currentStep} />
          </motion.div>
        </AnimatePresence>
      </div>
      {showFullscreenLoader ? <Loader message={generatingMessage} /> : null}
      <ArtifactCard />
      <GameEventNotification
        isModalOpen={isGameEventModalOpen}
        onView={() => setIsGameEventModalOpen(true)}
      />
      <GameEventModal
        isOpen={isGameEventModalOpen}
        onClose={() => setIsGameEventModalOpen(false)}
      />
    </main>
  );
}

function StepView({ step }: { step: Step }) {
  if (step === "welcome") {
    return <WelcomeScreen />;
  }

  if (step === "name") {
    return <NameScreen />;
  }

  if (step === "photo") {
    return <PhotoUpload />;
  }

  if (step === "walk_preview") {
    return <WalkPreview />;
  }

  if (step === "personality") {
    return <PersonalityScreen />;
  }

  if (step === "occupation") {
    return <OccupationScreen />;
  }

  if (step === "buildings") {
    return <BuildingsScreen />;
  }

  if (step === "data") {
    return <DataScreen />;
  }

  if (isIslandStep(step)) {
    return <Island />;
  }

  return <StepPlaceholder step={step} />;
}

// ---------------------------------------------------------------------------
// BACKEND TEMP: Mode switcher chip. Lives in the top-right corner across all
// steps. Reads state.mode and offers the opposite path:
//   - tutorial mode → "See the demo island" (calls loadDevIsland)
//   - demo mode     → "Try yourself" (resets + returns to welcome)
// Codex: rename / restyle / move to a settings menu when you have time.
// ---------------------------------------------------------------------------
function ModeSwitcher() {
  const mode = useStore((s) => s.mode);
  const loadDevIsland = useStore((s) => s.loadDevIsland);
  const reset = useStore((s) => s.reset);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSwitch() {
    if (isLoading) return;
    setIsLoading(true);
    try {
      if (mode === "tutorial") {
        await loadDevIsland();
      } else {
        reset();
      }
    } finally {
      setIsLoading(false);
    }
  }

  const isDemo = mode === "demo";
  const label = isDemo ? "Try yourself" : "See the demo";
  const Icon = isDemo ? User : Sparkles;
  const chipBadge = isDemo ? "Demo" : "Tutorial";

  return (
    <div className="pointer-events-auto absolute right-6 top-6 z-40 flex items-center gap-3">
      <span
        className={
          "rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] " +
          (isDemo
            ? "border-sage-deep/45 bg-sage/35 text-sage-deep"
            : "border-peach-deep/45 bg-peach/35 text-peach-deep")
        }
      >
        {chipBadge}
      </span>
      <button
        className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white/80 px-3 py-1.5 text-xs font-bold text-ink/80 shadow-[0_4px_12px_rgb(97_75_45_/_0.08)] transition hover:-translate-y-0.5 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        disabled={isLoading}
        onClick={handleSwitch}
        type="button"
      >
        <Icon aria-hidden="true" className="h-3.5 w-3.5" />
        {isLoading ? "…" : label}
      </button>
    </div>
  );
}
