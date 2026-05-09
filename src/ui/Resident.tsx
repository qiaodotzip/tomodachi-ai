"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import { animated, useSpring } from "@react-spring/three";
import { Plane as ThreePlane, Vector3, type Group } from "three";
import { useStore, type AgentId } from "@/src/world/state";
import {
  FallbackSprite,
  TexturedPlane,
  useLoadableAsset,
} from "./ScenePrimitives";
import { SpeechBubble } from "./SpeechBubble";

export type ResidentPosition = [number, number, number];

export interface ResidentHandle {
  walkTo: (position: ResidentPosition) => void;
}

interface ResidentProps {
  agentId: AgentId;
  fallbackColor: string;
  label: string;
  position: ResidentPosition;
  size?: readonly [number, number];
  spriteUrl: string;
  targetPosition?: ResidentPosition;
  walkFrames?: readonly string[];
  draggable?: boolean;
  /** When set, clicking the NPC sprite (without entering drag mode) calls
   *  this. Used to surface the agent info modal. Ignored while draggable. */
  onClick?: (agentId: AgentId) => void;
  onDragStart?: () => void;
  onDrag?: (point: ResidentPosition) => void;
  onDragEnd?: () => void;
}

const DEFAULT_SIZE = [0.82, 1.25] as const;
const FRAME_DURATION_MS = 167;
const MOVE_EPSILON_SQ = 0.0008;

const GROUND_PLANE = new ThreePlane(new Vector3(0, 1, 0), 0);
const tmpPoint = new Vector3();

