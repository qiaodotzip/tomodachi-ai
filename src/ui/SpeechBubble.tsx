"use client";

import { useEffect, useState } from "react";
import { Text } from "@react-three/drei";
import { animated, useSpring } from "@react-spring/three";

const TEXT_LIMIT = 110;
const TEXT_TRUNCATE = 107;

interface SpeechBubbleProps {
  height: number;
  text: string;
  width: number;
}

export function SpeechBubble({ height, text, width }: SpeechBubbleProps) {
  // Hold onto the last non-empty text so we can fade out gracefully
  // (rather than the text vanishing the instant scale starts collapsing).
  const [displayText, setDisplayText] = useState(text);

  useEffect(() => {
    if (text.length > 0) setDisplayText(text);
  }, [text]);

  const visible = text.length > 0;
  const spring = useSpring({
    scale: visible ? 1 : 0,
    config: { tension: 240, friction: 22 },
  });

  const truncated =
    displayText.length > TEXT_LIMIT
      ? `${displayText.slice(0, TEXT_TRUNCATE)}...`
      : displayText;
  const bubbleWidth = Math.max(1.65, width * 2.2);

  return (
    <animated.group
      position={[0, height * 0.72, 0.08]}
      scale={spring.scale}
    >
      <mesh>
        <planeGeometry args={[bubbleWidth, 0.56]} />
        <meshBasicMaterial color="#FFF7EB" opacity={0.94} transparent />
      </mesh>
      <mesh position={[0, -0.34, 0.01]} rotation={[0, 0, Math.PI / 4]}>
        <planeGeometry args={[0.16, 0.16]} />
        <meshBasicMaterial color="#FFF7EB" opacity={0.94} transparent />
      </mesh>
      <Text
        anchorX="center"
        anchorY="middle"
        color="#2D2A26"
        fontSize={0.105}
        maxWidth={bubbleWidth - 0.22}
        outlineColor="#FFF7EB"
        outlineWidth={0.006}
        position={[0, 0.01, 0.03]}
      >
        {truncated}
      </Text>
    </animated.group>
  );
}
