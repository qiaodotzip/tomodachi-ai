"use client";

// NOTE (backend, rollback of Step 10b — 2026-05-09):
// Step 10b changed Artifact to a discriminated union (checklist | schedule |
// notes); this component was rewritten to render those interactively. After
// re-reading the canonical PROJECT.md (line 50: "Markdown, sectioned"), the
// user asked to roll back to the previous shape. This file is restored to
// the pre-Step-10b version (markdown rendering via react-markdown).
//
// Codex — feel free to evolve from here. Source of truth on artifact shape
// is now PROJECT.md again, not the temporarily-shipped union.

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Download, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useStore, type Artifact } from "@/src/world/state";
import { Button } from "./Button";

const slideTransition = {
  duration: 0.55,
  ease: [0.25, 0.1, 0.25, 1] as const,
};

export function ArtifactCard() {
  const artifacts = useStore((s) => s.artifacts);
  const latest: Artifact | undefined = artifacts[artifacts.length - 1];
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  const visible = latest != null && latest.id !== dismissedId;

  return (
    <AnimatePresence>
      {visible ? (
        <motion.aside
          animate={{ x: 0, opacity: 1 }}
          className="pointer-events-auto fixed right-6 top-6 z-30 flex max-h-[calc(100vh-3rem)] w-[clamp(320px,36vw,460px)] flex-col overflow-hidden rounded-[12px] border border-peach-deep/45 bg-cream shadow-soft"
          exit={{ x: 96, opacity: 0 }}
          initial={{ x: 96, opacity: 0 }}
          key={latest.id}
          transition={slideTransition}
        >
          <Header
            artifact={latest}
            onDismiss={() => setDismissedId(latest.id)}
          />
          <div className="flex-1 overflow-y-auto px-7 pb-6 pt-1">
            <Markdown markdown={latest.markdown} />
          </div>
          <Footer artifact={latest} />
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}

function Header({
  artifact,
  onDismiss,
}: {
  artifact: Artifact;
  onDismiss: () => void;
}) {
  const eyebrow =
    artifact.source === "collaboration"
      ? `Made with ${artifact.collaborationContext?.specialistOccupation?.replace(/_/g, " ") ?? "your specialist"}`
      : "From your island";

  return (
    <div className="flex items-start gap-3 border-b border-peach/35 bg-gradient-to-b from-peach/24 to-transparent px-7 pb-4 pt-6">
      <div className="flex-1">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-sage-deep">
          {eyebrow}
        </p>
        <h2 className="mt-1 text-2xl font-bold leading-tight text-ink">
          {artifact.title}
        </h2>
      </div>
      <button
        aria-label="Dismiss artifact"
        className="rounded-full border border-transparent p-1.5 text-ink/55 transition hover:border-peach/55 hover:bg-white/60 hover:text-ink"
        onClick={onDismiss}
        type="button"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function Markdown({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-4 text-sm font-medium leading-7 text-ink/82">
      <ReactMarkdown
        components={{
          h1: ({ children }) => (
            <h2 className="mt-2 text-xl font-bold leading-tight text-ink">
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h3 className="mt-1 text-lg font-bold leading-snug text-ink">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="text-base font-bold leading-snug text-ink">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="leading-7 text-ink/80">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="ml-5 list-disc space-y-1">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="ml-5 list-decimal space-y-1">{children}</ol>
          ),
          li: ({ children }) => (
            <li className="leading-7 text-ink/80">{children}</li>
          ),
          code: ({ children }) => (
            <code className="rounded-[6px] bg-sage/24 px-1.5 py-0.5 text-[0.86em] font-semibold text-sage-deep">
              {children}
            </code>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-peach/65 pl-4 italic text-ink/68">
              {children}
            </blockquote>
          ),
          a: ({ children, href }) => (
            <a
              className="underline decoration-peach decoration-2 underline-offset-2 hover:text-ink"
              href={href}
              rel="noopener noreferrer"
              target="_blank"
            >
              {children}
            </a>
          ),
          hr: () => <hr className="my-3 border-peach/40" />,
        }}
        remarkPlugins={[remarkGfm]}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}

function Footer({ artifact }: { artifact: Artifact }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  function handleCopy() {
    void navigator.clipboard
      .writeText(artifact.markdown)
      .then(() => setCopied(true))
      .catch(() => undefined);
  }

  function handleSave() {
    const safeTitle =
      artifact.title.replace(/[^a-z0-9-_ ]/gi, "").trim() || "artifact";
    const blob = new Blob([artifact.markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeTitle}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex items-center justify-end gap-2 border-t border-peach/35 bg-white/55 px-5 py-4">
      <Button
        icon={
          copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )
        }
        onClick={handleCopy}
        size="sm"
        variant="secondary"
      >
        {copied ? "Copied!" : "Copy"}
      </Button>
      <Button
        icon={<Download className="h-4 w-4" />}
        onClick={handleSave}
        size="sm"
      >
        Save
      </Button>
    </div>
  );
}
