"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  RotateCcw,
  Sparkles,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";
import {
  useStore,
  type Building,
  type Specialist,
} from "@/src/world/state";
import { getTemplate } from "@/src/data/templates";
import {
  DEFAULT_SPECIALIST_KEYS,
  getSpecialist,
  type SpecialistEntry,
} from "./specialists";
import { Button } from "./Button";
import { Card } from "./Card";
import { cx } from "./cx";

export interface CollabTarget {
  buildingName: string;
  goal: string;
}

interface CollabPanelProps {
  activeBuildings: Building[];
  collabTarget: CollabTarget | null;
  onCollabSubmit: (buildingName: string, goal: string) => void;
  onClearCollabTarget: () => void;
}

export function CollabPanel({
  activeBuildings,
  collabTarget,
  onCollabSubmit,
  onClearCollabTarget,
}: CollabPanelProps) {
  const currentStep = useStore((s) => s.currentStep);
  const userName = useStore((s) => s.userName);
  const islandName = useStore((s) => s.islandName);
  const occupation = useStore((s) => s.occupation);
  const specialist = useStore((s) => s.specialist);
  const isGenerating = useStore((s) => s.isGenerating);
  const generatingMessage = useStore((s) => s.generatingMessage);
  const setCurrentStep = useStore((s) => s.setCurrentStep);
  const setSpecialistDraft = useStore((s) => s.setSpecialistDraft);
  const clearSpecialist = useStore((s) => s.clearSpecialist);
  const runSoloArtifact = useStore((s) => s.runSoloArtifact);

  if (currentStep === "island_reveal") {
    return (
      <RevealCard
        disabled={isGenerating}
        islandName={islandName}
        onContinue={() => void runSoloArtifact()}
        userName={userName}
      />
    );
  }

  if (currentStep === "solo_artifact") {
    return (
      <SoloDoneCard
        disabled={isGenerating}
        onInvite={() => setCurrentStep("invite_specialist")}
      />
    );
  }

  if (currentStep === "invite_specialist") {
    if (!specialist) {
      return (
        <SpecialistPicker
          occupation={occupation}
          onSelect={(entry) =>
            setSpecialistDraft({
              occupation: entry.occupation,
              occupationLabel: entry.occupationLabel,
              personality: entry.personality,
              characterImageUrl: entry.characterImageUrl,
            })
          }
        />
      );
    }
    return (
      <BuildingGoalForm
        activeBuildings={activeBuildings}
        disabled={isGenerating}
        onSubmit={onCollabSubmit}
        onSwitchSpecialist={() => clearSpecialist()}
        specialist={specialist}
      />
    );
  }

  if (currentStep === "collaboration") {
    return (
      <CollabProgressCard
        buildingName={collabTarget?.buildingName ?? null}
        goal={collabTarget?.goal ?? null}
        progressMessage={generatingMessage}
        specialist={specialist}
      />
    );
  }

  if (currentStep === "final_artifact") {
    return (
      <FinalArtifactCard
        onRunAnother={() => {
          onClearCollabTarget();
          setCurrentStep("invite_specialist");
        }}
        onSwitchSpecialist={() => {
          onClearCollabTarget();
          clearSpecialist();
          setCurrentStep("invite_specialist");
        }}
        specialist={specialist}
      />
    );
  }

  return null;
}

// ----- island_reveal -------------------------------------------------------

function RevealCard({
  disabled,
  islandName,
  onContinue,
  userName,
}: {
  disabled: boolean;
  islandName: string;
  onContinue: () => void;
  userName: string;
}) {
  return (
    <Card className="p-7" tone="warm">
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-peach/70 bg-peach/30">
        <Sparkles className="h-6 w-6 text-ink" />
      </div>
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-sage-deep">
        Island reveal
      </p>
      <h1 className="mt-2 text-3xl font-bold leading-tight">
        {islandName || `${userName || "Your"} Island`}
      </h1>
      <p className="mt-4 text-base font-medium leading-7 text-ink/68">
        Your world is here. Take a breath, then let your main agent welcome
        you.
      </p>
      <Button
        className="mt-7 w-full"
        disabled={disabled}
        icon={<ArrowRight className="h-5 w-5" />}
        iconPosition="right"
        onClick={onContinue}
      >
        Get my welcome
      </Button>
    </Card>
  );
}

