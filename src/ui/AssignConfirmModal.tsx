"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { useStore, type AgentId } from "@/src/world/state";

interface AssignConfirmModalProps {
  pending: { agentId: AgentId; buildingName: string } | null;
  onConfirm: () => void;
  onCancel: () => void;
}

const fadeTransition = {
  duration: 0.25,
  ease: [0.25, 0.1, 0.25, 1] as const,
};

export function AssignConfirmModal({
  pending,
  onConfirm,
  onCancel,
}: AssignConfirmModalProps) {
  const userName = useStore((s) => s.userName);
  const specialist = useStore((s) => s.specialist);

  function labelFor(agentId: AgentId): string {
    if (agentId === "main") return userName || "You";
    return specialist?.occupationLabel ?? "Specialist";
  }

  return (
    <AnimatePresence>
      {pending ? (
        <motion.div
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-ink/35 backdrop-blur-[2px]"
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
          onClick={onCancel}
          transition={fadeTransition}
        >
          <motion.div
            animate={{ y: 0, scale: 1, opacity: 1 }}
            className="pointer-events-auto w-[clamp(300px,28vw,420px)] rounded-[12px] border border-peach-deep/45 bg-cream p-6 shadow-soft"
            exit={{ y: 12, scale: 0.96, opacity: 0 }}
            initial={{ y: 12, scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            transition={fadeTransition}
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">
              Assign resident
            </p>
            <h2 className="mt-2 text-xl font-bold leading-snug text-ink">
              Move <span className="text-peach-deep">{labelFor(pending.agentId)}</span> to{" "}
              <span className="text-peach-deep">{pending.buildingName}</span>?
            </h2>
            <p className="mt-2 text-sm font-medium leading-6 text-ink/68">
              They&apos;ll park in front of the building. Drag another resident
              onto the same building to start a collab.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white px-4 py-2 text-sm font-bold text-ink/72 transition hover:-translate-y-0.5"
                onClick={onCancel}
                type="button"
              >
                <X aria-hidden="true" className="h-4 w-4" />
                Cancel
              </button>
              <button
                className="inline-flex items-center gap-1.5 rounded-full border border-peach-deep bg-peach px-4 py-2 text-sm font-bold text-ink shadow-button transition hover:-translate-y-0.5"
                onClick={onConfirm}
                type="button"
              >
                <Check aria-hidden="true" className="h-4 w-4" />
                Assign
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
