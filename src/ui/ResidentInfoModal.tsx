"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Move, UserMinus, X } from "lucide-react";
import {
  useStore,
  type AgentId,
  type PersonalitySliders,
} from "@/src/world/state";
import { personalityToProse } from "@/src/agents/prompts";

const slideTransition = {
  duration: 0.4,
  ease: [0.25, 0.1, 0.25, 1] as const,
};

interface ResidentInfoModalProps {
  agentId: AgentId | null;
  onClose: () => void;
  /** Called when the user clicks "Move NPC" — parent enters drag mode. */
  onMove: (agentId: AgentId) => void;
}

export function ResidentInfoModal({
  agentId,
  onClose,
  onMove,
}: ResidentInfoModalProps) {
  const userName = useStore((s) => s.userName);
  const islandName = useStore((s) => s.islandName);
  const occupation = useStore((s) => s.occupation);
  const personality = useStore((s) => s.personality);
  const selfNote = useStore((s) => s.selfNote);
  const characterImageUrl = useStore((s) => s.characterImageUrl);
  const specialist = useStore((s) => s.specialist);
  const placements = useStore((s) => s.placements);
  const freeAgent = useStore((s) => s.freeAgent);

  const info = agentId ? deriveInfo(agentId) : null;

  function deriveInfo(id: AgentId) {
    if (id === "main") {
      return {
        name: userName || "You",
        subtitle: occupation
          ? prettifyOccupation(occupation)
          : "Resident of " + (islandName || "this island"),
        description:
          (selfNote ? `"${selfNote}"\n\n` : "") + personalityToProse(personality),
        spriteUrl: characterImageUrl,
      };
    }
    if (!specialist) return null;
    return {
      name: specialist.occupationLabel,
      subtitle: "Visiting specialist",
      description: personalityToProse(specialist.personality),
      spriteUrl: specialist.characterImageUrl,
    };
  }

  const placedAt = agentId ? placements[agentId] : null;

  return (
    <AnimatePresence>
      {agentId && info ? (
        <motion.aside
          animate={{ x: 0, opacity: 1 }}
          className="pointer-events-auto fixed left-6 bottom-6 z-30 flex w-[clamp(320px,32vw,420px)] flex-col overflow-hidden rounded-[12px] border border-peach-deep/45 bg-cream shadow-soft"
          exit={{ x: -96, opacity: 0 }}
          initial={{ x: -96, opacity: 0 }}
          key={agentId}
          transition={slideTransition}
        >
          <header className="flex items-start gap-3 border-b border-peach-deep/35 bg-gradient-to-b from-peach/24 to-transparent px-6 pb-4 pt-5">
            <SpritePreview alt={info.name} url={info.spriteUrl} />
            <div className="flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">
                {info.subtitle}
              </p>
              <h2 className="mt-1 text-2xl font-bold leading-tight text-ink">
                {info.name}
              </h2>
            </div>
            <button
              aria-label="Close"
              className="rounded-full border border-transparent p-1.5 text-ink/55 transition hover:border-peach/55 hover:bg-white/60 hover:text-ink"
              onClick={onClose}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="px-6 pb-5 pt-4">
            <p className="whitespace-pre-line text-sm font-medium leading-6 text-ink/72">
              {info.description}
            </p>
            {placedAt ? (
              <p className="mt-4 rounded-[8px] border border-sage-deep/35 bg-sage/22 px-3 py-2 text-xs font-bold text-sage-deep">
                Currently parked at <strong>{placedAt}</strong>.
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-peach-deep/35 bg-white/55 px-5 py-4">
            {placedAt ? (
              <button
                className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white/82 px-3 py-1.5 text-sm font-bold text-ink/72 transition hover:-translate-y-0.5 hover:bg-white"
                onClick={() => {
                  if (agentId) freeAgent(agentId);
                }}
                type="button"
              >
                <UserMinus aria-hidden="true" className="h-4 w-4" />
                Free
              </button>
            ) : null}
            <button
              className="inline-flex items-center gap-1.5 rounded-full border border-peach-deep bg-peach px-4 py-2 text-sm font-bold text-ink shadow-button transition hover:-translate-y-0.5"
              onClick={() => {
                if (agentId) onMove(agentId);
              }}
              type="button"
            >
              <Move aria-hidden="true" className="h-4 w-4" />
              Move NPC
            </button>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}

function SpritePreview({ url, alt }: { url: string; alt: string }) {
  if (!url) {
    return (
      <div className="h-12 w-12 rounded-[8px] border border-peach-deep/35 bg-peach/18" />
    );
  }
  return (
    <img
      alt={alt}
      className="h-12 w-12 rounded-[8px] border border-peach-deep/35 bg-cream object-contain"
      onError={(e) => {
        // Hide broken sprite so the avatar slot isn't a 404 icon.
        (e.target as HTMLImageElement).style.visibility = "hidden";
      }}
      src={url}
    />
  );
}

function prettifyOccupation(slug: string): string {
  return slug
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Re-export type so consumers don't need to import from state for trivial uses.
export type { PersonalitySliders };
