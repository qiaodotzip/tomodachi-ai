"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { MessageCircle, X } from "lucide-react";
import { useStore } from "@/src/world/state";

const slide = {
  duration: 0.4,
  ease: [0.25, 0.1, 0.25, 1] as const,
};

interface GameEventNotificationProps {
  /** Hide the notification while the full modal is open. */
  isModalOpen: boolean;
  onView: () => void;
}

export function GameEventNotification({
  isModalOpen,
  onView,
}: GameEventNotificationProps) {
  const event = useStore((s) => s.currentGameEvent);
  const dismiss = useStore((s) => s.dismissGameEvent);

  // Hide while the modal is open OR there's no event OR it's already resolved
  // (the modal is responsible for the resolved-state UI; this chip is just
  // the unread teaser).
  const visible =
    !!event && event.status !== "resolved" && !isModalOpen;

  // Portal to document.body so the chip escapes any ancestor with `transform`,
  // `filter`, or `will-change` (Framer Motion + the page transition wrap put
  // those on AppShell, which traps `position: fixed` to the ancestor's box —
  // why the chip was ending up "below the game" instead of overlaying it).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const content = (
    <AnimatePresence>
      {visible ? (
        <motion.div
          animate={{ y: 0, opacity: 1 }}
          // z-[200] sits ABOVE every modal/overlay (modals are z-50, loader z-[100]).
          // Top-center pin so it can't be hidden behind the AppShell controls or
          // any in-canvas speech-bubble text. The motion.button below pulses to
          // draw the eye.
          className="pointer-events-auto fixed left-1/2 top-4 z-[2147483647] flex -translate-x-1/2 items-center gap-3 rounded-[16px] border-2 border-peach-deep bg-cream px-5 py-3 shadow-[0_8px_28px_rgb(245_140_92_/_0.35)]"
          exit={{ y: -32, opacity: 0 }}
          initial={{ y: -32, opacity: 0 }}
          transition={slide}
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-peach-deep/45 bg-peach/35 text-peach-deep">
            <MessageCircle className="h-5 w-5" />
          </span>
          <div className="max-w-[260px]">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sage-deep">
              Overheard at {event!.buildingName}
            </p>
            <p className="mt-0.5 text-sm font-bold leading-snug text-ink">
              Two agents are chatting about you.
            </p>
          </div>
          <motion.button
            animate={{ scale: [1, 1.06, 1] }}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-peach-deep bg-peach-deep px-4 py-2 text-sm font-bold text-ink shadow-soft transition hover:-translate-y-px hover:bg-pink-soft"
            onClick={onView}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            type="button"
          >
            View conversation →
          </motion.button>
          <button
            aria-label="Dismiss"
            className="rounded-full border border-transparent p-1 text-ink/55 transition hover:border-sage/45 hover:bg-mist/82 hover:text-ink"
            onClick={dismiss}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  if (!mounted) return null;
  return createPortal(content, document.body);
}
