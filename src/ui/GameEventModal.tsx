"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Hash, MessageCircle, Sparkles, X, Zap } from "lucide-react";
import { useStore, type AgentId, type GameEventLine } from "@/src/world/state";
import { Button } from "./Button";
import { cx } from "./cx";

const fade = {
  duration: 0.3,
  ease: [0.25, 0.1, 0.25, 1] as const,
};

interface GameEventModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GameEventModal({ isOpen, onClose }: GameEventModalProps) {
  const event = useStore((s) => s.currentGameEvent);
  const respond = useStore((s) => s.respondToGameEvent);
  const dismiss = useStore((s) => s.dismissGameEvent);
  const loadDialogue = useStore((s) => s.loadGameEventDialogue);

  const visible = isOpen && !!event;
  const isResolving = event?.status === "resolving";
  const isLoadingDialogue =
    event?.status === "teaser" || event?.status === "loading";
  // Buttons enabled only once the dialogue is fetched and not in flight.
  const choicesDisabled = isResolving || isLoadingDialogue;

  // Lazily fetch the dialogue the first time the modal opens against a teaser.
  // The store action no-ops if status is already past "teaser", so re-renders
  // are safe.
  useEffect(() => {
    if (!isOpen) return;
    if (!event) return;
    if (event.status !== "teaser") return;
    void loadDialogue();
  }, [isOpen, event, loadDialogue]);

  function handleChoice(choiceId: "make_artifact" | "scold") {
    if (!event || choicesDisabled) return;
    void respond(choiceId);
  }

  function handleClose() {
    if (event && event.status !== "resolving") {
      dismiss();
    }
    onClose();
  }

  return (
    <AnimatePresence>
      {visible && event ? (
        <motion.div
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 px-6 py-8 backdrop-blur-sm"
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
          transition={fade}
        >
          <motion.div
            animate={{ scale: 1, opacity: 1, y: 0 }}
            className="relative w-full max-w-2xl"
            exit={{ scale: 0.96, opacity: 0, y: 10 }}
            initial={{ scale: 0.96, opacity: 0, y: 10 }}
            transition={fade}
          >
            <div className="overflow-hidden rounded-[16px] border border-peach-deep/45 bg-cream/95 shadow-soft">
              <header className="flex items-start gap-3 border-b border-peach-deep/35 bg-gradient-to-b from-peach/24 to-transparent px-7 pb-4 pt-6">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="h-4 w-4 text-sage-deep" />
                    <span className="text-xs font-bold uppercase tracking-[0.18em] text-sage-deep">
                      Overheard at {event.buildingName}
                    </span>
                  </div>
                  <h2 className="mt-1 text-xl font-bold leading-tight text-ink">
                    {event.topic ||
                      (isLoadingDialogue ? "Listening in…" : "Overheard chat")}
                  </h2>
                </div>
                <button
                  aria-label="Close"
                  className="rounded-full border border-transparent p-1.5 text-ink/55 transition hover:border-peach-deep/45 hover:bg-mist/82 hover:text-ink"
                  disabled={isResolving}
                  onClick={handleClose}
                  type="button"
                >
                  <X className="h-4 w-4" />
                </button>
              </header>

              <div className="max-h-[55vh] overflow-y-auto px-7 py-5">
                {isLoadingDialogue && event.dialogue.length === 0 ? (
                  <DialogueLoadingState />
                ) : (
                  <ul className="space-y-3">
                    {event.dialogue.map((line, idx) => (
                      <DialogueRow key={idx} line={line} />
                    ))}
                  </ul>
                )}
                {isResolving ? (
                  <p className="mt-5 flex items-center gap-2 rounded-[8px] border border-sage/45 bg-mist/82 px-4 py-3 text-sm font-medium italic text-ink/68">
                    <Sparkles className="h-4 w-4 text-sage-deep animate-loader-drift" />
                    Working on it…
                  </p>
                ) : null}
              </div>

              <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-peach-deep/35 bg-white/55 px-7 py-4">
                <Button
                  disabled={choicesDisabled}
                  icon={<Zap className="h-4 w-4" />}
                  onClick={() => handleChoice("scold")}
                  size="sm"
                  variant="secondary"
                >
                  Scold them
                </Button>
                <Button
                  disabled={choicesDisabled}
                  icon={<Sparkles className="h-4 w-4" />}
                  isLoading={
                    isResolving && event.resolvedChoice !== "scold"
                  }
                  onClick={() => handleChoice("make_artifact")}
                  size="sm"
                >
                  Make it an artifact
                </Button>
              </footer>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function DialogueLoadingState() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col items-center justify-center gap-3 rounded-[10px] border border-sage/45 bg-mist/82 px-6 py-10 text-center"
    >
      <Sparkles className="h-6 w-6 text-sage-deep animate-loader-drift" />
      <p className="text-sm font-bold text-ink">Listening in…</p>
      <p className="text-xs font-medium leading-5 text-ink/55">
        Catching what the two of them are saying about your data.
      </p>
    </div>
  );
}

function DialogueRow({ line }: { line: GameEventLine }) {
  const isMain = line.speaker === ("main" as AgentId);
  const userName = useStore((s) => s.userName);
  const specialistLabel = useStore((s) => s.specialist?.occupationLabel);
  const speakerName = isMain
    ? userName || "You"
    : specialistLabel || "Specialist";
  return (
    <li
      className={cx(
        "flex gap-3",
        isMain ? "flex-row" : "flex-row-reverse"
      )}
    >
      <span
        className={cx(
          "mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold uppercase",
          isMain
            ? "border-peach-deep/45 bg-peach/35 text-peach-deep"
            : "border-sky-soft/65 bg-sky-soft/35 text-denim"
        )}
      >
        {isMain ? <Hash className="h-3.5 w-3.5" /> : <MessageCircle className="h-3.5 w-3.5" />}
      </span>
      <div
        className={cx(
          "max-w-[78%] rounded-[10px] border px-4 py-2.5",
          isMain
            ? "border-peach-deep/35 bg-peach/22"
            : "border-sky-soft/65 bg-sky-soft/30"
        )}
      >
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sage-deep">
          {speakerName}
        </p>
        <p className="mt-0.5 text-sm font-medium leading-6 text-ink/82">
          {line.text}
        </p>
      </div>
    </li>
  );
}
