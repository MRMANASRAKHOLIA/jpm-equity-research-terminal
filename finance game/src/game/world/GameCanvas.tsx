"use client";

import { Component, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "@/game/state/gameStore";
import { World } from "./World";
import { Player } from "./Player";
import { NPCManager } from "./NPCManager";
import { CameraRig } from "./CameraRig";

class CanvasErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b0f18] p-8 text-center text-slate-300">
          <div className="max-w-md">
            <div className="mb-3 text-2xl font-semibold text-amber-200">3D view could not start</div>
            <p className="text-sm leading-relaxed text-slate-400">
              CORPORATE LIFE needs WebGL. Try a desktop browser with hardware acceleration enabled, or update your
              graphics drivers. Your progress is safe.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const DPR: Record<string, [number, number]> = {
  low: [0.65, 0.9],
  medium: [0.9, 1.35],
  high: [1, 1.75],
  ultra: [1, 2],
};

export function GameCanvas() {
  const quality = useGame((s) => s.settings.quality);
  const shadowQuality = useGame((s) => s.settings.shadowQuality);
  const antiAliasing = useGame((s) => s.settings.antiAliasing);
  const viewDistance = useGame((s) => s.settings.viewDistance);
  const dpr: [number, number] = DPR[quality] ?? DPR.high;
  const shadows = shadowQuality === "off" ? false : shadowQuality === "high" ? ("soft" as const) : true;
  const far = Math.round(700 * (0.72 + viewDistance * 0.28));
  return (
    <CanvasErrorBoundary>
      <div className="absolute inset-0">
        <Canvas
          key={`${quality}-${shadowQuality}-${antiAliasing}-${viewDistance.toFixed(2)}`}
          shadows={shadows}
          dpr={dpr}
          gl={{ antialias: antiAliasing, powerPreference: "high-performance", alpha: false, stencil: false }}
          camera={{ fov: 52, near: 0.1, far, position: [0, 8, 18] }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.12;
          }}
        >
          <World />
          <Player />
          <NPCManager />
          <CameraRig />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
