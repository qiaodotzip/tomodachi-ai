"use client";

import { ArrowRight } from "lucide-react";
import { useStore } from "@/src/world/state";
import { Button } from "./Button";

export function WelcomeScreen() {
  const setCurrentStep = useStore((state) => state.setCurrentStep);

  return (
    <section
      className="mx-auto grid w-full max-w-7xl grid-cols-[1fr_720px] items-center gap-16"
      data-welcome-screen
    >
      <div>
        <p className="mb-4 text-sm font-bold uppercase text-sage-deep">
          Tomodachi AI
        </p>
        <h1 className="max-w-3xl text-7xl font-bold leading-[0.95]">
          Your digital life, as a cozy island.
        </h1>
        <p className="mt-6 max-w-2xl text-xl font-medium leading-8 text-ink/72">
          Set up your resident, fill a few buildings, and watch the island turn
          your context into something useful.
        </p>
        <div className="mt-10 flex items-center gap-4" data-welcome-actions>
          <Button
            icon={<ArrowRight className="h-5 w-5" />}
            iconPosition="right"
            onClick={() => setCurrentStep("name")}
            size="lg"
          >
            Begin
          </Button>
        </div>
      </div>

      <div className="aspect-square overflow-hidden" data-welcome-preview>
        <img
          alt="A cozy hand-illustrated island"
          className="h-full w-full object-cover"
          src="/assets/island.png"
        />
      </div>
    </section>
  );
}
