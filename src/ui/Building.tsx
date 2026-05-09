"use client";

import { useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import {
  BufferAttribute,
  BufferGeometry,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import type {
  Building as StoreBuilding,
  FeedEntry,
} from "@/src/world/state";
import { TexturedPlane, useChromaKeyedAsset } from "./ScenePrimitives";

const BUILDING_SIZE = [2.5, 2.5] as const;

export interface BuildingActivity {
  isReading: boolean;
  isCollaborationFocus: boolean;
}

interface BuildingProps {
  building: StoreBuilding;
  fallbackColor: string;
  isCollaborationFocus?: boolean;
  isReading?: boolean;
  /** True while the user is dragging an NPC near this building.
   *  Triggers the same glow as the reading state so the drop target is
   *  visually obvious. */
  isDropTarget?: boolean;
  onClick?: (buildingName: string) => void;
}

export function Building({
  building,
  fallbackColor,
  isCollaborationFocus = false,
  isReading = false,
  isDropTarget = false,
  onClick,
}: BuildingProps) {
  const keyedSpriteUrl = useChromaKeyedAsset(building.spriteUrl);
  const [, height] = BUILDING_SIZE;
  const [x, y, z] = building.position;
  const showGlow = isCollaborationFocus || isReading || isDropTarget;

  return (
    <Billboard position={[x, y + height / 2, z]}>
      {showGlow ? <GlowDisk pulsing={isReading} /> : null}
      <PulsingGroup pulsing={isReading}>
        <group
          onClick={
            onClick
              ? (e) => {
                  e.stopPropagation();
                  onClick(building.name);
                }
              : undefined
          }
          onPointerDown={
            onClick
              ? (e) => {
                  e.stopPropagation();
                }
              : undefined
          }
        >
          {keyedSpriteUrl ? (
            <TexturedPlane size={BUILDING_SIZE} url={keyedSpriteUrl} />
          ) : (
            <BuildingPlaceholder
              color={fallbackColor}
              label={building.name}
              size={BUILDING_SIZE}
            />
          )}
        </group>
      </PulsingGroup>
    </Billboard>
  );
}

/**
 * Derive per-building activity flags from the conversation feed.
 *
 * isCollaborationFocus is set on the most recently referenced building from
 * `read_building` tool calls. isReading is true while a tool_use for that
 * building has not yet been resolved by a tool_result.
 */
export function deriveBuildingActivity(
  buildings: readonly StoreBuilding[],
  feed: readonly FeedEntry[]
): Map<string, BuildingActivity> {
  const activity = new Map<string, BuildingActivity>();
  for (const b of buildings) {
    activity.set(b.name, { isReading: false, isCollaborationFocus: false });
  }

  let lastToolUseIdx = -1;
  let lastToolUseBuilding: string | null = null;
  for (let i = feed.length - 1; i >= 0; i--) {
    const entry = feed[i];
    if (entry.type === "tool_use" && entry.tool === "read_building") {
      const name = entry.args?.building_name;
      if (typeof name === "string") {
        lastToolUseIdx = i;
        lastToolUseBuilding = name;
      }
      break;
    }
  }

  if (lastToolUseBuilding && activity.has(lastToolUseBuilding)) {
    const resolved = feed
      .slice(lastToolUseIdx + 1)
      .some((e) => e.type === "tool_result");
    activity.set(lastToolUseBuilding, {
      isCollaborationFocus: true,
      isReading: !resolved,
    });
  }

  return activity;
}

function GlowDisk({ pulsing }: { pulsing: boolean }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const material = mesh.material as MeshBasicMaterial;
    if (!pulsing) {
      material.opacity = 0.34;
      mesh.scale.set(1, 0.32, 1);
      return;
    }
    const pulse = Math.sin(clock.elapsedTime * 1.6) * 0.5 + 0.5;
    material.opacity = 0.22 + pulse * 0.3;
    const scaleX = 1 + pulse * 0.08;
    mesh.scale.set(scaleX, 0.32 + pulse * 0.04, 1);
  });
  return (
    <mesh position={[0, -0.55, -0.05]} ref={ref} scale={[1, 0.32, 1]}>
      <circleGeometry args={[1.55, 48]} />
      <meshBasicMaterial
        color="#DFB9B6"
        depthWrite={false}
        opacity={0.34}
        toneMapped={false}
        transparent
      />
    </mesh>
  );
}

