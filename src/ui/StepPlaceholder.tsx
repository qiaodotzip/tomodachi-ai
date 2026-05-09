"use client";

import { ArrowLeft } from "lucide-react";
import { useStore, type Step } from "@/src/world/state";
import { Button } from "./Button";
import { Card } from "./Card";

const STEP_LABELS: Record<Step, string> = {
  welcome: "Welcome",
  name: "Name",
  photo: "Photo upload",
  walk_preview: "Walk preview",
  personality: "Personality",
  occupation: "Occupation",
  buildings: "Buildings",
  data: "Data",
  island_reveal: "Island reveal",
  solo_artifact: "Solo artifact",
  invite_specialist: "Invite specialist",
  collaboration: "Collaboration",
  final_artifact: "Final artifact",
};

export function StepPlaceholder({ step }: { step: Step }) {
  const setCurrentStep = useStore((state) => state.setCurrentStep);
  const userName = useStore((state) => state.userName);
  const islandName = useStore((state) => state.islandName);

  return (
    <section className="mx-auto w-full max-w-2xl">
      <Card className="p-10 text-center" tone="sky">
        <p className="mb-4 text-sm font-bold uppercase text-sage-deep">
          {STEP_LABELS[step]}
        </p>
        <h1 className="text-4xl font-bold leading-tight">
          {islandName || "The island"} is starting to take shape.
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-lg font-medium leading-8 text-ink/68">
          {userName ? `${userName}, ` : ""}this step is ready for the next
          frontend pass.
        </p>
        <div className="mt-8 flex justify-center">
          <Button
            icon={<ArrowLeft className="h-5 w-5" />}
            onClick={() => setCurrentStep("name")}
            variant="secondary"
          >
            Back to name
          </Button>
        </div>
      </Card>
    </section>
  );
}
