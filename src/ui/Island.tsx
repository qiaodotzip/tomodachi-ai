"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrthographicCamera } from "@react-three/drei";
import {
  useStore,
  type AgentId,
  type Building as StoreBuilding,
} from "@/src/world/state";
import { AgentCreator } from "./AgentCreator";
import {
  Building,
  deriveBuildingActivity,
  type BuildingActivity,
} from "./Building";
import { AssignConfirmModal } from "./AssignConfirmModal";
import { BuildingDetailsModal } from "./BuildingDetailsModal";
import { ResidentInfoModal } from "./ResidentInfoModal";
import { Card } from "./Card";
import { CollabPanel, type CollabTarget } from "./CollabPanel";
import { cx } from "./cx";
import { UserPlus } from "lucide-react";
import type { ResidentAgent } from "@/src/world/state";
// BACKEND TEMP: Feed import retained for easy re-enable when conversation lands.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Feed as _Feed } from "./Feed";
import { Resident, type ResidentPosition } from "./Resident";
import {
  TexturedPlane,
  useFirstAvailableAsset,
} from "./ScenePrimitives";

const GROUND_CANDIDATES = [
  "/assets/grass.png",
  "/assets/ground/ground.png",
  "/assets/ground.png",
];
const CAMERA_POSITION = [10, 10, 10] as const;

const BUILDING_COLORS = [
  "#DFB9B6",
  "#AFCFA3",
  "#B7CEDE",
  "#F1DDD6",
  "#FFECCF",
  "#D1DEA9",
] as const;

const EMPTY_ACTIVITY: BuildingActivity = {
  isReading: false,
  isCollaborationFocus: false,
};

const MAIN_HOME_POSITION: ResidentPosition = [0, 0, 0.3];
// Demo mode: gym sits at [0.75, 0, -0.5] in devIsland, which the original
// home position overlaps. Spawn the dev NPC front-left so the gym sprite
// can't intercept her drag pointer events.
const MAIN_HOME_POSITION_DEMO: ResidentPosition = [-2.4, 0, 2.2];
const SPECIALIST_OFF_ISLAND: ResidentPosition = [6, 0, 6];
const SPECIALIST_LANDING: ResidentPosition = [1.8, 0, 0.8];

const WANDER_RADIUS = 2.5;
const WANDER_BUILDING_BUFFER = 0.7;
const WANDER_GROUND_BOUNDS = 5;
const WANDER_MIN_INTERVAL_MS = 4000;
const WANDER_MAX_INTERVAL_MS = 8000;

