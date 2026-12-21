import * as THREE from "three";

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { canvas, ctx };
}

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finish(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Window-grid facade used for every city building. */
export function makeFacadeTexture(base: string, accent: string, lit: boolean, seed = 1): THREE.CanvasTexture | null {
  const made = makeCanvas(256, 512);
  if (!made) return null;
  const { canvas, ctx } = made;
  const rnd = seededRandom(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 512);

  // subtle vertical gradient for depth
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "rgba(255,255,255,0.10)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.02)");
  grad.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  const cols = 8;
  const rows = 18;
  const padX = 10;
  const padY = 12;
  const cellW = (256 - padX * 2) / cols;
  const cellH = (512 - padY * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = padX + c * cellW + 3;
      const y = padY + r * cellH + 3;
      const w = cellW - 6;
      const h = cellH - 7;
      const on = lit && rnd() > 0.34;
      if (on) {
        const warm = rnd() > 0.35;
        ctx.fillStyle = warm ? "rgba(255,214,150,0.92)" : "rgba(190,220,255,0.78)";
      } else {
        ctx.fillStyle = `rgba(10,16,26,${0.55 + rnd() * 0.35})`;
      }
      ctx.fillRect(x, y, w, h);
      if (on && rnd() > 0.6) {
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
      }
    }
  }
  // mullions
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  for (let c = 0; c <= cols; c++) {
    ctx.fillRect(padX + c * cellW - 1, 0, 2, 512);
  }
  // accent band at top
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(0, 0, 256, 7);
  ctx.globalAlpha = 1;
  return finish(canvas);
}

export function makeSignTexture(text: string, color: string, bg = "rgba(8,10,16,0.9)"): THREE.CanvasTexture | null {
  const made = makeCanvas(1024, 256);
  if (!made) return null;
  const { canvas, ctx } = made;
  ctx.clearRect(0, 0, 1024, 256);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 236);
  ctx.fillStyle = color;
  ctx.font = "700 108px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const size = Math.min(108, Math.floor(920 / Math.max(6, text.length) * 1.8));
  ctx.font = `700 ${size}px 'Helvetica Neue', Arial, sans-serif`;
  ctx.fillText(text, 512, 132);
  return finish(canvas);
}

