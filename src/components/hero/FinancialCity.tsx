import { useEffect, useRef, useState } from 'react';
import {
  hash01,
  horizonY,
  makeCity,
  project,
  type Building,
  type Camera,
  type CityScene,
  type Proj,
} from './cityScene';

/* ------------------------------------------------------------------ */
/* Palette                                                             */
/* ------------------------------------------------------------------ */

type RGB = [number, number, number];

const SKY_TOP: RGB = [4, 6, 11];
const SKY_MID: RGB = [9, 15, 26];
const SKY_HORIZON: RGB = [28, 40, 58];
const SKY_FLOOR: RGB = [7, 10, 15];
const FOG: RGB = [15, 22, 34];
const HORIZON_GLOW: RGB = [94, 78, 52];
const ROAD: RGB = [17, 23, 34];

const WIN_WARM: RGB = [255, 186, 108];
const WIN_COOL: RGB = [146, 208, 255];
const WIN_WHITE: RGB = [232, 237, 244];
const BEACON: RGB = [255, 84, 96];

function rgb(c: RGB, k = 1): string {
  return `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Key light (normalised) — cool sky ambience with a warm bounce from the left. */
const L: RGB = [-0.552, 0.451, 0.702];

function faceFactor(nx: number, ny: number, nz: number): number {
  const dot = nx * L[0] + ny * L[1] + nz * L[2];
  return 0.5 + Math.max(0, dot) * 0.62;
}

/** Linear depth fog toward the horizon colour. */
function fogT(depth: number): number {
  return 1 - Math.exp(-Math.max(0, depth - 10) * 0.0115);
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/* ------------------------------------------------------------------ */
/* Renderer                                                            */
/* ------------------------------------------------------------------ */

interface DrawCtx {
  ctx: CanvasRenderingContext2D;
  cam: Camera;
  w: number;
  h: number;
  focal: number;
  t: number;
  scene: CityScene;
}

function drawSky({ ctx, cam, w, h, focal, t, scene }: DrawCtx) {
  const hy = horizonY(cam, h, focal);

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgb(SKY_TOP));
  g.addColorStop(clamp01(hy / h - 0.3), rgb(SKY_MID));
  g.addColorStop(clamp01(hy / h), rgb(SKY_HORIZON));
  g.addColorStop(1, rgb(SKY_FLOOR));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Stars — only above the horizon, twinkling very slowly.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const sx = hash01(i, 3, 7) * w;
    const sy = hash01(i, 11, 5) * (hy - 6);
    if (sy <= 2) continue;
    const tw = 0.35 + 0.35 * Math.sin(t * 0.7 + i * 1.7);
    const a = (0.16 + hash01(i, 17, 2) * 0.4) * tw;
    ctx.fillStyle = `rgba(226,236,248,${a.toFixed(3)})`;
    const s = hash01(i, 23, 9) > 0.85 ? 2 : 1;
    ctx.fillRect(sx, sy, s, s);
  }

  // Warm city glow sitting on the horizon.
  const glow = ctx.createLinearGradient(0, hy - h * 0.16, 0, hy + h * 0.07);
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(0.72, `rgba(${HORIZON_GLOW[0]},${HORIZON_GLOW[1]},${HORIZON_GLOW[2]},0.32)`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, hy - h * 0.16, w, h * 0.23);
  ctx.globalCompositeOperation = 'source-over';

  // The abstract market line, occluded later by the skyline.
  drawMarketLine({ ctx, cam, w, h, focal, t, scene });
}

function drawMarketLine({ ctx, cam, w, h, focal, t, scene }: DrawCtx) {
  const pts: Proj[] = [];
  for (const p of scene.line) {
    const q = project(p.x, p.y, p.z, cam, w, h, focal);
    if (q) pts.push(q);
  }
  if (pts.length < 2) return;

  const stroke = (width: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };

  ctx.globalCompositeOperation = 'lighter';
  stroke(5, 'rgba(255,153,0,0.10)');
  stroke(1.6, 'rgba(255,176,64,0.72)');

  // Data nodes.
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const s = 1.6 + p.scale * 0.02;
    ctx.fillStyle = 'rgba(255,214,150,0.9)';
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  }

  // Travelling read-out pulse along the line.
  const head = (((t * 0.14) % 1) + 1) % 1;
  const fi = head * (pts.length - 1);
  const i0 = Math.max(0, Math.min(pts.length - 2, Math.floor(fi)));
  const i1 = i0 + 1;
  const f = Math.max(0, Math.min(1, fi - i0));
  const hx = pts[i0].x + (pts[i1].x - pts[i0].x) * f;
  const hy2 = pts[i0].y + (pts[i1].y - pts[i0].y) * f;
  const beam = ctx.createLinearGradient(hx - 46, hy2, hx + 8, hy2);
  beam.addColorStop(0, 'rgba(56,165,255,0)');
  beam.addColorStop(1, 'rgba(56,165,255,0.55)');
  ctx.fillStyle = beam;
  ctx.fillRect(hx - 46, hy2 - 1, 54, 2);
  ctx.fillStyle = 'rgba(180,225,255,0.95)';
  ctx.fillRect(hx - 2, hy2 - 2, 4, 4);
  ctx.globalCompositeOperation = 'source-over';
}

function drawGround({ ctx, cam, w, h, focal, t }: DrawCtx) {
  const hy = horizonY(cam, h, focal);
  if (hy >= h) return;

  const g = ctx.createLinearGradient(0, hy, 0, h);
  g.addColorStop(0, rgb(mix(SKY_HORIZON, ROAD, 0.3)));
  g.addColorStop(0.3, rgb(ROAD));
  g.addColorStop(1, rgb([6, 8, 12]));
  ctx.fillStyle = g;
  ctx.fillRect(0, hy, w, h - hy);

  const nearZ = 42;
  const farZ = -206;

  // Longitudinal lines converging on the vanishing point.
  ctx.lineWidth = 1;
  for (let k = -7; k <= 7; k++) {
    const x = k * 14;
    const a = project(x, 0.02, nearZ, cam, w, h, focal);
    const b = project(x, 0.02, farZ, cam, w, h, focal);
    if (!a || !b) continue;
    const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    grad.addColorStop(0, 'rgba(140,153,169,0.16)');
    grad.addColorStop(1, 'rgba(140,153,169,0)');
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Transverse lines at block boundaries.
  for (let iz = 0; iz <= 10; iz++) {
    const z = -4 - iz * 21;
    const a = project(-104, 0.02, z, cam, w, h, focal);
    const b = project(104, 0.02, z, cam, w, h, focal);
    if (!a || !b) continue;
    const alpha = 0.15 * clamp01(1 - (iz / 10) * 0.92);
    ctx.strokeStyle = `rgba(140,153,169,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // The avenue: a lighter asphalt band with a dashed centre line.
  const quad = [
    project(-6.6, 0.03, nearZ, cam, w, h, focal),
    project(6.6, 0.03, nearZ, cam, w, h, focal),
    project(6.6, 0.03, farZ, cam, w, h, focal),
    project(-6.6, 0.03, farZ, cam, w, h, focal),
  ];
  if (quad.every(Boolean)) {
    const p = quad as Proj[];
    const rg = ctx.createLinearGradient(0, p[2].y, 0, p[0].y);
    rg.addColorStop(0, 'rgba(140,153,169,0.04)');
    rg.addColorStop(1, 'rgba(150,168,192,0.10)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    ctx.lineTo(p[1].x, p[1].y);
    ctx.lineTo(p[2].x, p[2].y);
    ctx.lineTo(p[3].x, p[3].y);
    ctx.closePath();
    ctx.fill();
  }

  // Centre-line dashes, scrolling gently toward the camera.
  const offset = (t * 1.6) % 12;
  for (let z = nearZ - offset; z > farZ; z -= 12) {
    const a = project(0, 0.04, z, cam, w, h, focal);
    const b = project(0, 0.04, z - 5.5, cam, w, h, focal);
    if (!a || !b || a.depth > 130) continue;
    const alpha = 0.4 * clamp01(1 - a.depth / 140);
    ctx.strokeStyle = `rgba(255,180,80,${alpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(1, a.scale * 0.16);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}

interface Face {
  pts: Proj[];
  nx: number;
  ny: number;
  nz: number;
}

function face(
  corners: [number, number, number][],
  nx: number,
  ny: number,
  nz: number,
  dc: DrawCtx,
): Face | null {
  const pts: Proj[] = [];
  for (const c of corners) {
    const q = project(c[0], c[1], c[2], dc.cam, dc.w, dc.h, dc.focal);
    if (!q) return null;
    pts.push(q);
  }
  return { pts, nx, ny, nz };
}

function polyBounds(pts: Proj[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return [x0, y0, x1, y1];
}

function fillFace(f: Face, dc: DrawCtx, tone: number, boost = 1): number {
  const { ctx, w, h } = dc;
  const [x0, y0, x1, y1] = polyBounds(f.pts);
  if (x1 < -40 || x0 > w + 40 || y1 < -40 || y0 > h + 40) return 0;

  const depth = f.pts.reduce((s, p) => s + p.depth, 0) / f.pts.length;
  const ft = fogT(depth);
  const k = faceFactor(f.nx, f.ny, f.nz) * boost;
  const base: RGB = [19 + tone * 17, 25 + tone * 21, 35 + tone * 27];
  const lit = mix(base, FOG, ft);

  const px = (c: RGB) => rgb(c, k);
  if (y1 - y0 > 6) {
    const g = ctx.createLinearGradient(0, y1, 0, y0);
    g.addColorStop(0, px([lit[0] * 0.66, lit[1] * 0.68, lit[2] * 0.72]));
    g.addColorStop(1, px([lit[0] * 1.12, lit[1] * 1.1, lit[2] * 1.06]));
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = px(lit);
  }

  ctx.beginPath();
  ctx.moveTo(f.pts[0].x, f.pts[0].y);
  for (let i = 1; i < f.pts.length; i++) ctx.lineTo(f.pts[i].x, f.pts[i].y);
  ctx.closePath();
  ctx.fill();

  // Hairline edge keeps the silhouette crisp against the fog.
  ctx.strokeStyle = `rgba(190,210,235,${(0.07 * (1 - ft)).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.stroke();

  return depth;
}

function drawWindows(b: Building, f: Face, dc: DrawCtx, depth: number) {
  const { ctx, focal, w, h, t, cam } = dc;
  const ft = fogT(depth);
  if (ft > 0.72) return;

  const cols = b.winCols;
  const rows = b.winRows;
  const alpha = (1 - ft) * 0.95;
  if (alpha < 0.06) return;

  const isFront = f.nz > 0.5;
  const spanA = isFront ? b.w : b.d;
  const spanB = b.h;
  const a0 = isFront ? b.x - b.w / 2 : b.z - b.d / 2;
  const stepA = spanA / cols;
  const stepB = spanB / rows;

  // Bucket windows into three colour families so fillStyle changes stay cheap.
  const buckets: [RGB, number[]][] = [
    [WIN_WARM, []],
    [WIN_COOL, []],
    [WIN_WHITE, []],
  ];

  const zEdge = isFront ? b.z + b.d / 2 + 0.04 : b.z + b.d / 2 + 0.04;
  const xEdge = isFront ? b.x + b.w / 2 + 0.04 : b.x + b.w / 2 + 0.04;

  for (let r = 0; r < rows; r++) {
    const y = 1.1 + (r + 0.5) * stepB;
    if (y > b.h - 0.6) break;
    for (let c = 0; c < cols; c++) {
      const rnd = hash01(b.seed, r, c);
      if (rnd > 0.74) continue; // dark window

      let wx: number;
      let wz: number;
      if (isFront) {
        wx = a0 + (c + 0.5) * stepA;
        wz = zEdge;
      } else {
        wx = xEdge;
        wz = a0 + (c + 0.5) * stepA;
      }

      const q = project(wx, y, wz, cam, w, h, focal);
      if (!q) continue;
      const sw = stepA * q.scale * 0.52;
      const sh = stepB * q.scale * 0.56;
      if (sw < 0.7 || sh < 0.7) continue;
      if (q.x < -6 || q.x > w + 6 || q.y < -6 || q.y > h + 6) continue;

      const pick = rnd < 0.44 ? 0 : rnd < 0.84 ? 1 : 2;
      const flicker = hash01(b.seed + 7, r, c) > 0.94 && Math.sin(t * 2.4 + rnd * 40) > 0.93;
      if (flicker) continue;
      buckets[pick][1].push(q.x, q.y, sw, sh);
    }
  }

  ctx.globalCompositeOperation = 'lighter';
  const near = depth < 95;
  for (const [colour, list] of buckets) {
    if (!list.length) continue;
    if (near) {
      // Soft halo so lit windows read as emitters rather than flat stickers.
      ctx.fillStyle = `rgba(${colour[0]},${colour[1]},${colour[2]},${(alpha * 0.13).toFixed(3)})`;
      for (let i = 0; i < list.length; i += 4) {
        const gw = list[i + 2] * 2;
        const gh = list[i + 3] * 1.75;
        ctx.fillRect(list[i] - gw * 0.5, list[i + 1] - gh * 0.5, gw, gh);
      }
    }
    ctx.fillStyle = `rgba(${colour[0]},${colour[1]},${colour[2]},${alpha.toFixed(3)})`;
    for (let i = 0; i < list.length; i += 4) {
      ctx.fillRect(list[i], list[i + 1], list[i + 2], list[i + 3]);
    }
  }

  // Emissive data column.
  if (b.column && isFront) {
    const cx = b.x + b.w * 0.18;
    const a = project(cx, 0.6, zEdge, cam, w, h, focal);
    const bq = project(cx, b.h - 0.6, zEdge, cam, w, h, focal);
    if (a && bq) {
      const gw = Math.max(1.2, stepA * a.scale * 0.34);
      const g = ctx.createLinearGradient(bq.x, bq.y, a.x, a.y);
      const pulse = 0.4 + 0.28 * Math.sin(t * 1.3 + b.seed);
      g.addColorStop(0, `rgba(56,165,255,${(pulse * (1 - ft)).toFixed(3)})`);
      g.addColorStop(1, 'rgba(56,165,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(bq.x - gw / 2, bq.y, gw, a.y - bq.y);
    }
  }

  ctx.globalCompositeOperation = 'source-over';
}

function drawBuilding(b: Building, dc: DrawCtx) {
  const { cam, w, h, focal, t } = dc;
  const x0 = b.x - b.w / 2;
  const x1 = b.x + b.w / 2;
  const z0 = b.z - b.d / 2;
  const z1 = b.z + b.d / 2;
  const y1 = b.h;

  const showFront = cam.z > z1;
  const showRight = cam.x > x1;
  const showLeft = cam.x < x0;

  const faces: Face[] = [];
  if (showFront) {
    const f = face(
      [
        [x0, 0, z1],
        [x1, 0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      0,
      0,
      1,
      dc,
    );
    if (f) faces.push(f);
  }
  if (showRight) {
    const f = face(
      [
        [x1, 0, z0],
        [x1, 0, z1],
        [x1, y1, z1],
        [x1, y1, z0],
      ],
      1,
      0,
      0,
      dc,
    );
    if (f) faces.push(f);
  }
  if (showLeft) {
    const f = face(
      [
        [x0, 0, z1],
        [x0, 0, z0],
        [x0, y1, z0],
        [x0, y1, z1],
      ],
      -1,
      0,
      0,
      dc,
    );
    if (f) faces.push(f);
  }
  const top = face(
    [
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      [x0, y1, z0],
    ],
    0,
    1,
    0,
    dc,
  );
  if (top) faces.push(top);
  if (!faces.length) return;

  // Painter order inside the building: farthest face first.
  faces.sort(
    (p, q) =>
      q.pts.reduce((s, v) => s + v.depth, 0) / q.pts.length -
      p.pts.reduce((s, v) => s + v.depth, 0) / p.pts.length,
  );

  let depth = 0;
  for (const f of faces) {
    const d = fillFace(f, dc, b.tone, f.ny > 0.5 ? 1.5 : 1);
    if (d) depth = d;
  }
  if (!depth) return;

  if (!b.far) {
    const front = faces.find((f) => f.nz > 0.5);
    if (front) drawWindows(b, front, dc, depth);
    const side = faces.find((f) => Math.abs(f.nx) > 0.5);
    if (side) drawWindows(b, side, dc, depth);
  }

  // Roof beacon.
  if (b.beacon) {
    const q = project(b.x, b.h + 1.4, b.z, cam, w, h, focal);
    if (q && q.depth < 190) {
      const blink = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 2.1 + b.seed)), 3);
      const a = (1 - fogT(q.depth)) * blink;
      dc.ctx.globalCompositeOperation = 'lighter';
      dc.ctx.fillStyle = `rgba(${BEACON[0]},${BEACON[1]},${BEACON[2]},${a.toFixed(3)})`;
      const s = Math.max(1.4, q.scale * 0.35);
      dc.ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
      dc.ctx.globalCompositeOperation = 'source-over';
    }
  }
}

function drawLinks(dc: DrawCtx) {
  const { ctx, scene, t } = dc;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 1;
  for (const link of scene.links) {
    const a = scene.buildings[link.a];
    const b = scene.buildings[link.b];
    const pa = project(a.x, a.h + 0.4, a.z, dc.cam, dc.w, dc.h, dc.focal);
    const pb = project(b.x, b.h + 0.4, b.z, dc.cam, dc.w, dc.h, dc.focal);
    if (!pa || !pb) continue;
    const depth = (pa.depth + pb.depth) / 2;
    const ft = fogT(depth);
    if (ft > 0.75) continue;
    const pulse = 0.35 + 0.3 * Math.sin(t * 0.9 + link.phase);
    const alpha = (1 - ft) * pulse * 0.5;
    if (alpha < 0.03) continue;
    const g = ctx.createLinearGradient(pa.x, pa.y, pb.x, pb.y);
    g.addColorStop(0, `rgba(56,165,255,${alpha.toFixed(3)})`);
    g.addColorStop(0.5, `rgba(79,209,224,${(alpha * 0.75).toFixed(3)})`);
    g.addColorStop(1, `rgba(56,165,255,${alpha.toFixed(3)})`);
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawParticles(dc: DrawCtx, dt: number) {
  const { ctx, scene, t } = dc;
  ctx.globalCompositeOperation = 'lighter';
  for (const p of scene.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > 62) {
      p.y = 1;
      p.x = (Math.random() - 0.5) * 170;
    }
    const q = project(p.x, p.y, p.z, dc.cam, dc.w, dc.h, dc.focal);
    if (!q) continue;
    if (q.x < -4 || q.x > dc.w + 4 || q.y < -4 || q.y > dc.h + 4) continue;
    const ft = fogT(q.depth);
    if (ft > 0.85) continue;
    const a = (1 - ft) * (0.16 + 0.14 * Math.sin(t * 1.4 + p.phase));
    if (a <= 0.01) continue;
    const s = Math.max(1, p.size * Math.min(2.2, q.scale * 0.05));
    ctx.fillStyle = `rgba(190,220,250,${a.toFixed(3)})`;
    ctx.fillRect(q.x, q.y, s, s);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawShafts(dc: DrawCtx) {
  const { ctx, w, h, t } = dc;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const base = w * (0.16 + i * 0.32) + Math.sin(t * 0.11 + i) * w * 0.03;
    const width = w * 0.1;
    const g = ctx.createLinearGradient(base, 0, base + width * 2.4, h);
    g.addColorStop(0, 'rgba(120,170,235,0.055)');
    g.addColorStop(0.55, 'rgba(90,140,210,0.018)');
    g.addColorStop(1, 'rgba(90,140,210,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(base, -10);
    ctx.lineTo(base + width, -10);
    ctx.lineTo(base + width * 3.4, h + 10);
    ctx.lineTo(base + width * 0.6, h + 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawSweep(dc: DrawCtx) {
  const { ctx, w, h, t } = dc;
  const cycle = 13;
  const p = ((t % cycle) / cycle) * 1.35 - 0.2;
  const x = p * w;
  if (x < -260 || x > w + 60) return;
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(x - 240, 0, x, 0);
  g.addColorStop(0, 'rgba(56,165,255,0)');
  g.addColorStop(1, 'rgba(56,165,255,0.05)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 240, 0, 240, h);
  ctx.globalCompositeOperation = 'source-over';
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const FOV = 0.96; // ~55° vertical

/**
 * Perspective-projected canvas city used as the Overview hero backdrop.
 * Zero dependencies, pauses when off-screen or hidden, degrades resolution
 * under sustained slow frames, and falls back to a static CSS skyline when a
 * 2D context is unavailable.
 */
export default function FinancialCity({ className = '' }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d', { alpha: false });
    } catch {
      ctx = null;
    }
    if (!ctx) {
      setFailed(true);
      return;
    }

    const reduced = prefersReducedMotion();
    const scene = makeCity(20261221);

    let w = 0;
    let h = 0;
    let dpr = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 1.75);
    let visible = true;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let slow = 0;
    let frames = 0;

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

    const cam: Camera = { x: 0, y: 7, z: 62, yaw: -0.13, pitch: -0.06 };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const cw = Math.max(1, Math.round(rect.width));
      const ch = Math.max(1, Math.round(rect.height));
      const px = Math.round(cw * dpr);
      const py = Math.round(ch * dpr);
      if (canvas.width !== px || canvas.height !== py) {
        canvas.width = px;
        canvas.height = py;
      }
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;
      w = cw;
      h = ch;
    };
    resize();

    const ro: ResizeObserver | null =
      typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    ro?.observe(wrap);
    if (!ro) window.addEventListener('resize', resize);

    const onMove = (e: MouseEvent) => {
      const rect = wrap.getBoundingClientRect();
      mouse.tx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      mouse.ty = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    };
    if (!reduced) window.addEventListener('mousemove', onMove, { passive: true });

    const io: IntersectionObserver | null =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            (entries) => {
              visible = entries.some((en) => en.isIntersecting);
            },
            { threshold: 0.02 },
          )
        : null;
    io?.observe(wrap);

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dtMs = Math.max(0, Math.min(64, now - last));
      last = now;
      if (!visible || document.hidden) return;

      elapsed += dtMs / 1000;
      const t = elapsed;
      const dt = dtMs / 1000;

      // Adaptive resolution: if frames are consistently slow, drop the buffer.
      frames++;
      if (dtMs > 26) slow++;
      else slow = Math.max(0, slow - 1);
      if (frames > 90 && slow > 55 && dpr > 1) {
        dpr = 1;
        slow = 0;
        frames = 0;
        resize();
      } else if (frames > 90) {
        frames = 0;
      }

      mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 2.4);
      mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 2.4);

      const drift = reduced ? 0 : 1;
      cam.x = Math.sin(t * 0.075) * 2.2 * drift + mouse.x * 4.2;
      cam.y = 7 + Math.sin(t * 0.11 + 1.3) * 0.55 * drift + mouse.y * -1.7;
      cam.z = 62 + Math.sin(t * 0.05) * 3.2 * drift;
      cam.yaw = -0.13 + Math.sin(t * 0.06) * 0.018 * drift + mouse.x * 0.034;
      cam.pitch = -0.06 + Math.sin(t * 0.09 + 0.7) * 0.011 * drift + mouse.y * 0.02;

      const focal = h / 2 / Math.tan(FOV / 2);
      const dc: DrawCtx = { ctx, cam, w, h, focal, t, scene };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSky(dc);
      drawGround(dc);

      // Depth-sorted skyline, far first.
      const order = scene.buildings
        .map((b, i) => {
          const d = project(b.x, b.h * 0.5, b.z, cam, w, h, focal);
          return { i, d: d ? d.depth : -1 };
        })
        .filter((e) => e.d > 0)
        .sort((a, b) => b.d - a.d);

      for (const e of order) drawBuilding(scene.buildings[e.i], dc);

      drawLinks(dc);
      drawParticles(dc, dt);
      drawShafts(dc);
      drawSweep(dc);
    };

    raf = requestAnimationFrame(draw);

    const onVis = () => {
      last = performance.now();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      if (!ro) window.removeEventListener('resize', resize);
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (!reduced) window.removeEventListener('mousemove', onMove);
    };
  }, []);

  if (failed) {
    return (
      <div
        className={`absolute inset-0 overflow-hidden ${className}`}
        style={{
          background:
            'radial-gradient(120% 80% at 50% 100%, #1a2434 0%, #0b111b 55%, #05070c 100%)',
        }}
        aria-hidden
      >
        <svg
          className="absolute bottom-0 left-0 w-full"
          viewBox="0 0 1200 260"
          preserveAspectRatio="none"
          height="60%"
        >
          <g fill="#101826">
            <rect x="0" y="140" width="70" height="120" />
            <rect x="80" y="96" width="58" height="164" />
            <rect x="150" y="170" width="90" height="90" />
            <rect x="252" y="60" width="64" height="200" />
            <rect x="328" y="128" width="80" height="132" />
            <rect x="420" y="30" width="72" height="230" />
            <rect x="504" y="112" width="96" height="148" />
            <rect x="612" y="74" width="60" height="186" />
            <rect x="684" y="150" width="88" height="110" />
            <rect x="784" y="48" width="70" height="212" />
            <rect x="866" y="120" width="84" height="140" />
            <rect x="962" y="86" width="62" height="174" />
            <rect x="1036" y="158" width="94" height="102" />
            <rect x="1142" y="110" width="58" height="150" />
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className={`absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
