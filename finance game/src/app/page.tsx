"use client";

import dynamic from "next/dynamic";

const GameRoot = dynamic(() => import("@/game/GameRoot").then((m) => m.GameRoot), {
  ssr: false,
  loading: () => (
    <div className="slide-bg flex h-full w-full items-center justify-center">
      <div className="text-center">
        <div className="micro mb-3">Meridian District</div>
        <div className="gold-text text-4xl font-semibold tracking-[0.32em]">CORPORATE LIFE</div>
        <div className="mt-5 h-[2px] w-44 mx-auto overflow-hidden rounded-full bg-white/10">
          <div className="shimmer h-full w-full bg-gold-500/70" />
        </div>
      </div>
    </div>
  ),
});

export default function Page() {
  return <GameRoot />;
}