export function makeNameplateTexture(name: string, role: string, accent: string): THREE.CanvasTexture | null {
  const made = makeCanvas(640, 192);
  if (!made) return null;
  const { canvas, ctx } = made;
  ctx.clearRect(0, 0, 640, 192);
  ctx.fillStyle = "rgba(6,9,15,0.78)";
  const r = 26;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(640 - r, 0);
  ctx.quadraticCurveTo(640, 0, 640, r);
  ctx.lineTo(640, 192 - r);
  ctx.quadraticCurveTo(640, 192, 640 - r, 192);
  ctx.lineTo(r, 192);
  ctx.quadraticCurveTo(0, 192, 0, 192 - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = "#f3f0e8";
  ctx.font = "600 54px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(name, 34, 70);
  ctx.fillStyle = accent;
  ctx.font = "500 34px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText(role.toUpperCase(), 34, 132);
  return finish(canvas);
}

export function makeInteractTexture(label: string, accent = "#d4af5a"): THREE.CanvasTexture | null {
  const made = makeCanvas(512, 128);
  if (!made) return null;
  const { canvas, ctx } = made;
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = "rgba(6,9,15,0.85)";
  ctx.beginPath();
  ctx.roundRect(4, 4, 504, 120, 22);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#f5f2e8";
  ctx.font = "600 44px 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label.length > 26 ? `${label.slice(0, 25)}…` : label, 256, 66);
  return finish(canvas);
}

// ---------------------------------------------------------------------------
// City ground: one canvas mapped across the whole district (184 x 184 m).
// ---------------------------------------------------------------------------
export function makeCityGroundTexture(): THREE.CanvasTexture | null {
  const made = makeCanvas(1024, 1024);
  if (!made) return null;
  const { canvas, ctx } = made;
  // world [-92, 92] -> [0, 1024]
  const X = (x: number) => ((x + 92) / 184) * 1024;
  const Z = (z: number) => ((z + 92) / 184) * 1024;

  // base asphalt
  ctx.fillStyle = "#20252d";
  ctx.fillRect(0, 0, 1024, 1024);

  // pavements / plazas
  ctx.fillStyle = "#2c333e";
  const plaza = (x0: number, z0: number, x1: number, z1: number) =>
    ctx.fillRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
  plaza(-30, -60, 30, -10); // HQ forecourt
  plaza(-20, 12, 20, 46); // Central plaza + fountain
  plaza(-80, 26, -44, 56); // Riverside courtyard
  plaza(38, 10, 80, 86); // East dining / campus block
  plaza(-86, -10, -40, -20); // Launchpad frontage
  plaza(40, -82, 74, -48); // Bank block
  plaza(-14, -84, 14, -58); // Mall forecourt
  plaza(36, -52, 72, -26); // Conference block
  plaza(-90, 34, -74, 62); // Parking lot

  // sidewalk grid lines
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 1024; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // main avenue across the district (z in [-9, 9])
  ctx.fillStyle = "#171b21";
  ctx.fillRect(X(-92), Z(-9), X(92) - X(-92), Z(9) - Z(-9));
  // curbs
  ctx.fillStyle = "#3d4652";
  ctx.fillRect(X(-92), Z(-9.6), 1024, 4);
  ctx.fillRect(X(-92), Z(9.2), 1024, 4);

  // dashed lane lines
  ctx.fillStyle = "rgba(232,214,170,0.75)";
  for (let x = -88; x < 88; x += 6) {
    ctx.fillRect(X(x), Z(0) - 2, 26, 4);
  }
  // crosswalks near plaza
  ctx.fillStyle = "rgba(235,235,235,0.55)";
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(X(-5.5 + i * 1.7), Z(-8.6), 8, 44);
    ctx.fillRect(X(-5.5 + i * 1.7), Z(6.9), 8, 44);
  }

  // side street to the west (x in [-74, -66])
  ctx.fillStyle = "#171b21";
  ctx.fillRect(X(-73), Z(-40), X(-65) - X(-73), Z(60) - Z(-40));
  ctx.fillStyle = "rgba(232,214,170,0.6)";
  for (let z = -38; z < 58; z += 6) ctx.fillRect(X(-69) - 2, Z(z), 4, 26);

  // parking bays
  ctx.strokeStyle = "rgba(232,214,170,0.45)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x = -89 + i * 2.6;
    ctx.strokeRect(X(x), Z(38), X(x + 2.4) - X(x), Z(8));
  }
  // plaza fountain ring shadow
  ctx.fillStyle = "#262d37";
  ctx.beginPath();
  ctx.arc(X(0), Z(28), 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(212,175,90,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(X(0), Z(28), 44, 0, Math.PI * 2);
  ctx.stroke();

  // subtle vignette noise
  const rnd = seededRandom(7);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.012 + rnd() * 0.02})`;
    ctx.fillRect(rnd() * 1024, rnd() * 1024, 2, 2);
  }
  return finish(canvas);
}

export function makeWindowViewTexture(): THREE.CanvasTexture | null {
  const made = makeCanvas(256, 256);
  if (!made) return null;
  const { canvas, ctx } = made;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#3a6a9c");
  g.addColorStop(0.55, "#e8a56a");
  g.addColorStop(1, "#1a2334");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // skyline silhouette
  ctx.fillStyle = "#101722";
  const rnd = seededRandom(19);
  let x = 0;
  while (x < 256) {
    const w = 14 + rnd() * 22;
    const h = 50 + rnd() * 120;
    ctx.fillRect(x, 256 - h, w, h);
    for (let wy = 256 - h + 8; wy < 248; wy += 12) {
      for (let wx = x + 3; wx < x + w - 3; wx += 7) {
        if (rnd() > 0.45) {
          ctx.fillStyle = rnd() > 0.4 ? "rgba(255,214,150,0.8)" : "rgba(160,210,255,0.7)";
          ctx.fillRect(wx, wy, 4, 5);
          ctx.fillStyle = "#101722";
        }
      }
    }
    x += w + 2;
  }
  return finish(canvas);
}

export function makeGlowTexture(color: string): THREE.CanvasTexture | null {
  const made = makeCanvas(128, 128);
  if (!made) return null;
  const { canvas, ctx } = made;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeWhiteboardTexture(accent: string): THREE.CanvasTexture | null {
  const made = makeCanvas(512, 320);
  if (!made) return null;
  const { canvas, ctx } = made;
  const rnd = seededRandom(42);
  ctx.fillStyle = "#eef2f5";
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  // faux chart
  ctx.beginPath();
  let y = 240;
  for (let i = 0; i < 10; i++) {
    y -= 6 + rnd() * 18;
    ctx.lineTo(40 + i * 46, y);
  }
  ctx.stroke();
  ctx.fillStyle = "#3a4a5a";
  ctx.font = "600 28px Arial";
  ctx.fillText("WACC  ·  DCF  ·  VALUE", 32, 46);
  ctx.fillStyle = "#5a7a9a";
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(40, 80 + i * 22, 120 + rnd() * 220, 6);
  }
  return finish(canvas);
}

// ---------------------------------------------------------------------------
// Interior floor materials — distinct procedural surface per venue identity.
// ---------------------------------------------------------------------------
export type FloorStyle = "marble" | "wood" | "carpet" | "tile" | "concrete";

export function floorStyleForScene(sceneId: string): FloorStyle {
  switch (sceneId) {
    case "apartment":
    case "cafe":
    case "restaurant":
    case "hq_exec":
      return "wood";
    case "hq_lobby":
    case "bank":
      return "marble";
    case "hq_office":
    case "conference":
      return "carpet";
    case "school":
    case "mall":
      return "tile";
    case "startup":
      return "concrete";
    default:
      return "tile";
  }
}

export function makeInteriorFloorTexture(style: FloorStyle, baseColor: string, accentColor: string): THREE.CanvasTexture | null {
  const size = 512;
  const made = makeCanvas(size, size);
  if (!made) return null;
  const { canvas, ctx } = made;
  const rnd = seededRandom(style.length * 97 + baseColor.charCodeAt(1) * 13);

  const base = new THREE.Color(baseColor);
  const dark = base.clone().multiplyScalar(0.72);
  const light = base.clone().lerp(new THREE.Color("#ffffff"), 0.14);
  const darkHex = `#${dark.getHexString()}`;
  const lightHex = `#${light.getHexString()}`;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  if (style === "marble") {
    // large polished slab tiles with soft veining
    const tiles = 2;
    const ts = size / tiles;
    for (let ty = 0; ty < tiles; ty++) {
      for (let tx = 0; tx < tiles; tx++) {
        const grad = ctx.createLinearGradient(tx * ts, ty * ts, tx * ts + ts, ty * ts + ts);
        grad.addColorStop(0, lightHex);
        grad.addColorStop(0.5, baseColor);
        grad.addColorStop(1, darkHex);
        ctx.fillStyle = grad;
        ctx.fillRect(tx * ts + 2, ty * ts + 2, ts - 4, ts - 4);
        // veins
        for (let v = 0; v < 4; v++) {
          ctx.strokeStyle = `rgba(255,255,255,${0.05 + rnd() * 0.08})`;
          ctx.lineWidth = 1 + rnd() * 2;
          ctx.beginPath();
          let vx = tx * ts + rnd() * ts;
          let vy = ty * ts;
          ctx.moveTo(vx, vy);
          for (let s = 0; s < 6; s++) {
            vx += (rnd() - 0.5) * ts * 0.4;
            vy += ts / 6;
            ctx.lineTo(vx, vy);
          }
          ctx.stroke();
        }
      }
    }
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 3;
    for (let i = 0; i <= tiles; i++) {
      ctx.beginPath();
      ctx.moveTo(i * ts, 0);
      ctx.lineTo(i * ts, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * ts);
      ctx.lineTo(size, i * ts);
      ctx.stroke();
    }
    // inlaid accent border
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 5;
    ctx.strokeRect(14, 14, size - 28, size - 28);
    ctx.globalAlpha = 1;
  } else if (style === "wood") {
    // staggered planks with grain
    const planks = 8;
    const ph = size / planks;
    for (let r = 0; r < planks; r++) {
      const tone = rnd();
      ctx.fillStyle = tone > 0.5 ? baseColor : rnd() > 0.5 ? lightHex : darkHex;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(0, r * ph, size, ph - 1);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, r * ph);
      ctx.lineTo(size, r * ph);
      ctx.stroke();
      // grain streaks
      for (let g = 0; g < 8; g++) {
        ctx.strokeStyle = `rgba(0,0,0,${0.04 + rnd() * 0.08})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const gy = r * ph + 5 + rnd() * (ph - 10);
        ctx.moveTo(rnd() * size * 0.5, gy);
        ctx.lineTo(rnd() * size * 0.5 + size * 0.5, gy + (rnd() - 0.5) * 4);
        ctx.stroke();
      }
      // plank joints
      const jointX = rnd() * size;
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(jointX, r * ph, 2, ph);
    }
  } else if (style === "carpet") {
    // woven fibre noise + subtle geometric motif
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.06)";
      ctx.fillRect(rnd() * size, rnd() * size, 2, 1);
    }
    ctx.strokeStyle = darkHex;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    for (let i = 0; i < size; i += 64) {
      ctx.strokeRect(i + 8, 8, 48, 48);
      ctx.strokeRect(8, i + 8, 48, 48);
    }
    ctx.globalAlpha = 1;
  } else if (style === "tile") {
    const n = 4;
    const ts = size / n;
    for (let ty = 0; ty < n; ty++) {
      for (let tx = 0; tx < n; tx++) {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? baseColor : lightHex;
        ctx.fillRect(tx * ts, ty * ts, ts, ts);
        const grad = ctx.createLinearGradient(tx * ts, ty * ts, tx * ts + ts, ty * ts + ts);
        grad.addColorStop(0, "rgba(255,255,255,0.08)");
        grad.addColorStop(1, "rgba(0,0,0,0.08)");
        ctx.fillStyle = grad;
        ctx.fillRect(tx * ts, ty * ts, ts, ts);
      }
    }
    ctx.strokeStyle = "rgba(0,0,0,0.42)";
    ctx.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo(i * ts, 0);
      ctx.lineTo(i * ts, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * ts);
      ctx.lineTo(size, i * ts);
      ctx.stroke();
    }
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, size - 12, size - 12);
    ctx.globalAlpha = 1;
  } else {
    // polished concrete: mottled patches and expansion joints
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)";
      const r = 30 + rnd() * 90;
      ctx.beginPath();
      ctx.arc(rnd() * size, rnd() * size, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, size / 2, size / 2);
    ctx.strokeRect(size / 2, size / 2, size / 2, size / 2);
  }

  // fine surface speckle for all styles
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.01 + rnd() * 0.025})`;
    ctx.fillRect(rnd() * size, rnd() * size, 2, 2);
  }
  return finish(canvas);
}