export function Island() {
  const buildings = useStore((state) => state.buildings);
  const characterImageUrl = useStore((state) => state.characterImageUrl);
  const walkFrames = useStore((state) => state.walkFrames);
  const specialist = useStore((state) => state.specialist);
  const residents = useStore((state) => state.residents);
  const feed = useStore((state) => state.feed);
  const currentStep = useStore((state) => state.currentStep);
  const mode = useStore((state) => state.mode);
  const runCollaboration = useStore((state) => state.runCollaboration);

  const [collabTarget, setCollabTarget] = useState<CollabTarget | null>(null);
  const [specialistTarget, setSpecialistTarget] = useState<
    ResidentPosition | undefined
  >(undefined);
  const [wanderTarget, setWanderTarget] = useState<ResidentPosition | null>(
    null
  );
  const [dragTarget, setDragTarget] = useState<ResidentPosition | null>(null);
  // BACKEND (2026-05-09): generalized from a boolean isDraggingMain so the
  // specialist NPC can also be dragged. Tracks which agent is currently being
  // grabbed; null = nobody dragging. Each agent has its own drag-target state
  // so they don't fight over a shared `dragTarget`.
  const [draggingAgent, setDraggingAgent] = useState<AgentId | null>(null);
  const [specDragTarget, setSpecDragTarget] = useState<ResidentPosition | null>(
    null
  );
  // BACKEND TEMP (2026-05-09): tracks which building the dragged NPC is
  // currently near, for visual highlight + drag-end auto-assign. Cleared
  // on dragEnd. Buildings consume this for the isDropTarget glow.
  const [dropTargetBuilding, setDropTargetBuilding] = useState<string | null>(
    null
  );
  const placements = useStore((s) => s.placements);
  const assignAgentToBuilding = useStore((s) => s.assignAgentToBuilding);
  // Click-an-NPC → info modal. Modal "Move" button → moving mode.
  // Drag in moving mode → drop near building → confirm modal → assign.
  const [selectedAgentId, setSelectedAgentId] = useState<AgentId | null>(null);
  const [movingAgentId, setMovingAgentId] = useState<AgentId | null>(null);
  const [pendingAssignment, setPendingAssignment] = useState<{
    agentId: AgentId;
    buildingName: string;
  } | null>(null);
  const [selectedBuildingName, setSelectedBuildingName] = useState<
    string | null
  >(null);
  const [isAddingAgent, setIsAddingAgent] = useState(false);

  const activeBuildings = useMemo(
    () => buildings.filter((building) => building.active !== false),
    [buildings]
  );

  const buildingActivity = useMemo(
    () => deriveBuildingActivity(activeBuildings, feed),
    [activeBuildings, feed]
  );

  const collabBuilding = useMemo(() => {
    if (
      currentStep !== "collaboration" &&
      currentStep !== "final_artifact"
    ) {
      return null;
    }
    if (!collabTarget) return null;
    return (
      activeBuildings.find((b) => b.name === collabTarget.buildingName) ?? null
    );
  }, [activeBuildings, collabTarget, currentStep]);

  // BACKEND TEMP (2026-05-09): derive parking position from state.placements.
  // Pinned target == "front of the assigned building, slightly to the left so
  // the specialist can land on the right when also assigned." Same offset
  // logic as the collab-converge target, just driven by placements instead
  // of collabTarget.
  const mainPlacementBuilding = placements.main
    ? activeBuildings.find((b) => b.name === placements.main) ?? null
    : null;
  const mainPlacementTarget: ResidentPosition | null = mainPlacementBuilding
    ? [
        mainPlacementBuilding.position[0] - 0.7,
        0,
        mainPlacementBuilding.position[2] + 0.5,
      ]
    : null;

  // Main NPC target priority: drag > collab convergence > placement > wander > home.
  const mainTarget: ResidentPosition = dragTarget
    ? dragTarget
    : collabBuilding
      ? [
          collabBuilding.position[0] - 0.7,
          0,
          collabBuilding.position[2] + 0.5,
        ]
      : mainPlacementTarget ??
        wanderTarget ??
        (mode === "demo" ? MAIN_HOME_POSITION_DEMO : MAIN_HOME_POSITION);

  // Specialist choreography (Task 10 logic, untouched).
  useEffect(() => {
    if (!specialist) {
      setSpecialistTarget(undefined);
      return;
    }
    if (collabBuilding) {
      setSpecialistTarget([
        collabBuilding.position[0] + 0.7,
        0,
        collabBuilding.position[2] + 0.5,
      ]);
      return;
    }
    const timer = setTimeout(
      () => setSpecialistTarget(SPECIALIST_LANDING),
      50
    );
    return () => clearTimeout(timer);
  }, [specialist, collabBuilding]);

  // Idle wander scheduler. Disabled during collab convergence, while the main
  // NPC is being dragged, when a collab target is set, OR when the main NPC
  // is parked at a building. (Specialist drag does not pause main wander.)
  // Also disabled in demo mode — the dev NPC stays still so the user can
  // click it without chasing.
  const wanderEnabled =
    mode !== "demo" &&
    draggingAgent !== "main" &&
    currentStep !== "collaboration" &&
    !collabTarget &&
    !mainPlacementTarget;

  const pickWanderTarget = useCallback((): ResidentPosition | null => {
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * WANDER_RADIUS;
      const x = MAIN_HOME_POSITION[0] + Math.cos(angle) * radius;
      const z = MAIN_HOME_POSITION[2] + Math.sin(angle) * radius;
      if (
        Math.abs(x) > WANDER_GROUND_BOUNDS ||
        Math.abs(z) > WANDER_GROUND_BOUNDS
      ) {
        continue;
      }
      const tooClose = activeBuildings.some((b) => {
        const dx = b.position[0] - x;
        const dz = b.position[2] - z;
        return dx * dx + dz * dz < WANDER_BUILDING_BUFFER * WANDER_BUILDING_BUFFER;
      });
      if (!tooClose) return [x, 0, z];
    }
    return null;
  }, [activeBuildings]);

  useEffect(() => {
    if (!wanderEnabled) {
      setWanderTarget(null);
      return;
    }
    let cancelled = false;
    function schedule() {
      const delay =
        WANDER_MIN_INTERVAL_MS +
        Math.random() * (WANDER_MAX_INTERVAL_MS - WANDER_MIN_INTERVAL_MS);
      const timer = window.setTimeout(() => {
        if (cancelled) return;
        const next = pickWanderTarget();
        if (next) setWanderTarget(next);
        schedule();
      }, delay);
      return () => window.clearTimeout(timer);
    }
    const cleanup = schedule();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [wanderEnabled, pickWanderTarget]);

  function handleCollabSubmit(buildingName: string, goal: string) {
    setCollabTarget({ buildingName, goal });
    void runCollaboration(buildingName, goal);
  }

  function handleClearCollabTarget() {
    setCollabTarget(null);
  }

  function handleDragStart(agent: AgentId) {
    setDraggingAgent(agent);
  }

  function handleDrag(agent: AgentId, point: ResidentPosition) {
    const clampedX = Math.max(
      -WANDER_GROUND_BOUNDS,
      Math.min(WANDER_GROUND_BOUNDS, point[0])
    );
    const clampedZ = Math.max(
      -WANDER_GROUND_BOUNDS,
      Math.min(WANDER_GROUND_BOUNDS, point[2])
    );
    if (agent === "main") {
      setDragTarget([clampedX, 0, clampedZ]);
    } else {
      setSpecDragTarget([clampedX, 0, clampedZ]);
    }

    // BACKEND TEMP (2026-05-09): drop-target detection. Find the building
    // whose center is closest to the cursor AND within DROP_RADIUS. This
    // building gets the isDropTarget glow during the drag.
    const DROP_RADIUS = 1.0;
    let closest: { name: string; distSq: number } | null = null;
    for (const b of activeBuildings) {
      const dx = b.position[0] - clampedX;
      const dz = b.position[2] - clampedZ;
      const d2 = dx * dx + dz * dz;
      if (d2 > DROP_RADIUS * DROP_RADIUS) continue;
      if (!closest || d2 < closest.distSq) {
        closest = { name: b.name, distSq: d2 };
      }
    }
    setDropTargetBuilding(closest ? closest.name : null);
  }

  function handleDragEnd(agent: AgentId) {
    setDraggingAgent(null);
    // BACKEND (2026-05-09): direct-drag drops near a building now also surface
    // the confirm modal. Previously this only fired during the click-to-move
    // flow (movingAgentId). This makes the specialist behave like the dev NPC
    // — pick it up, drop near a building, confirm to assign.
    const agentToAssign = movingAgentId ?? agent;
    if (dropTargetBuilding && agentToAssign) {
      setPendingAssignment({
        agentId: agentToAssign,
        buildingName: dropTargetBuilding,
      });
    }
    setDropTargetBuilding(null);
  }

  function handleConfirmAssignment() {
    if (!pendingAssignment) return;
    assignAgentToBuilding(pendingAssignment.agentId, pendingAssignment.buildingName);
    setPendingAssignment(null);
    setMovingAgentId(null);
    setDragTarget(null);
  }

  function handleCancelAssignment() {
    setPendingAssignment(null);
    // Stay in moving mode so the user can try a different building.
    setDragTarget(null);
  }

  function handleResidentClick(agentId: AgentId) {
    setSelectedAgentId(agentId);
  }

  function handleStartMoving(agentId: AgentId) {
    setSelectedAgentId(null);
    setMovingAgentId(agentId);
  }

  return (
    // BACKEND TEMP (2026-05-09): right-side aside removed per user request —
    // island is the main focus. CollabPanel + Feed are not currently rendered;
    // collab is triggered via clicking a building (BuildingDetailsModal).
    // Codex: re-introduce CollabPanel as a floating overlay (or different
    // surface) when you want it back.
    <section className="min-h-[720px] w-full">
      <Card className="relative overflow-hidden p-0" tone="sage">
        <div className="absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-white/40 to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(223,185,182,0.16),transparent_45%)]" />
        <div
          className={cx(
            "relative h-[720px] w-full",
            draggingAgent !== null ? "cursor-grabbing" : "cursor-grab"
          )}
        >
          <IslandCanvas
            buildingActivity={buildingActivity}
            buildings={activeBuildings}
            characterImageUrl={characterImageUrl}
            dropTargetBuilding={dropTargetBuilding}
            mainTarget={mainTarget}
            movingAgentId={movingAgentId}
            onBuildingClick={setSelectedBuildingName}
            onDrag={handleDrag}
            onDragEnd={handleDragEnd}
            onDragStart={handleDragStart}
            onResidentClick={handleResidentClick}
            residents={residents}
            specialistImageUrl={specialist?.characterImageUrl}
            specialistTarget={specDragTarget ?? specialistTarget}
            walkFrames={walkFrames}
          />
          <BuildingDetailsModal
            buildingName={selectedBuildingName}
            onClose={() => setSelectedBuildingName(null)}
          />
          <ResidentInfoModal
            agentId={selectedAgentId}
            onClose={() => setSelectedAgentId(null)}
            onMove={handleStartMoving}
          />
          <AssignConfirmModal
            onCancel={handleCancelAssignment}
            onConfirm={handleConfirmAssignment}
            pending={pendingAssignment}
          />
          <button
            aria-label="Add agent"
            className="pointer-events-auto fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full border border-peach-deep bg-peach-deep px-5 py-3 text-sm font-bold text-ink shadow-soft transition hover:-translate-y-px hover:bg-pink-soft active:translate-y-0"
            onClick={() => setIsAddingAgent(true)}
            type="button"
          >
            <UserPlus className="h-5 w-5" />
            Add agent
          </button>
          {isAddingAgent ? (
            <AgentCreator onClose={() => setIsAddingAgent(false)} />
          ) : null}
        </div>
      </Card>
    </section>
  );
}