export const Resident = forwardRef<ResidentHandle, ResidentProps>(
  (
    {
      agentId,
      fallbackColor,
      label,
      position,
      size = DEFAULT_SIZE,
      spriteUrl,
      targetPosition,
      walkFrames,
      draggable = false,
      onClick,
      onDragStart,
      onDrag,
      onDragEnd,
    },
    ref
  ) => {
    const [destination, setDestination] = useState<ResidentPosition>(
      targetPosition ?? position
    );
    const [mirrored, setMirrored] = useState(false);
    const previousXRef = useRef(destination[0]);
    const bobRef = useRef<Group>(null);
    const [frameIdx, setFrameIdx] = useState(0);
    const [isMoving, setIsMoving] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const draggingRef = useRef(false);

    const hasStaticSprite = useLoadableAsset(spriteUrl);
    const hasWalkFrames = !!walkFrames && walkFrames.length === 4;

    const speechText = useStore((state) => {
      return (
        state.currentSpeechBubbles.find((bubble) => bubble.agentId === agentId)
          ?.text ?? ""
      );
    });
    const [width, height] = size;

    useImperativeHandle(
      ref,
      () => ({
        walkTo: (nextPosition) => setDestination(nextPosition),
      }),
      []
    );

    useEffect(() => {
      if (!targetPosition) return;
      setDestination(targetPosition);
    }, [targetPosition]);

    useEffect(() => {
      const previousX = previousXRef.current;
      if (destination[0] < previousX - 0.02) {
        setMirrored(true);
      } else if (destination[0] > previousX + 0.02) {
        setMirrored(false);
      }
      previousXRef.current = destination[0];
    }, [destination]);

    const spring = useSpring({
      position: [
        destination[0],
        destination[1] + height / 2,
        destination[2],
      ] as ResidentPosition,
      config: {
        tension: 72,
        friction: 24,
        precision: 0.002,
      },
    });

    useFrame(() => {
      // Idle bob disabled per user request — character stays grounded.
      if (bobRef.current && bobRef.current.position.y !== 0) {
        bobRef.current.position.y = 0;
      }
      const targetY = destination[1] + height / 2;
      const cur = spring.position.get() as [number, number, number];
      const dx = cur[0] - destination[0];
      const dy = cur[1] - targetY;
      const dz = cur[2] - destination[2];
      const distSq = dx * dx + dy * dy + dz * dz;
      const moving = distSq > MOVE_EPSILON_SQ;
      if (moving !== isMoving) setIsMoving(moving);
    });

    useEffect(() => {
      // Don't cycle frames while dragging — bad AI walk-sheet cells where the
      // character is small / off-position read as "the character disappeared"
      // mid-pickup. Static sprite is safer during direct manipulation.
      if (!isMoving || !hasWalkFrames || isDragging) {
        setFrameIdx(0);
        return;
      }
      const id = window.setInterval(() => {
        setFrameIdx((i) => (i + 1) % 4);
      }, FRAME_DURATION_MS);
      return () => window.clearInterval(id);
    }, [isMoving, hasWalkFrames, isDragging]);

    function rayToGround(e: ThreeEvent<PointerEvent>): ResidentPosition | null {
      const hit = e.ray.intersectPlane(GROUND_PLANE, tmpPoint);
      if (!hit) return null;
      return [tmpPoint.x, 0, tmpPoint.z];
    }

    function handlePointerDown(e: ThreeEvent<PointerEvent>) {
      // When draggable: start a drag. When NOT draggable but onClick is wired:
      // capture pointer-down so the building underneath doesn't steal the
      // event, and fire onClick on pointer-up.
      if (draggable) {
        e.stopPropagation();
        (e.target as Element).setPointerCapture?.(e.pointerId);
        draggingRef.current = true;
        setIsDragging(true);
        onDragStart?.();
      } else if (onClick) {
        e.stopPropagation();
      }
    }

    function handlePointerMove(e: ThreeEvent<PointerEvent>) {
      if (!draggable || !draggingRef.current) return;
      const point = rayToGround(e);
      if (!point) return;
      onDrag?.(point);
    }

    function handlePointerUp(e: ThreeEvent<PointerEvent>) {
      if (draggable) {
        (e.target as Element).releasePointerCapture?.(e.pointerId);
        draggingRef.current = false;
        setIsDragging(false);
        onDragEnd?.();
      } else if (onClick) {
        e.stopPropagation();
        onClick(agentId);
      }
    }

    let activeSpriteUrl: string | null = null;
    if (hasWalkFrames && isMoving && !isDragging) {
      activeSpriteUrl = walkFrames![frameIdx];
    } else if (hasStaticSprite) {
      activeSpriteUrl = spriteUrl;
    } else if (hasWalkFrames) {
      activeSpriteUrl = walkFrames![0];
    }

    return (
      <animated.group
        onPointerDown={draggable || onClick ? handlePointerDown : undefined}
        onPointerMove={draggable ? handlePointerMove : undefined}
        onPointerUp={draggable || onClick ? handlePointerUp : undefined}
        // BACKEND TEMP (2026-05-09): force every descendant (sprite, shadow,
        // speech bubble, fallback) to render on top of buildings — even when
        // visually overlapping. renderOrder=100 + depthTest:false makes the
        // NPC always picked up by the rasterizer last and never depth-tested
        // against building geometry. Codex: replace if you have a cleaner
        // sprite-sorting strategy in mind.
        onUpdate={(self) => {
          self.traverse((obj) => {
            obj.renderOrder = 100;
            const mat = (obj as { material?: unknown }).material;
            const setOnMaterial = (m: unknown) => {
              if (m && typeof m === "object") {
                (m as { depthTest?: boolean }).depthTest = false;
                (m as { depthWrite?: boolean }).depthWrite = false;
                (m as { transparent?: boolean }).transparent = true;
              }
            };
            if (Array.isArray(mat)) mat.forEach(setOnMaterial);
            else setOnMaterial(mat);
          });
        }}
        position={spring.position}
      >
        <Billboard>
          {/*
            BACKEND TEMP (2026-05-09): oversized invisible hitbox so pointer
            events on the NPC win the raycast even when overlapping a
            building. ~1.6x the visible sprite. Without this, clicking near
            an NPC parked in front of a building hits the building first
            and pops the BuildingDetailsModal instead of starting a drag.
            Codex: tune dimensions or use a different strategy if you want
            tighter targeting.
          */}
          {draggable ? (
            <mesh position={[0, 0, 0.001]}>
              <planeGeometry args={[width * 1.6, height * 1.4]} />
              <meshBasicMaterial
                colorWrite={false}
                depthTest={false}
                depthWrite={false}
                opacity={0}
                transparent
              />
            </mesh>
          ) : null}
          <group ref={bobRef}>
            {activeSpriteUrl ? (
              <group scale={mirrored ? [-1, 1, 1] : [1, 1, 1]}>
                <TexturedPlane size={size} url={activeSpriteUrl} />
              </group>
            ) : (
              <FallbackSprite
                color={fallbackColor}
                label={label}
                size={size}
                variant="resident"
              />
            )}
            <SpeechBubble height={height} text={speechText} width={width} />
          </group>
        </Billboard>
      </animated.group>
    );
  }
);

Resident.displayName = "Resident";