// ----- solo_artifact -------------------------------------------------------

function SoloDoneCard({
  disabled,
  onInvite,
}: {
  disabled: boolean;
  onInvite: () => void;
}) {
  return (
    <Card className="p-7" tone="warm">
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-peach/70 bg-peach/30">
        <Sparkles className="h-6 w-6 text-ink" />
      </div>
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-sage-deep">
        Welcome's ready ↗
      </p>
      <h2 className="mt-2 text-2xl font-bold leading-tight">
        Open the card on the right.
      </h2>
      <p className="mt-4 text-base font-medium leading-7 text-ink/68">
        When you want something more pointed, invite a specialist who'll
        actually read your buildings.
      </p>
      <Button
        className="mt-7 w-full"
        disabled={disabled}
        icon={<UserPlus className="h-5 w-5" />}
        onClick={onInvite}
      >
        Invite a specialist
      </Button>
    </Card>
  );
}

// ----- invite_specialist : picker ------------------------------------------

function SpecialistPicker({
  occupation,
  onSelect,
}: {
  occupation: string;
  onSelect: (entry: SpecialistEntry) => void;
}) {
  const template = getTemplate(occupation);
  const suggestions = template?.suggestedSpecialists ?? [];
  const keys =
    suggestions.length > 0
      ? suggestions.map((s) => s.occupation)
      : DEFAULT_SPECIALIST_KEYS;

  return (
    <Card className="p-6" tone="sky">
      <div className="mb-1 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-sage-deep">
        <UsersRound className="h-4 w-4" />
        Pick a specialist
      </div>
      <p className="mb-5 text-sm font-medium leading-6 text-ink/64">
        Each one walks onto your island when invited.
      </p>
      <div className="space-y-2.5">
        {keys.map((key) => {
          const entry = getSpecialist(key);
          if (!entry) return null;
          const reason = suggestions.find((s) => s.occupation === key)?.reason;
          return (
            <button
              className="group w-full rounded-[8px] border border-sky-soft/65 bg-white/72 px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-peach/70 hover:bg-cream"
              key={key}
              onClick={() => onSelect(entry)}
              type="button"
            >
              <p className="font-bold text-ink">{entry.occupationLabel}</p>
              <p className="mt-0.5 text-xs font-medium leading-5 text-ink/68">
                {entry.tagline}
              </p>
              {reason ? (
                <p className="mt-1 text-xs font-medium italic leading-5 text-sage-deep/85">
                  {reason}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

// ----- invite_specialist : building + goal form ----------------------------

function BuildingGoalForm({
  activeBuildings,
  disabled,
  onSubmit,
  onSwitchSpecialist,
  specialist,
}: {
  activeBuildings: Building[];
  disabled: boolean;
  onSubmit: (buildingName: string, goal: string) => void;
  onSwitchSpecialist: () => void;
  specialist: Specialist;
}) {
  const [selectedBuilding, setSelectedBuilding] = useState<string | null>(
    activeBuildings[0]?.name ?? null
  );
  const [goal, setGoal] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedBuilding || !goal.trim()) return;
    onSubmit(selectedBuilding, goal.trim());
  }

  const canSubmit =
    selectedBuilding !== null && goal.trim().length > 0 && !disabled;

  return (
    <Card className="p-6" tone="sky">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-sage-deep">
            With {specialist.occupationLabel}
          </p>
          <h2 className="mt-1 text-xl font-bold leading-tight">
            Where should you work?
          </h2>
        </div>
        <button
          aria-label="Switch specialist"
          className="rounded-full border border-transparent p-1.5 text-ink/55 transition hover:border-peach/55 hover:bg-white/60 hover:text-ink"
          onClick={onSwitchSpecialist}
          type="button"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="space-y-2">
          {activeBuildings.map((b) => (
            <label
              className={cx(
                "flex cursor-pointer items-start gap-3 rounded-[8px] border px-3 py-2.5 transition",
                selectedBuilding === b.name
                  ? "border-peach-deep/65 bg-peach/22"
                  : "border-sky-soft/55 bg-white/65 hover:border-peach/55"
              )}
              key={b.name}
            >
              <input
                checked={selectedBuilding === b.name}
                className="mt-1 h-4 w-4 accent-peach-deep"
                name="building"
                onChange={() => setSelectedBuilding(b.name)}
                type="radio"
                value={b.name}
              />
              <div>
                <p className="font-bold text-ink">{b.name}</p>
                <p className="mt-0.5 line-clamp-2 text-xs font-medium leading-5 text-ink/62">
                  {b.summary}
                </p>
              </div>
            </label>
          ))}
        </div>
        <textarea
          className="mt-4 w-full resize-none rounded-[8px] border border-sky-soft/65 bg-white/72 px-3 py-2.5 text-sm font-medium leading-6 text-ink placeholder:text-ink/45 focus:border-peach focus:outline-none"
          onChange={(e) => setGoal(e.target.value)}
          placeholder="What are you trying to figure out?"
          rows={3}
          value={goal}
        />
        <Button
          className="mt-4 w-full"
          disabled={!canSubmit}
          icon={<Sparkles className="h-5 w-5" />}
          type="submit"
        >
          Begin collaboration
        </Button>
      </form>
    </Card>
  );
}

// ----- collaboration -------------------------------------------------------

function CollabProgressCard({
  buildingName,
  goal,
  progressMessage,
  specialist,
}: {
  buildingName: string | null;
  goal: string | null;
  progressMessage: string;
  specialist: Specialist | null;
}) {
  return (
    <Card className="p-6" tone="warm">
      <div className="mb-1 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-sage-deep">
        <Sparkles className="h-4 w-4 motion-safe:animate-pulse" />
        Collaborating
      </div>
      <h2 className="mt-2 text-xl font-bold leading-tight">
        {specialist?.occupationLabel ?? "Specialist"} at{" "}
        {buildingName ?? "the building"}
      </h2>
      {goal ? (
        <p className="mt-3 rounded-[8px] border border-peach/50 bg-cream/85 px-3 py-2 text-sm font-medium italic leading-6 text-ink/72">
          “{goal}”
        </p>
      ) : null}
      <p className="mt-4 text-sm font-medium leading-6 text-ink/64">
        {progressMessage ||
          "Watch the speech bubbles and the feed below — they're working it out."}
      </p>
    </Card>
  );
}

// ----- final_artifact ------------------------------------------------------

function FinalArtifactCard({
  onRunAnother,
  onSwitchSpecialist,
  specialist,
}: {
  onRunAnother: () => void;
  onSwitchSpecialist: () => void;
  specialist: Specialist | null;
}) {
  return (
    <Card className="p-7" tone="warm">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-peach/70 bg-peach/30">
        <Sparkles className="h-6 w-6 text-ink" />
      </div>
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-sage-deep">
        Looks great ↗
      </p>
      <h2 className="mt-1 text-2xl font-bold leading-tight">
        Open the card on the right.
      </h2>
      <p className="mt-4 text-base font-medium leading-7 text-ink/68">
        Tick the items as you go. Save or copy the markdown when you're done.
      </p>
      <div className="mt-7 grid gap-3">
        <Button icon={<RotateCcw className="h-5 w-5" />} onClick={onRunAnother}>
          Run another with {specialist?.occupationLabel ?? "this specialist"}
        </Button>
        <Button
          icon={<UsersRound className="h-5 w-5" />}
          onClick={onSwitchSpecialist}
          variant="secondary"
        >
          Switch specialist
        </Button>
      </div>
    </Card>
  );
}
