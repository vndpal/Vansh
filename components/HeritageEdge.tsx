"use client";

import type { EdgeProps } from "@xyflow/react";
import type { HeritageEdge as HeritageEdgeType } from "@/lib/layout";

export default function HeritageEdge({ data, style }: EdgeProps<HeritageEdgeType>) {
  if (!data?.d) return null;

  const { d, reverseD, highlighted, dim, directed, hop = 0, reverse } = data;
  const activePath = reverse ? reverseD : d;
  const baseStroke = typeof style?.stroke === "string" ? style.stroke : "#C4B8A5";
  const baseWidth = typeof style?.strokeWidth === "number" ? style.strokeWidth : 1.75;
  const baseDash = typeof style?.strokeDasharray === "string" ? style.strokeDasharray : undefined;

  if (highlighted) {
    return (
      <g className="pointer-events-none">
        {/* Soft warm halo */}
        <path
          d={d}
          fill="none"
          stroke="#F59E0B"
          strokeOpacity={0.24}
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Core marigold connector */}
        <path
          d={d}
          fill="none"
          stroke="#D97706"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Animated directional shimmer */}
        <path
          d={activePath}
          fill="none"
          stroke="#FEF3C7"
          strokeOpacity={0.85}
          strokeWidth={1.75}
          strokeDasharray="6 10"
          strokeLinecap="round"
          className="vansh-edge-flow"
        />
        {/* Traveling pulse bead for relationship paths */}
        {directed && (
          <circle r="4.5" fill="#8C3B2B" stroke="#FFFDF9" strokeWidth="1.5">
            <animateMotion dur="1.8s" begin={`${Math.min(hop * 0.22, 1.5)}s`} repeatCount="indefinite" path={activePath} />
          </circle>
        )}
      </g>
    );
  }

  return (
    <path
      d={d}
      fill="none"
      pathLength={baseDash ? undefined : 1}
      stroke={baseStroke}
      strokeWidth={baseWidth}
      strokeDasharray={baseDash}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ opacity: dim ? 0.16 : 1, transition: "opacity 220ms ease" }}
      className={dim || baseDash ? undefined : "vansh-edge-draw"}
    />
  );
}