export function makeWallTexture(color: string, accent: string): THREE.CanvasTexture | null {
  const made = makeCanvas(512, 512);
  if (!made) return null;
  const { canvas, ctx } = made;
  const rnd = seededRandom(color.charCodeAt(1) * 31 + color.charCodeAt(2) * 7 + 3);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 512);
  // subtle plaster mottling
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.022)" : "rgba(0,0,0,0.03)";
    ctx.beginPath();
    ctx.arc(rnd() * 512, rnd() * 512, 12 + rnd() * 46, 0, Math.PI * 2);
    ctx.fill();
  }
  // lower wainscot panel + rail
  const base = new THREE.Color(color);
  const panel = base.clone().multiplyScalar(0.82);
  ctx.fillStyle = `#${panel.getHexString()}`;
  ctx.fillRect(0, 360, 512, 152);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.42;
  ctx.fillRect(0, 352, 512, 7);
  ctx.globalAlpha = 0.25;
  ctx.fillRect(0, 500, 512, 12);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  for (let x = 0; x < 512; x += 128) {
    ctx.fillRect(x, 372, 2, 128);
  }
  // panel inset lines
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 128) {
    ctx.strokeRect(x + 14, 386, 100, 100);
  }
  ctx.globalAlpha = 1;
  return finish(canvas);
}
