"use client";

import { FormEvent, useId, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useStore } from "@/src/world/state";
import { Button } from "./Button";
import { Card } from "./Card";

export function NameScreen() {
  const inputId = useId();
  const setCurrentStep = useStore((state) => state.setCurrentStep);
  const setUserName = useStore((state) => state.setUserName);
  const existingName = useStore((state) => state.userName);
  const [name, setName] = useState(existingName);
  const trimmedName = useMemo(() => name.trim(), [name]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!trimmedName) {
      return;
    }

    setUserName(trimmedName);
    setCurrentStep("photo");
  }

  return (
    <section className="mx-auto w-full max-w-3xl">
      <Card className="p-10" tone="warm">
        <Button
          icon={<ArrowLeft className="h-5 w-5" />}
          onClick={() => setCurrentStep("welcome")}
          variant="ghost"
        >
          Back
        </Button>
        <div className="mt-10">
          <p className="mb-4 text-sm font-bold uppercase text-sage-deep">
            First resident
          </p>
          <h1 className="text-5xl font-bold leading-tight">
            What should the island call you?
          </h1>
          <form className="mt-8" onSubmit={handleSubmit}>
            <label className="text-sm font-bold text-ink/70" htmlFor={inputId}>
              Name
            </label>
            <input
              autoComplete="given-name"
              autoFocus
              className="mt-3 h-16 w-full rounded-[8px] border border-peach/70 bg-white/80 px-5 text-2xl font-bold text-ink shadow-inner transition focus:border-peach-deep focus:outline-none"
              id={inputId}
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
              placeholder="Alex"
              value={name}
            />
            <div className="mt-8 flex items-center justify-between gap-5">
              <p className="text-base font-medium text-ink/60">
                Your first resident is waiting.
              </p>
              <Button
                disabled={!trimmedName}
                icon={<ArrowRight className="h-5 w-5" />}
                iconPosition="right"
                size="lg"
                type="submit"
              >
                Continue
              </Button>
            </div>
          </form>
        </div>
      </Card>
    </section>
  );
}
