import type { AvatarRendererProps, BreathingSnapshot } from "./avatar-contract";
import { LioSvgRenderer } from "./lio-svg-renderer";
import "./avatar.css";

export type AvatarCompanionProps = AvatarRendererProps & {
  onBreathingTick?: (snapshot: BreathingSnapshot | null) => void;
};

/**
 * Renderer-agnostic companion boundary.
 * Currently renders our 60fps Headspace procedural SVG rig; a future Rive `.riv` renderer
 * can be swapped in behind this single component without touching chat or audio logic.
 */
export function AvatarCompanion(props: AvatarCompanionProps) {
  return <LioSvgRenderer {...props} />;
}
