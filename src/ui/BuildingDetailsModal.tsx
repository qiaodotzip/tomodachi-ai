"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FileText, Hash, UserMinus, X } from "lucide-react";
import {
  useStore,
  type AgentId,
  type BuildingFile,
} from "@/src/world/state";

const slideTransition = {
  duration: 0.45,
  ease: [0.25, 0.1, 0.25, 1] as const,
};

const TEXT_PREVIEW_LIMIT = 1000;

interface BuildingDetailsModalProps {
  buildingName: string | null;
  onClose: () => void;
}

export function BuildingDetailsModal({
  buildingName,
  onClose,
}: BuildingDetailsModalProps) {
  const buildings = useStore((s) => s.buildings);
  const building = buildingName
    ? buildings.find((b) => b.name === buildingName) ?? null
    : null;

  return (
    <AnimatePresence>
      {building ? (
        <motion.aside
          animate={{ x: 0, opacity: 1 }}
          className="pointer-events-auto fixed left-6 top-6 z-30 flex max-h-[calc(100vh-3rem)] w-[clamp(320px,32vw,420px)] flex-col overflow-hidden rounded-[12px] border border-sage/55 bg-cream shadow-soft"
          exit={{ x: -96, opacity: 0 }}
          initial={{ x: -96, opacity: 0 }}
          key={building.name}
          transition={slideTransition}
        >
          <header className="flex items-start gap-3 border-b border-sage/35 bg-gradient-to-b from-sage/24 to-transparent px-6 pb-4 pt-5">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Hash className="h-3.5 w-3.5 text-sage-deep" />
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-sage-deep">
                  {building.type === "user" ? "Your building" : building.type}
                </span>
              </div>
              <h2 className="mt-1 text-2xl font-bold leading-tight text-ink">
                {building.name}
              </h2>
              <p className="mt-2 text-sm font-medium leading-6 text-ink/68">
                {building.summary}
              </p>
            </div>
            <button
              aria-label="Close"
              className="rounded-full border border-transparent p-1.5 text-ink/55 transition hover:border-sage/55 hover:bg-mist/82 hover:text-ink"
              onClick={onClose}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-6 pb-6 pt-4">
            {/* BACKEND TEMP (2026-05-09): Residents-at-this-building block.
                Reads state.placements + state.userName + state.specialist for
                labels. Each parked agent gets a "Free" button calling
                state.freeAgent(agentId). Codex: restyle / move into the
                planned left-emerging panel when ready. */}
            <ResidentsAtBuilding buildingName={building.name} />

            <p className="mb-3 mt-5 text-xs font-bold uppercase tracking-[0.14em] text-sage-deep">
              Files inside ({building.files?.length ?? 0})
            </p>
            {building.files && building.files.length > 0 ? (
              <ul className="space-y-2">
                {building.files.map((file, idx) => (
                  <FileRow file={file} key={`${file.name}-${idx}`} />
                ))}
              </ul>
            ) : (
              <EmptyState />
            )}
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}

function FileRow({ file }: { file: BuildingFile }) {
  const ext = file.name.toLowerCase().endsWith(".md") ? "md" : "pdf";
  return (
    <li className="rounded-[8px] border border-sage/45 bg-mist/82 px-3 py-2.5">
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 shrink-0 text-sage-deep" />
        <span className="flex-1 truncate text-sm font-bold text-ink">
          {file.name}
        </span>
        <span
          className={
            "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] " +
            (ext === "md"
              ? "border-sage-deep/35 bg-sage/24 text-sage-deep"
              : "border-peach-deep/45 bg-peach-deep/22 text-peach-deep")
          }
        >
          {ext}
        </span>
        <span className="shrink-0 text-xs font-medium text-ink/55">
          {(file.size / 1024).toFixed(1)} KB
        </span>
      </div>
      {file.text ? (
        <details className="mt-2 cursor-pointer text-xs">
          <summary className="font-bold text-ink/68 hover:text-ink">
            Open contents
          </summary>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-[6px] border border-sage/35 bg-cream/72 p-2 text-[11px] font-medium leading-5 text-ink/72">
            {file.text.slice(0, TEXT_PREVIEW_LIMIT)}
            {file.text.length > TEXT_PREVIEW_LIMIT
              ? `\n\n… (${file.text.length - TEXT_PREVIEW_LIMIT} more chars)`
              : ""}
          </pre>
        </details>
      ) : (
        <p className="mt-1 text-[11px] font-medium italic text-ink/45">
          PDF preview not available yet.
        </p>
      )}
    </li>
  );
}

function EmptyState() {
  return (
    <p className="rounded-[8px] border border-dashed border-sage/45 bg-mist/82 px-4 py-3 text-sm font-medium italic leading-6 text-ink/55">
      No files in this building.
    </p>
  );
}

/**
 * Lists agents currently parked at this building (per state.placements) and
 * exposes a "Free" button for each. Hidden when nobody is placed here.
 */
function ResidentsAtBuilding({ buildingName }: { buildingName: string }) {
  const placements = useStore((s) => s.placements);
  const userName = useStore((s) => s.userName);
  const specialist = useStore((s) => s.specialist);
  const freeAgent = useStore((s) => s.freeAgent);

  const here: AgentId[] = [];
  if (placements.main === buildingName) here.push("main");
  if (placements.specialist === buildingName) here.push("specialist");

  if (here.length === 0) return null;

  function labelFor(agentId: AgentId): string {
    if (agentId === "main") return userName || "You";
    return specialist?.occupationLabel ?? "Specialist";
  }

  return (
    <div className="mb-1 rounded-[8px] border border-peach-deep/35 bg-peach/16 px-4 py-3">
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-peach-deep">
        Residents here ({here.length})
      </p>
      <ul className="space-y-1.5">
        {here.map((agentId) => (
          <li
            className="flex items-center justify-between gap-3"
            key={agentId}
          >
            <span className="text-sm font-bold text-ink">
              {labelFor(agentId)}
            </span>
            <button
              className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-white/82 px-2.5 py-1 text-[11px] font-bold text-ink/72 transition hover:-translate-y-0.5 hover:bg-white"
              onClick={() => freeAgent(agentId)}
              type="button"
            >
              <UserMinus aria-hidden="true" className="h-3 w-3" />
              Free
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