// BACKEND TEMP (2026-05-09): right-click-drag camera pan. The orthographic
// camera now follows a panOffset that the user nudges by holding right-click
// and dragging. Left-click-drag still moves the main NPC sprite via Resident's
// own drag handlers (no conflict — we early-return on non-right-click).
// Double-click anywhere on the canvas resets the pan.
// Codex: rebalance / replace / restyle as you see fit.
const PAN_PIXELS_PER_WORLD_UNIT = 76; // matches the OrthographicCamera zoom
const PAN_RANGE_LIMIT = 12; // hard clamp so users can't get lost
const PAN_INITIAL = { x: 0, z: 0 } as const;

function IslandCanvas({
  buildingActivity,
  buildings,
  characterImageUrl,
  dropTargetBuilding,
  mainTarget,
  movingAgentId,
  onBuildingClick,
  onDrag,
  onDragEnd,
  onDragStart,
  onResidentClick,
  residents,
  specialistImageUrl,
  specialistTarget,
  walkFrames,
}: {
  buildingActivity: Map<string, BuildingActivity>;
  buildings: StoreBuilding[];
  characterImageUrl: string;
  dropTargetBuilding: string | null;
  mainTarget: ResidentPosition;
  movingAgentId: AgentId | null;
  onBuildingClick: (buildingName: string) => void;
  onDrag: (agent: AgentId, point: ResidentPosition) => void;
  onDragEnd: (agent: AgentId) => void;
  onDragStart: (agent: AgentId) => void;
  onResidentClick: (agentId: AgentId) => void;
  residents: ResidentAgent[];
  specialistImageUrl?: string;
  specialistTarget?: ResidentPosition;
  walkFrames: string[];
}) {
  const groundTextureUrl = useFirstAvailableAsset(GROUND_CANDIDATES);

  // Camera pan state. Updated by right-click drag below; consumed by CameraRig.
  const [panOffset, setPanOffset] = useState<{ x: number; z: number }>({
    ...PAN_INITIAL,
  });
  const panStateRef = useRef<{
    active: boolean;
    pointerId: number;
    lastX: number;
    lastY: number;
  }>({ active: false, pointerId: -1, lastX: 0, lastY: 0 });
  const wrapperRef = useRef<HTMLDivElement>(null);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 2) return; // right-click only
    e.preventDefault();
    panStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
    };
    wrapperRef.current?.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const s = panStateRef.current;
    if (!s.active || s.pointerId !== e.pointerId) return;
    const dx = e.clientX - s.lastX;
    const dy = e.clientY - s.lastY;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    setPanOffset((prev) => {
      const nextX = prev.x - dx / PAN_PIXELS_PER_WORLD_UNIT;
      const nextZ = prev.z - dy / PAN_PIXELS_PER_WORLD_UNIT;
      return {
        x: Math.max(-PAN_RANGE_LIMIT, Math.min(PAN_RANGE_LIMIT, nextX)),
        z: Math.max(-PAN_RANGE_LIMIT, Math.min(PAN_RANGE_LIMIT, nextZ)),
      };
    });
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const s = panStateRef.current;
    if (!s.active) return;
    panStateRef.current = {
      active: false,
      pointerId: -1,
      lastX: 0,
      lastY: 0,
    };
    if (
      s.pointerId !== -1 &&
      wrapperRef.current?.hasPointerCapture(s.pointerId)
    ) {
      wrapperRef.current.releasePointerCapture(s.pointerId);
    }
  }

  function handleDoubleClick() {
    // Reset pan on double-click — quick recovery if the user drifts off.
    setPanOffset({ ...PAN_INITIAL });
  }

  return (
    <div
      className="absolute inset-0"
      onContextMenu={(e) => e.preventDefault()}
      onDoubleClick={handleDoubleClick}
      onPointerCancel={handlePointerUp}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerUp}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      ref={wrapperRef}
    >
      <Canvas
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      >
        <OrthographicCamera
          far={100}
          makeDefault
          near={0.1}
          onUpdate={(camera) => camera.lookAt(0, 0, 0)}
          position={CAMERA_POSITION}
          zoom={76}
        />
        <CameraRig panOffset={panOffset} />
        <Suspense fallback={null}>
          <Ground textureUrl={groundTextureUrl} />
          {buildings.map((building, index) => {
            const activity =
              buildingActivity.get(building.name) ?? EMPTY_ACTIVITY;
            return (
              <Building
                building={building}
                fallbackColor={BUILDING_COLORS[index % BUILDING_COLORS.length]}
                isCollaborationFocus={activity.isCollaborationFocus}
                isDropTarget={dropTargetBuilding === building.name}
                isReading={activity.isReading}
                key={building.name}
                onClick={onBuildingClick}
              />
            );
          })}
          <Resident
            agentId="main"
            draggable
            fallbackColor="#F5C8A0"
            label="You"
            onClick={onResidentClick}
            onDrag={(p) => onDrag("main", p)}
            onDragEnd={() => onDragEnd("main")}
            onDragStart={() => onDragStart("main")}
            position={MAIN_HOME_POSITION}
            spriteUrl={characterImageUrl}
            targetPosition={mainTarget}
            walkFrames={walkFrames}
          />
          {specialistImageUrl ? (
            <Resident
              agentId="specialist"
              draggable={movingAgentId === "specialist"}
              fallbackColor="#BAD4E5"
              label="Specialist"
              onClick={onResidentClick}
              onDrag={(p) => onDrag("specialist", p)}
              onDragEnd={() => onDragEnd("specialist")}
              onDragStart={() => onDragStart("specialist")}
              position={SPECIALIST_OFF_ISLAND}
              spriteUrl={specialistImageUrl}
              targetPosition={specialistTarget}
            />
          ) : null}
          {residents.map((agent) => (
            <Resident
              // Cast: AgentId is a "main" | "specialist" union but the Resident
              // only uses agentId for the speech-bubble store lookup. A unique
              // string here will never match a current bubble entry → bubble
              // stays empty for these agents (acceptable until extra residents
              // get their own bubble routing).
              agentId={`r-${agent.id}` as AgentId}
              fallbackColor="#AFCFA3"
              key={agent.id}
              label={agent.name}
              position={agent.position}
              spriteUrl={agent.characterImageUrl}
              walkFrames={agent.walkFrames}
            />
          ))}
        </Suspense>
      </Canvas>
    </div>
  );
}

// CameraRig: imperatively follows panOffset each frame so the orthographic
// camera + lookAt move together (otherwise the world appears to slide and
// rotate at the same time). Translates camera position by panOffset.x/z and
// retargets lookAt at the new ground point.
function CameraRig({ panOffset }: { panOffset: { x: number; z: number } }) {
  const { camera } = useThree();
  useFrame(() => {
    camera.position.set(
      CAMERA_POSITION[0] + panOffset.x,
      CAMERA_POSITION[1],
      CAMERA_POSITION[2] + panOffset.z
    );
    camera.lookAt(panOffset.x, 0, panOffset.z);
    camera.updateProjectionMatrix();
  });
  return null;
}

function Ground({ textureUrl }: { textureUrl: string | null }) {
  if (textureUrl) {
    return (
      <TexturedPlane
        position={[0, -0.08, 0]}
        repeat={[4, 4]}
        rotation={[-Math.PI / 2, 0, 0]}
        size={[50, 50]}
        url={textureUrl}
      />
    );
  }

  return (
    <mesh position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[50, 50]} />
      <meshBasicMaterial color="#E8F0D5" toneMapped={false} />
    </mesh>
  );
}
