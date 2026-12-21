"use client";

import { useId } from "react";
import * as THREE from "three";
import type { Appearance } from "@/game/types";

function shade(hex: string, amt: number): string {
  try {
    const c = new THREE.Color(hex);
    c.lerp(new THREE.Color(amt >= 0 ? "#ffffff" : "#000000"), Math.abs(amt));
    return `#${c.getHexString()}`;
  } catch {
    return hex;
  }
}

/**
 * Procedural vector portrait drawn from the same Appearance data as the 3D rig.
 * Used in dialogue, HUD, creator preview lists and menus.
 */
export function Portrait({
  appearance,
  outfitMode = "formal",
  size = 96,
  className = "",
  accent,
  mood = "neutral",
  rounded = "rounded-2xl",
}: {
  appearance: Appearance;
  outfitMode?: "formal" | "casual";
  size?: number;
  className?: string;
  accent?: string;
  mood?: string;
  rounded?: string;
}) {
  const uid = useId().replace(/[:]/g, "");
  const outfit = appearance[outfitMode] ?? appearance.formal;
  const skin = appearance.skin;
  const skinDark = shade(skin, -0.16);
  const hair = appearance.hairColor;
  const hairDark = shade(hair, -0.25);
  const accentColor = accent ?? outfit.accent;
  const shape = appearance.faceShape;

  const headRx = shape === "square" ? 23 : shape === "round" ? 24 : shape === "angular" ? 21.5 : shape === "heart" ? 23.5 : 21.5;
  const headRy = shape === "square" ? 24.5 : shape === "round" ? 24 : shape === "heart" ? 25.5 : 26;
  const browTilt = mood === "angry" ? 0.4 : mood === "sad" || mood === "nervous" ? -0.28 : 0;
  const smile = mood === "happy" ? 2.2 : mood === "angry" ? -1.2 : mood === "smug" ? 1.2 : 0;
  const eyeY = 44.5;

  const hs = appearance.hairStyle;

  return (
    <div
      className={`relative flex-none overflow-hidden ${rounded} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} className="block h-full w-full">
        <defs>
          <radialGradient id={`bg${uid}`} cx="30%" cy="15%" r="95%">
            <stop offset="0%" stopColor={accentColor} stopOpacity={0.55} />
            <stop offset="48%" stopColor="#18202f" />
            <stop offset="100%" stopColor="#070a11" />
          </radialGradient>
          <radialGradient id={`face${uid}`} cx="42%" cy="34%" r="80%">
            <stop offset="0%" stopColor={shade(skin, 0.14)} />
            <stop offset="70%" stopColor={skin} />
            <stop offset="100%" stopColor={skinDark} />
          </radialGradient>
          <linearGradient id={`body${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={shade(outfit.jacket, 0.08)} />
            <stop offset="100%" stopColor={shade(outfit.jacket, -0.2)} />
          </linearGradient>
          <linearGradient id={`fade${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#000" stopOpacity={0.0} />
            <stop offset="100%" stopColor="#000" stopOpacity={0.35} />
          </linearGradient>
        </defs>

        {/* backdrop */}
        <rect width="100" height="100" fill={`url(#bg${uid})`} />
        <circle cx="78" cy="18" r="30" fill={accentColor} opacity="0.1" />
        <circle cx="16" cy="86" r="26" fill={accentColor} opacity="0.07" />

        {/* hair behind the head */}
        {(hs === "long" || hs === "bob") && (
          <path
            d={hs === "long" ? "M24 40 C22 16 36 8 50 8 C64 8 78 16 76 40 L80 78 L68 72 L66 46 L34 46 L32 72 L20 78 Z" : "M24 38 C24 16 37 9 50 9 C63 9 76 16 76 38 L77 56 C77 60 72 62 68 60 L68 42 L32 42 L32 60 C28 62 23 60 23 56 Z"}
            fill={hair}
          />
        )}
        {hs === "bun" && <circle cx="50" cy="14" r="8.5" fill={hairDark} />}
        {hs === "ponytail" && (
          <path d="M66 30 C80 30 84 46 80 64 C78 72 72 74 70 68 C74 56 72 44 64 40 Z" fill={hair} />
        )}

        {/* shoulders / outfit */}
        <path d="M6 100 C8 82 22 75 36 71 L50 86 L64 71 C78 75 92 82 94 100 Z" fill={`url(#body${uid})`} />
        {/* lapels */}
        <path d="M36 71 L44 100 L50 86 Z" fill={shade(outfit.jacket, -0.22)} />
        <path d="M64 71 L56 100 L50 86 Z" fill={shade(outfit.jacket, -0.22)} />
        {/* shirt */}
        <path d="M40 71 L50 86 L60 71 L55.5 68.5 L50 78 L44.5 68.5 Z" fill={outfit.shirt} />
        {outfit.formal && <path d="M36 71 L44 100 L47 72 L42 66 Z" fill={shade(outfit.jacket, 0.05)} />}
        {!outfit.formal && (
          <path d="M36 72 C38 78 42 80 46 80 M64 72 C62 78 58 80 54 80" stroke={shade(outfit.jacket, -0.25)} strokeWidth="1.6" fill="none" />
        )}
        {outfit.tie && <path d="M50 84 L46.8 88 L50 99 L53.2 88 Z" fill={outfit.tie} />}
        {outfit.tie && <path d="M47.5 82 L52.5 82 L51.2 86 L48.8 86 Z" fill={shade(outfit.tie!, -0.15)} />}
        {/* lapel pin */}
        <circle cx="63" cy="82" r="1.7" fill={accentColor} />
        <circle cx="63" cy="82" r="2.8" fill="none" stroke={accentColor} strokeOpacity="0.45" strokeWidth="0.6" />

        {/* neck */}
        <rect x="43" y="59" width="14" height="14" rx="5" fill={skinDark} />
        <path d="M43 65 Q50 71 57 65 L57 70 Q50 75 43 70 Z" fill={shade(skin, -0.3)} opacity="0.5" />

        {/* ears */}
        <ellipse cx="27" cy={eyeY + 3} rx="4.2" ry="5.5" fill={skinDark} />
        <ellipse cx="73" cy={eyeY + 3} rx="4.2" ry="5.5" fill={skinDark} />

        {/* head */}
        <ellipse cx="50" cy="42" rx={headRx} ry={headRy} fill={`url(#face${uid})`} />
        {shape === "square" && <rect x="28.5" y="48" width="43" height="17" rx="7" fill={skin} />}
        {shape === "heart" && <path d="M32 54 Q50 74 68 54 L66 64 Q50 73 34 64 Z" fill={skin} />}
        {/* cheek warmth */}
        <ellipse cx="36" cy="54" rx="5" ry="3" fill="#d47a6a" opacity="0.14" />
        <ellipse cx="64" cy="54" rx="5" ry="3" fill="#d47a6a" opacity="0.14" />

        {/* hair front */}
        {hs !== "bald" && (
          <>
            <path
              d={
                hs === "buzz"
                  ? "M27.5 37 C27.5 21 39 14 50 14 C61 14 72.5 21 72.5 37 C69 29 61 25 50 25 C39 25 31 29 27.5 37 Z"
                  : hs === "fade"
                    ? "M27 34 C28 18 39 11 50 11 C61 11 72 18 73 34 C68 26 60 23 50 23 C40 23 32 26 27 34 Z"
                    : "M26.5 38 C26.5 17 39 9.5 50 9.5 C62 9.5 73.5 18 73.5 38 C69.5 28.5 62.5 24 50 24 C38 24 31 29 26.5 38 Z"
              }
              fill={hair}
            />
            {hs === "slick" && (
              <>
                <path d="M31 27 C38 17 58 14 68 23 C60 20 42 21 33 30 Z" fill={shade(hair, 0.2)} opacity="0.7" />
                <path d="M50 9.5 C56 10 62 13 65 17 C60 15 55 14 49 15 Z" fill={shade(hair, 0.1)} />
              </>
            )}
            {hs === "curly" && (
              <>
                {[
                  [33, 24],
                  [41, 17],
                  [50, 14],
                  [59, 17],
                  [67, 24],
                  [29, 32],
                  [71, 32],
                  [46, 20],
                  [55, 20],
                ].map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r="6.2" fill={i % 2 ? shade(hair, 0.08) : hair} />
                ))}
              </>
            )}
            {(hs === "short" || hs === "bob" || hs === "long" || hs === "bun" || hs === "ponytail") && (
              <path d="M30 27 C36 19 44 17 50 18 C56 17 64 19 70 27 C63 23 57 22 50 22 C43 22 37 23 30 27 Z" fill={shade(hair, 0.12)} opacity="0.6" />
            )}
            {hs === "fade" && (
              <>
                <rect x="26" y="32" width="4.5" height="15" rx="2" fill={shade(skin, -0.1)} />
                <rect x="69.5" y="32" width="4.5" height="15" rx="2" fill={shade(skin, -0.1)} />
              </>
            )}
            {hs === "bob" && (
              <>
                <path d="M24 38 L24 52 C24 55 28 55 30 52 L30 40 Z" fill={hair} />
                <path d="M76 38 L76 52 C76 55 72 55 70 52 L70 40 Z" fill={hair} />
              </>
            )}
          </>
        )}

        {/* eyebrows */}
        <g transform={`rotate(${browTilt * 14} 40 38) translate(0 ${browTilt * 1.2})`}>
          <path d="M35 38.2 Q39.8 36.2 45 37.6" stroke={hairDark} strokeWidth={1.5 + appearance.browStyle * 0.9} strokeLinecap="round" fill="none" />
        </g>
        <g transform={`rotate(${-browTilt * 14} 60 38) translate(0 ${browTilt * 1.2})`}>
          <path d="M65 38.2 Q60.2 36.2 55 37.6" stroke={hairDark} strokeWidth={1.5 + appearance.browStyle * 0.9} strokeLinecap="round" fill="none" />
        </g>

        {/* eyes */}
        <ellipse cx="40.5" cy={eyeY} rx="3.5" ry="2.3" fill="#f6f2ea" />
        <ellipse cx="59.5" cy={eyeY} rx="3.5" ry="2.3" fill="#f6f2ea" />
        <circle cx="40.8" cy={eyeY} r="1.6" fill={appearance.eyeColor} />
        <circle cx="59.2" cy={eyeY} r="1.6" fill={appearance.eyeColor} />
        <circle cx="41.4" cy={eyeY - 0.6} r="0.55" fill="#fff" />
        <circle cx="59.8" cy={eyeY - 0.6} r="0.55" fill="#fff" />
        <path d="M36.8 43.2 Q40.5 41.7 44.2 43.2" stroke={shade(skin, -0.4)} strokeWidth="0.9" fill="none" strokeLinecap="round" />
        <path d="M55.8 43.2 Q59.5 41.7 63.2 43.2" stroke={shade(skin, -0.4)} strokeWidth="0.9" fill="none" strokeLinecap="round" />

        {/* nose */}
        <path d="M50 45.5 L48.4 52.2 Q50 54.4 51.6 52.2" stroke={shade(skin, -0.32)} strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />

        {/* mouth */}
        <path
          d={`M44.5 59.2 Q50 ${60.6 + smile} 55.5 59.2`}
          stroke={mood === "happy" ? "#8c4444" : "#7b3f3f"}
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
        <path d={`M45 60.6 Q50 ${62 + smile * 0.6} 55 60.6`} stroke={shade(skin, -0.35)} strokeWidth="0.8" fill="none" opacity="0.5" />

        {/* facial hair */}
        {appearance.facialHair === "mustache" && (
          <path d="M43.5 57.4 Q50 55.2 56.5 57.4 Q54 59 50 57.8 Q46 59 43.5 57.4 Z" fill={hair} />
        )}
        {appearance.facialHair === "goatee" && (
          <>
            <path d="M44.5 57.6 Q50 55.6 55.5 57.6 Q54 58.8 50 57.8 Q46 58.8 44.5 57.6 Z" fill={hair} />
            <path d="M45 62.2 Q50 69.5 55 62.2 Q52 64.6 50 64.4 Q48 64.6 45 62.2 Z" fill={hair} />
          </>
        )}
        {appearance.facialHair === "beard" && (
          <>
            <path d="M28 48 C29 60 38 68 50 68.5 C62 68 71 60 72 48 C68 58 62 62 50 62.5 C38 62 32 58 28 48 Z" fill={hair} />
            <path d="M43.5 57.4 Q50 55.2 56.5 57.4 Q54 59 50 57.8 Q46 59 43.5 57.4 Z" fill={hairDark} />
            <path d="M45 61 Q50 63 55 61 L54.6 63.6 Q50 65.4 45.4 63.6 Z" fill={shade(skin, -0.4)} opacity="0.6" />
          </>
        )}
        {appearance.facialHair === "stubble" && (
          <>
            <path d="M28.5 47 C30 59 39 67 50 67.4 C61 67 70 59 71.5 47 C67.5 57 61 61 50 61.4 C39 61 32.5 57 28.5 47 Z" fill={hairDark} opacity="0.38" />
            <path d="M43.5 57.6 Q50 56 56.5 57.6 Q53 58.8 50 58 Q47 58.8 43.5 57.6 Z" fill={hairDark} opacity="0.4" />
          </>
        )}

        {/* glasses */}
        {outfit.glasses && (
          <g stroke={outfit.glasses} strokeWidth="1.5" fill="rgba(255,255,255,0.08)">
            <rect x="34" y="40.6" width="13.2" height="8.6" rx="2.6" />
            <rect x="52.8" y="40.6" width="13.2" height="8.6" rx="2.6" />
            <path d="M47.2 44.2 Q50 43.2 52.8 44.2" fill="none" />
            <path d="M34 43.6 L28 42.6 M66 43.6 L72 42.6" fill="none" strokeWidth="1.2" />
            <path d="M36 42.2 L40 42.2" stroke="rgba(255,255,255,0.55)" fill="none" strokeWidth="1" />
            <path d="M54.8 42.2 L58.8 42.2" stroke="rgba(255,255,255,0.55)" fill="none" strokeWidth="1" />
          </g>
        )}

        <rect width="100" height="100" fill={`url(#fade${uid})`} />
      </svg>
    </div>
  );
}
