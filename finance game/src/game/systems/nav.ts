import type { SceneDef, Vec3 } from "@/game/types";
import { collidesAt, nearestFree } from "./collision";

interface Grid {
  cell: number;
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
  blocked: Uint8Array;
}

const gridCache = new Map<string, Grid>();

function buildGrid(scene: SceneDef): Grid {
  const cached = gridCache.get(scene.id);
  if (cached) return cached;
  const cell = scene.kind === "city" ? 2 : 0.8;
  const { minX, maxX, minZ, maxZ } = scene.bounds;
  const cols = Math.ceil((maxX - minX) / cell);
  const rows = Math.ceil((maxZ - minZ) / cell);
  const blocked = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = minX + (c + 0.5) * cell;
      const z = minZ + (r + 0.5) * cell;
      blocked[r * cols + c] = collidesAt(scene, x, z, 0.42, true) ? 1 : 0;
    }
  }
  const grid: Grid = { cell, minX, minZ, cols, rows, blocked };
  gridCache.set(scene.id, grid);
  return grid;
}

function toCell(g: Grid, x: number, z: number): [number, number] {
  const c = Math.max(0, Math.min(g.cols - 1, Math.floor((x - g.minX) / g.cell)));
  const r = Math.max(0, Math.min(g.rows - 1, Math.floor((z - g.minZ) / g.cell)));
  return [c, r];
}

function nearestOpen(g: Grid, c: number, r: number): [number, number] {
  if (!g.blocked[r * g.cols + c]) return [c, r];
  for (let ring = 1; ring <= 8; ring++) {
    for (let dc = -ring; dc <= ring; dc++) {
      for (let dr = -ring; dr <= ring; dr++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
        if (!g.blocked[nr * g.cols + nc]) return [nc, nr];
      }
    }
  }
  return [c, r];
}

/** A* pathfinding over a scene occupancy grid. Returns world waypoints (smoothed). */
export function findPath(scene: SceneDef, from: Vec3, to: Vec3): Vec3[] {
  const free = nearestFree(scene, to[0], to[2], 0.38);
  const target: Vec3 = [free.x, 0, free.z];
  const g = buildGrid(scene);
  let [sc, sr] = toCell(g, from[0], from[2]);
  let [tc, tr] = toCell(g, target[0], target[2]);
  [sc, sr] = nearestOpen(g, sc, sr);
  [tc, tr] = nearestOpen(g, tc, tr);
  const startIdx = sr * g.cols + sc;
  const goalIdx = tr * g.cols + tc;
  if (startIdx === goalIdx) return [target];

  const n = g.cols * g.rows;
  const gScore = new Float32Array(n).fill(Infinity);
  const fScore = new Float32Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const open: number[] = [startIdx];
  gScore[startIdx] = 0;
  const heuristic = (idx: number) => {
    const c = idx % g.cols;
    const r = (idx / g.cols) | 0;
    const dx = Math.abs(c - tc);
    const dz = Math.abs(r - tr);
    return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz);
  };
  fScore[startIdx] = heuristic(startIdx);

  let iterations = 0;
  while (open.length > 0 && iterations++ < 6000) {
    // pick lowest fScore (linear scan is fine for these grid sizes)
    let bestI = 0;
    for (let i = 1; i < open.length; i++) if (fScore[open[i]] < fScore[open[bestI]]) bestI = i;
    const current = open.splice(bestI, 1)[0];
    if (current === goalIdx) break;
    if (closed[current]) continue;
    closed[current] = 1;
    const cc = current % g.cols;
    const cr = (current / g.cols) | 0;
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (dc === 0 && dr === 0) continue;
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
        const ni = nr * g.cols + nc;
        if (g.blocked[ni] || closed[ni]) continue;
        // prevent cutting corners diagonally
        if (dc !== 0 && dr !== 0) {
          if (g.blocked[cr * g.cols + nc] || g.blocked[nr * g.cols + cc]) continue;
        }
        const step = dc !== 0 && dr !== 0 ? 1.4142 : 1;
        const tentative = gScore[current] + step;
        if (tentative < gScore[ni]) {
          came[ni] = current;
          gScore[ni] = tentative;
          fScore[ni] = tentative + heuristic(ni);
          open.push(ni);
        }
      }
    }
  }

  if (came[goalIdx] === -1) return [target];
  const cells: number[] = [];
  let cur = goalIdx;
  let guard = 0;
  while (cur !== -1 && guard++ < n) {
    cells.push(cur);
    if (cur === startIdx) break;
    cur = came[cur];
  }
  cells.reverse();
  const points: Vec3[] = cells.map((idx) => {
    const c = idx % g.cols;
    const r = (idx / g.cols) | 0;
    return [g.minX + (c + 0.5) * g.cell, 0, g.minZ + (r + 0.5) * g.cell];
  });
  points[points.length - 1] = target;

  // string-pull smoothing: skip waypoints when direct line of sight is walkable
  const smoothed: Vec3[] = [];
  let anchor = 0;
  while (anchor < points.length - 1) {
    let far = points.length - 1;
    while (far > anchor + 1 && !lineWalkable(g, points[anchor], points[far])) far--;
    smoothed.push(points[far]);
    anchor = far;
  }
  return smoothed.length ? smoothed : [target];
}

function lineWalkable(g: Grid, a: Vec3, b: Vec3): boolean {
  const dist = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const steps = Math.max(1, Math.ceil(dist / (g.cell * 0.5)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    const [c, r] = toCell(g, x, z);
    if (g.blocked[r * g.cols + c]) return false;
    // also check adjacency to avoid cutting through colliders narrower than a cell
    const wx = g.minX + (c + 0.5) * g.cell;
    const wz = g.minZ + (r + 0.5) * g.cell;
    if (Math.abs(wx - x) > g.cell * 0.5 || Math.abs(wz - z) > g.cell * 0.5) return false;
  }
  return true;
}

export function clearNavCache(sceneId?: string) {
  if (sceneId) gridCache.delete(sceneId);
  else gridCache.clear();
}
