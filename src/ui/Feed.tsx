"use client";

import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";
import { useStore, type AgentId, type FeedEntry } from "@/src/world/state";
import { Card } from "./Card";
import { cx } from "./cx";

export function Feed() {
  const feed = useStore((s) => s.feed);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [feed.length]);

  return (
    <Card className="p-6" tone="warm">
      <div className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-sage-deep">
        <Sparkles className="h-4 w-4" />
        Conversation
      </div>
      {feed.length === 0 ? (
        <p className="text-sm font-medium leading-6 text-ink/62">
          No activity yet — invite a specialist to see them collaborate.
        </p>
      ) : (
        <ol className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
          {feed.map((entry) => (
            <li key={entry.id}>
              <FeedRow entry={entry} />
            </li>
          ))}
          <div ref={endRef} />
        </ol>
      )}
    </Card>
  );
}

function FeedRow({ entry }: { entry: FeedEntry }) {
  switch (entry.type) {
    case "agent_message":
      return <AgentMessage agent={entry.agent} text={entry.text} />;
    case "tool_use":
      return <ToolUseRow args={entry.args} tool={entry.tool} />;
    case "tool_result":
      return <ToolResultRow result={entry.result} tool={entry.tool} />;
    case "agent_progress":
      return <ProgressRow message={entry.message} />;
    case "artifact_created":
      return <ArtifactRow />;
    case "error":
      return <ErrorRow message={entry.message} />;
  }
}

const agentLabels: Record<AgentId, string> = {
  main: "You",
  specialist: "Specialist",
};

const agentTones: Record<AgentId, string> = {
  main: "border-peach/55 bg-peach/24",
  specialist: "border-sky-soft/65 bg-sky-soft/30",
};

function AgentMessage({ agent, text }: { agent: AgentId; text: string }) {
  return (
    <div className={cx("rounded-[8px] border px-4 py-3", agentTones[agent])}>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-sage-deep">
        {agentLabels[agent]}
      </p>
      <p className="mt-1 text-sm font-medium leading-6 text-ink/82">{text}</p>
    </div>
  );
}

function ToolUseRow({
  args,
  tool,
}: {
  args: Record<string, unknown>;
  tool: string;
}) {
  let label = `Specialist used ${tool}`;
  if (tool === "read_building" && typeof args.building_name === "string") {
    label = `Reading ${args.building_name}…`;
  } else if (tool === "list_buildings") {
    label = "Looking around the island…";
  } else if (tool === "finish") {
    label = "Wrapping up…";
  }
  return (
    <div className="flex items-center gap-2 rounded-[8px] border border-peach/45 bg-peach/18 px-4 py-2 text-sm font-medium text-ink/76">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-peach-deep motion-safe:animate-pulse" />
      <span>{label}</span>
    </div>
  );
}

function ToolResultRow({
  result,
  tool,
}: {
  result: string;
  tool: string;
}) {
  const summary =
    tool === "read_building"
      ? `Notes received (${result.length} chars)`
      : `${tool} → ${result.length} chars`;
  return (
    <p className="px-4 text-xs font-medium italic leading-5 text-ink/55">
      ↩ {summary}
    </p>
  );
}

function ProgressRow({ message }: { message: string }) {
  return (
    <p className="px-4 text-sm font-medium italic leading-5 text-ink/55">
      … {message}
    </p>
  );
}

function ArtifactRow() {
  return (
    <div className="flex items-center gap-2 rounded-[8px] border border-sage/65 bg-sage/24 px-4 py-2 text-sm font-bold text-sage-deep">
      <Sparkles className="h-4 w-4" />
      <span>Artifact ready</span>
    </div>
  );
}

function ErrorRow({ message }: { message: string }) {
  return (
    <div className="rounded-[8px] border border-pink-soft/85 bg-pink-soft/30 px-4 py-2 text-sm font-medium leading-5 text-ink/82">
      <span className="mr-1 font-bold">Hmm —</span>
      {message}
    </div>
  );
}