function PulsingGroup({
  children,
  pulsing,
}: {
  children: ReactNode;
  pulsing: boolean;
}) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (!pulsing) {
      ref.current.scale.set(1, 1, 1);
      return;
    }
    const pulse = Math.sin(clock.elapsedTime * 1.6) * 0.5 + 0.5;
    const s = 1 + pulse * 0.022;
    ref.current.scale.set(s, s, 1);
  });
  return <group ref={ref}>{children}</group>;
}

/**
 * Stylized cottage placeholder for user-created buildings that haven't yet
 * had an AI-generated sprite produced. Body + triangular roof + door + two
 * windows + the building's name underneath. The roof picks up the per-slot
 * accent color from BUILDING_COLORS so each building still feels distinct.
 */
function BuildingPlaceholder({
  color,
  label,
  size,
}: {
  color: string;
  label: string;
  size: readonly [number, number];
}) {
  const [width, height] = size;
  const bodyW = width * 0.6;
  const bodyH = height * 0.5;
  const bodyY = -height * 0.06;
  const bodyTop = bodyY + bodyH / 2;
  const roofW = width * 0.74;
  const roofH = height * 0.3;

  const roofGeometry = useMemo(() => {
    const geom = new BufferGeometry();
    geom.setAttribute(
      "position",
      new BufferAttribute(
        new Float32Array([
          -roofW / 2, 0, 0,
          roofW / 2, 0, 0,
          0, roofH, 0,
        ]),
        3
      )
    );
    geom.setIndex([0, 1, 2]);
    return geom;
  }, [roofW, roofH]);

  return (
    <group>
      {/* body */}
      <mesh position={[0, bodyY, 0]}>
        <planeGeometry args={[bodyW, bodyH]} />
        <meshBasicMaterial color="#FFF7EB" toneMapped={false} />
      </mesh>
      {/* roof eave (thin band of roof color tucked under the triangle) */}
      <mesh position={[0, bodyTop - 0.02, 0.001]}>
        <planeGeometry args={[bodyW + 0.08, 0.06]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {/* roof — triangle */}
      <mesh geometry={roofGeometry} position={[0, bodyTop, 0]}>
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {/* door */}
      <mesh position={[0, bodyY - bodyH * 0.22, 0.005]}>
        <planeGeometry args={[bodyW * 0.2, bodyH * 0.5]} />
        <meshBasicMaterial color="#7A9C57" toneMapped={false} />
      </mesh>
      {/* windows */}
      <mesh position={[-bodyW * 0.28, bodyY + bodyH * 0.15, 0.005]}>
        <planeGeometry args={[bodyW * 0.2, bodyH * 0.2]} />
        <meshBasicMaterial color="#B7CEDE" toneMapped={false} />
      </mesh>
      <mesh position={[bodyW * 0.28, bodyY + bodyH * 0.15, 0.005]}>
        <planeGeometry args={[bodyW * 0.2, bodyH * 0.2]} />
        <meshBasicMaterial color="#B7CEDE" toneMapped={false} />
      </mesh>
      {/* label */}
      <Text
        anchorX="center"
        anchorY="middle"
        color="#2D2A26"
        fontSize={0.18}
        maxWidth={width * 0.92}
        outlineColor="#FFF7EB"
        outlineWidth={0.014}
        position={[0, -height * 0.42, 0.03]}
      >
        {label}
      </Text>
    </group>
  );
}
