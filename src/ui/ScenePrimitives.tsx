"use client";

import { useEffect, useState } from "react";
import { Text, useTexture } from "@react-three/drei";
import * as THREE from "three";
import {
  detectBackgroundColor,
  removeBackgroundKey,
} from "@/src/lib/chromaKey";

export function TexturedPlane({
  position,
  repeat,
  rotation,
  size,
  url,
}: {
  position?: [number, number, number];
  repeat?: readonly [number, number];
  rotation?: [number, number, number];
  size: readonly [number, number];
  url: string;
}) {
  const texture = useTexture(url);

  useEffect(() => {
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    if (repeat) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeat[0], repeat[1]);
    } else {
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.repeat.set(1, 1);
    }
    texture.needsUpdate = true;
  }, [repeat, texture]);

  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[size[0], size[1]]} />
      <meshBasicMaterial
        alphaTest={0.02}
        depthTest
        depthWrite={false}
        map={texture}
        toneMapped={false}
        transparent
      />
    </mesh>
  );
}

export function FallbackSprite({
  color,
  label,
  size,
  variant,
}: {
  color: string;
  label: string;
  size: readonly [number, number];
  variant: "building" | "resident";
}) {
  const [width, height] = size;
  const bodyHeight = variant === "building" ? height * 0.72 : height * 0.78;

  return (
    <group>
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[width, bodyHeight]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} />
      </mesh>
      {variant === "building" ? (
        <mesh position={[0, bodyHeight * 0.48, 0.01]}>
          <circleGeometry args={[width * 0.36, 5]} />
          <meshBasicMaterial color="#FFF7EB" transparent opacity={0.9} />
        </mesh>
      ) : (
        <mesh position={[0, bodyHeight * 0.26, 0.01]}>
          <circleGeometry args={[width * 0.34, 32]} />
          <meshBasicMaterial color="#FFF7EB" transparent opacity={0.94} />
        </mesh>
      )}
      <Text
        anchorX="center"
        anchorY="middle"
        color="#2D2A26"
        fontSize={variant === "building" ? 0.15 : 0.12}
        maxWidth={width * 0.82}
        outlineColor="#FFF7EB"
        outlineWidth={0.012}
        position={[0, -height * 0.38, 0.03]}
      >
        {label}
      </Text>
    </group>
  );
}

export function GroundShadow({
  width,
  zOffset,
}: {
  width: number;
  zOffset: number;
}) {
  return (
    <mesh position={[0, -0.55, zOffset]} scale={[1, 0.28, 1]}>
      <circleGeometry args={[width, 48]} />
      <meshBasicMaterial color="#2D2A26" transparent opacity={0.13} />
    </mesh>
  );
}

export function useFirstAvailableAsset(candidates: readonly string[]) {
  const [src, setSrc] = useState<string | null>(null);
  const key = candidates.join("|");

  useEffect(() => {
    let cancelled = false;
    setSrc(null);

    async function findAsset() {
      for (const candidate of candidates) {
        const canLoad = await canLoadImage(candidate);
        if (cancelled) return;
        if (canLoad) {
          setSrc(candidate);
          return;
        }
      }
    }

    findAsset();

    return () => {
      cancelled = true;
    };
  }, [candidates, key]);

  return src;
}

/**
 * Loads a static image, samples its corner background color, and returns a
 * data URL with that background keyed out. Mirrors the pattern used for
 * generated character sprites (see src/world/state.ts and src/ui/PhotoUpload.tsx)
 * so all magenta-keyed art — generated or hand-authored — flows through the
 * same removal step. Returns null while pending or on failure; callers should
 * fall back to a placeholder in that case.
 */
export function useChromaKeyedAsset(src: string | undefined): string | null {
  const [keyedUrl, setKeyedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!src) {
      setKeyedUrl(null);
      return;
    }
    let cancelled = false;
    setKeyedUrl(null);

    (async () => {
      try {
        const detected = await detectBackgroundColor(src);
        const keyed = await removeBackgroundKey(src, detected);
        if (!cancelled) setKeyedUrl(keyed);
      } catch {
        if (!cancelled) setKeyedUrl(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [src]);

  return keyedUrl;
}

export function useLoadableAsset(src: string | undefined) {
  const [canLoad, setCanLoad] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setCanLoad(false);

    if (!src) {
      return () => {
        cancelled = true;
      };
    }

    canLoadImage(src).then((result) => {
      if (!cancelled) {
        setCanLoad(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  return canLoad;
}

function canLoadImage(src: string) {
  if (src.startsWith("data:") || src.startsWith("blob:")) {
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = src;
  });
}
