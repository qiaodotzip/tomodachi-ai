"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { cx } from "./cx";

const DEFAULT_LOADER_LINES = [
  "Bribing the pixels to stay still...",
  "Negotiating with the model about pose 3...",
  "Coaxing a shy character out of the magenta...",
  "Reminding the residents to be polite...",
  "Sweeping moss off the rooftops...",
  "Asking gpt-image-1 nicely (again)...",
  "Hand-painting one more tiny flower...",
  "Pretending we know what we're doing...",
] as const;

// Image gen typically lands in 20–30s. We ramp an estimated-progress bar to
// 90% over this window and hold there until the real work resolves — honest
// about not knowing exact progress while still showing the system is alive.
const DEFAULT_ESTIMATED_MS = 25_000;
const PROGRESS_CAP = 0.9;

interface LoaderProps {
  message?: string;
  lines?: readonly string[];
  fullScreen?: boolean;
  className?: string;
  /** Override the typical-duration hint used to drive the progress bar. */
  estimatedMs?: number;
}

export function Loader({
  className,
  estimatedMs = DEFAULT_ESTIMATED_MS,
  fullScreen = true,
  lines = DEFAULT_LOADER_LINES,
  message,
}: LoaderProps) {
  const copyLines = useMemo(() => {
    const normalized = [message, ...lines]
      .map((line) => line?.trim())
      .filter((line): line is string => Boolean(line));
    return Array.from(new Set(normalized));
  }, [lines, message]);

  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [mounted, setMounted] = useState(false);
  const startedAt = useRef(Date.now());

  // Portal mounts only after first client render. Avoids `document` access
  // during SSR.
  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset the timer + cycling index whenever the headline message changes —
  // each new generation operation gets its own fresh progress run.
  useEffect(() => {
    startedAt.current = Date.now();
    setElapsed(0);
    setIndex(0);
  }, [message]);

  useEffect(() => {
    if (copyLines.length < 2) return;
    const id = window.setInterval(() => {
      setIndex((current) => (current + 1) % copyLines.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [copyLines.length]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed(Date.now() - startedAt.current);
    }, 200);
    return () => window.clearInterval(id);
  }, []);

  const activeLine = copyLines[index] ?? DEFAULT_LOADER_LINES[0];
  const progress = Math.min(PROGRESS_CAP, elapsed / estimatedMs) * 100;
  const seconds = Math.floor(elapsed / 1000);
  const expected = Math.round(estimatedMs / 1000);

  const content = (
    <div
      aria-busy="true"
      aria-live="polite"
      className={cx(
        "flex items-center justify-center",
        fullScreen
          ? "fixed inset-0 z-[100] bg-ink/35 backdrop-blur-sm"
          : "min-h-32 rounded-[8px]",
        className
      )}
      role="status"
    >
      <div className="relative flex w-full max-w-sm flex-col items-center rounded-2xl border border-sage/45 bg-cream/95 px-8 py-7 text-center shadow-soft">
        <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-peach-deep/45 bg-mist">
          <div className="absolute h-12 w-12 rounded-full border border-sage/45 animate-soft-pulse" />
          <Sparkles className="h-7 w-7 text-sage-deep animate-loader-drift" />
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            animate={{ opacity: 1, y: 0 }}
            className="min-h-7 text-base font-bold leading-snug"
            exit={{ opacity: 0, y: -6 }}
            initial={{ opacity: 0, y: 6 }}
            key={activeLine}
            transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
          >
            {activeLine}
          </motion.p>
        </AnimatePresence>
        <div
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={Math.round(progress)}
          className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-sage/30"
          role="progressbar"
        >
          <motion.div
            animate={{ width: `${progress}%` }}
            className="h-full rounded-full bg-peach-deep"
            initial={{ width: "0%" }}
            transition={{ duration: 0.4, ease: "linear" }}
          />
        </div>
        <p className="mt-2 text-[11px] font-medium text-ink/55">
          {seconds}s elapsed · usually ~{expected}s
        </p>
      </div>
    </div>
  );

  // Inline rendering when caller wants the loader inside an element
  // (e.g. embedded within a card). Fullscreen mode portals to body so the
  // overlay can't be trapped by any ancestor's containing block (any
  // ancestor with `transform`, `filter`, `contain`, or `perspective` would
  // otherwise reframe `position: fixed` against itself).
  if (!fullScreen) return content;
  if (!mounted) return null;
  return createPortal(content, document.body);
}
