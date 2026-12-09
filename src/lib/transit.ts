/* ------------------------------------------------------------------ *
 *  Geometry for the map layout (content/lines.ts says what is on it).
 *
 *  The four key projects sit at the centre as cards, between two trunk
 *  lines that run down their outer sides: R1 on the west, M3 on the east,
 *  each calling at the two key projects beside it. Two orbital lines, F3
 *  across the north and F2 across the south, cross both trunks. The other
 *  lines leave the key stations at 45° and run out to meet the orbitals,
 *  so every line crosses others at shared stations, as on a real transit
 *  map: only horizontals, verticals and 45° diagonals, with rounded bends.
 *
 *  Interchange stations sit at fixed points (`NODES`); the plain stations of
 *  each line are spread evenly between the interchanges on either side of
 *  them, or at a fixed spacing beyond the last one. World px, centred on
 *  the key projects like the other layouts.
 * ------------------------------------------------------------------ */

import { cardHeight } from "@/components/work-card";
import { MODES, TRANSIT_LINES, type LineStyle, type ModeId } from "@/content/lines";
import { widthOf, work } from "@/content/work";

export type Point = { x: number; y: number };

export type MapStation = {
  id: string;
  x: number;
  y: number;
  // Which way its label sits, each of -1, 0 or 1, and how far off.
  label: Point;
  labelGap: number;
  // Every line that calls here; more than one makes it an interchange.
  lines: string[];
};

export type MapLine = {
  id: string;
  mode: ModeId;
  code: string;
  name: string;
  style: LineStyle;
  d: string;
  stations: MapStation[];
  // Both ends: where the line stops, and which way it points there.
  ends: { p: Point; dir: Point; atKey: boolean }[];
  // Index of the end farthest from the middle, which carries the line's name.
  far: number;
  // How many stops it has, key projects included.
  count: number;
  // The box round the whole line, for framing it.
  bounds: { x: number; y: number; w: number; h: number };
};

export type MapKeyStation = { id: string; x: number; y: number; stub: { x1: number; x2: number; y: number }; lines: string[] };

const SPACING = 130; // beyond the last interchange of a line
const PAD = 90; // line left running past its last station
const BEND_RADIUS = 34;
const D = Math.SQRT1_2;

const add = (a: Point, b: Point, k = 1): Point => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const round = (n: number) => Math.round(n * 10) / 10;
const unit = (a: Point, b: Point): Point => {
  const d = dist(a, b) || 1;
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
};

// ---------------------------------------------------------------------------
// The key projects, and the box round them.
// ---------------------------------------------------------------------------
const keys = work.filter((w) => w.category === "key-project");
const rects = keys.map((w) => ({ id: w.id, x: w.x ?? 0, y: w.y ?? 0, w: widthOf(w), h: cardHeight(w, widthOf(w)) }));
const minX = Math.min(...rects.map((r) => r.x));
const maxX = Math.max(...rects.map((r) => r.x + r.w));
const minY = Math.min(...rects.map((r) => r.y));
const maxY = Math.max(...rects.map((r) => r.y + r.h));
const cx = (minX + maxX) / 2;
const cy = (minY + maxY) / 2;

const TRUNK = (maxX - minX) / 2 + 56; // trunk lines, from the middle
const NORTH = minY - 250; // the orbital lines
const SOUTH = maxY + 250;
const ARC = NORTH - 150; // Light & LEDs loops over the top, above the north orbital

export const CORE_CENTER: Point = { x: cx, y: cy };
// What the opening view frames: the key projects, both trunks and the first
// stations of every line leaving them.
export const CORE_SIZE = { w: 2 * TRUNK + 260, h: maxY - minY + 330 };

const KEY_POINT: Record<string, Point> = {};
export const KEY_STATIONS: MapKeyStation[] = rects.map((r) => {
  const left = r.x + r.w / 2 < cx;
  const y = round(r.y + r.h / 2);
  const x = left ? cx - TRUNK : cx + TRUNK;
  KEY_POINT[r.id] = { x, y };
  return {
    id: r.id,
    x,
    y,
    stub: { x1: x, x2: left ? r.x : r.x + r.w, y },
    lines: TRANSIT_LINES.filter((l) => l.items.includes(r.id)).map((l) => l.id),
  };
});

// ---------------------------------------------------------------------------
// Where the lines go. Each line is a hand-laid route through its interchanges.
// ---------------------------------------------------------------------------
const SNAKE = KEY_POINT["esp32-led-snake"];
const PLANET = KEY_POINT["planet-under-pressure"];
const BLADE = KEY_POINT["blade-design-system"];
const HEART = KEY_POINT["heart-doll"];

const pt = (x: number, y: number): Point => ({ x: round(x), y: round(y) });
const FORK = 160; // first leg of a line that shares a key station with another

// Interchanges between lines that aren't at a key station.
const NODES: Record<string, Point> = {
  // Where the trunks meet the orbitals.
  "claude-video": pt(cx - TRUNK, NORTH),
  "ascii-plots": pt(cx - TRUNK, SOUTH),
  "midi-controller": pt(cx + TRUNK, NORTH),
  "light-painting": pt(cx + TRUNK, ARC),
  "pixel-art-generator": pt(cx - TRUNK, ARC),
  "pen-plotter": pt(cx + TRUNK, SOUTH),
  // Where the lines out of the key stations meet the orbitals.
  "live-camera-led": pt(SNAKE.x - (SNAKE.y - NORTH), NORTH),
  "coral-dreams": pt(PLANET.x + (PLANET.y - NORTH), NORTH),
  "photo-td": pt(PLANET.x + FORK + (PLANET.y - NORTH), NORTH),
  "stratosplash": pt(BLADE.x - (SOUTH - BLADE.y), SOUTH),
  "pattern-creator": pt(BLADE.x - FORK - (SOUTH - BLADE.y), SOUTH),
  "light-plot": pt(HEART.x + (SOUTH - HEART.y), SOUTH),
  ...KEY_POINT,
};

type Move = [dir: "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw", length: number];
const DIR: Record<Move[0], Point> = {
  n: { x: 0, y: -1 },
  ne: { x: D, y: -D },
  e: { x: 1, y: 0 },
  se: { x: D, y: D },
  s: { x: 0, y: 1 },
  sw: { x: -D, y: D },
  w: { x: -1, y: 0 },
  nw: { x: -D, y: -D },
};

type Route = {
  // The core of the line, from its first interchange to its last.
  pts: Point[];
  // Whether to run on past the first/last interchange (not into the key cards).
  head?: boolean;
  tail?: boolean;
  // A bend to finish the line off with, beyond its last station.
  headEnd?: Move;
  tailEnd?: Move;
};

const ROUTES: Record<string, Route> = {
  // Trunks.
  R1: { pts: [NODES["pixel-art-generator"], NODES["ascii-plots"]] },
  M3: { pts: [NODES["light-painting"], NODES["pen-plotter"]] },
  // Orbitals.
  F3: { pts: [NODES["live-camera-led"], NODES["photo-td"]], headEnd: ["sw", 150], tailEnd: ["se", 150] },
  F2: { pts: [NODES["pattern-creator"], NODES["light-plot"]], tailEnd: ["ne", 150] },
  // Out of the key stations.
  // Out of the LED Snake, across the north orbital, then over the top to meet M3.
  T1: {
    pts: [
      SNAKE,
      NODES["live-camera-led"],
      pt(NODES["live-camera-led"].x - (NORTH - ARC), ARC),
      NODES["pixel-art-generator"],
      NODES["light-painting"],
    ],
    head: false,
    tail: false,
  },
  M1: { pts: [BLADE, pt(BLADE.x - FORK, BLADE.y), NODES["pattern-creator"]], head: false },
  M2: { pts: [BLADE, NODES["stratosplash"]], head: false },
  F1: { pts: [PLANET, pt(PLANET.x + FORK, PLANET.y), NODES["photo-td"]], head: false },
  T2: { pts: [PLANET, NODES["coral-dreams"]], head: false },
  R2: { pts: [HEART, NODES["light-plot"]], head: false },
};

// ---------------------------------------------------------------------------
// Polyline helpers.
// ---------------------------------------------------------------------------
function lengthOf(pts: Point[]) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1], pts[i]);
  return s;
}

// The point `at` px along a polyline.
function along(pts: Point[], at: number) {
  let left = at;
  for (let i = 1; i < pts.length; i++) {
    const len = dist(pts[i - 1], pts[i]);
    if (left <= len || i === pts.length - 1) return add(pts[i - 1], unit(pts[i - 1], pts[i]), left);
    left -= len;
  }
  throw new Error("empty line");
}

// How far along a polyline the point nearest `p` is, and how far off it.
function project(pts: Point[], p: Point) {
  let best = { s: 0, d: Infinity };
  let base = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const len = dist(a, b);
    const u = unit(a, b);
    const t = Math.min(Math.max((p.x - a.x) * u.x + (p.y - a.y) * u.y, 0), len);
    const d = dist(add(a, u, t), p);
    if (d < best.d) best = { s: base + t, d };
    base += len;
  }
  return best;
}

// A polyline with its bends rounded off.
function roundedPath(pts: Point[]) {
  let d = `M${round(pts[0].x)} ${round(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [p, c, n] = [pts[i - 1], pts[i], pts[i + 1]];
    const r = Math.min(BEND_RADIUS, dist(p, c) / 2, dist(c, n) / 2);
    const a = add(c, unit(c, p), r);
    const b = add(c, unit(c, n), r);
    d += `L${round(a.x)} ${round(a.y)}Q${round(c.x)} ${round(c.y)} ${round(b.x)} ${round(b.y)}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${round(last.x)} ${round(last.y)}`;
}

// ---------------------------------------------------------------------------
// Lay each line out: route, then stations along it.
// ---------------------------------------------------------------------------
const workById = new Map(work.map((w) => [w.id, w]));

type Placed = { id: string; p: Point };
type Laid = { line: (typeof TRANSIT_LINES)[number]; pts: Point[]; placed: Placed[] };

function lay(line: (typeof TRANSIT_LINES)[number]): Laid {
  const route = ROUTES[line.id];
  if (!route) throw new Error(`No route for line ${line.id}`);
  const { items } = line;
  const nodeIdx = items.map((id, i) => (NODES[id] ? i : -1)).filter((i) => i >= 0);
  if (nodeIdx.length < 2) throw new Error(`Line ${line.id} needs at least two interchanges`);
  const [i0, i1] = [nodeIdx[0], nodeIdx[nodeIdx.length - 1]];
  const heads = i0;
  const tails = items.length - 1 - i1;

  // Run the core on past its first and last interchange for the stations out there.
  let pts = route.pts;
  const extra = (head: boolean) => {
    const n = head ? heads : tails;
    const want = head ? route.head !== false : route.tail !== false;
    return n > 0 ? n * SPACING + PAD : want ? PAD : 0;
  };
  const [lh, lt] = [extra(true), extra(false)];
  if (lh > 0) pts = [add(pts[0], unit(pts[1], pts[0]), lh), ...pts];
  if (lt > 0) pts = [...pts, add(pts[pts.length - 1], unit(pts[pts.length - 2], pts[pts.length - 1]), lt)];
  if (route.headEnd) {
    const [d, k] = route.headEnd;
    pts = [add(pts[0], DIR[d], k), ...pts];
  }
  if (route.tailEnd) {
    const [d, k] = route.tailEnd;
    pts = [...pts, add(pts[pts.length - 1], DIR[d], k)];
  }

  // Arc length of each interchange along the finished line.
  const sOf = (i: number) => {
    const { s, d } = project(pts, NODES[items[i]]);
    if (process.env.NODE_ENV !== "production" && d > 1.5) {
      console.warn(`[transit] ${items[i]} is ${d.toFixed(1)}px off line ${line.id}`);
    }
    return s;
  };
  const at: number[] = new Array(items.length);
  for (const i of nodeIdx) at[i] = sOf(i);
  // Plain stations: even between interchanges, at a fixed spacing outside them.
  for (let k = 1; k < nodeIdx.length; k++) {
    const [a, b] = [nodeIdx[k - 1], nodeIdx[k]];
    for (let i = a + 1; i < b; i++) at[i] = at[a] + ((at[b] - at[a]) * (i - a)) / (b - a);
  }
  for (let i = i0 - 1; i >= 0; i--) at[i] = at[i + 1] - SPACING;
  for (let i = i1 + 1; i < items.length; i++) at[i] = at[i - 1] + SPACING;

  return { line, pts, placed: items.map((id, i) => ({ id, p: i in at ? along(pts, at[i]) : NODES[id] })) };
}

const laid = TRANSIT_LINES.map(lay);

// Every line a project is on.
export const LINES_OF: Record<string, string[]> = {};
for (const l of TRANSIT_LINES) for (const id of l.items) (LINES_OF[id] ??= []).push(l.id);

// ---------------------------------------------------------------------------
// Labels: for each station, the side its name goes on, away from the lines,
// the cards and the other labels.
// ---------------------------------------------------------------------------
type Box = { x0: number; y0: number; x1: number; y1: number };
const LABEL_GAP = 15;
const PILL_VIEW = 0.65; // the zoom the pills' room is reckoned at
const hit = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const grow = (b: Box, k: number): Box => ({ x0: b.x0 - k, y0: b.y0 - k, x1: b.x1 + k, y1: b.y1 + k });

// How big a label comes out: mono caps, wrapped at 120px.
function labelSize(id: string) {
  const title = workById.get(id)?.title ?? id;
  const w = Math.min(title.length * 9, 120);
  const rows = Math.ceil((title.length * 9) / 120);
  const codes = (LINES_OF[id]?.length ?? 0) > 1 ? 15 : 0;
  return { w, h: rows * 16 + codes };
}

// Eight sides, near or a little further off.
const SIDES: { dir: Point; cost: number }[] = [
  { dir: { x: 1, y: 0 }, cost: 0 },
  { dir: { x: -1, y: 0 }, cost: 0 },
  { dir: { x: 0, y: -1 }, cost: 2 },
  { dir: { x: 0, y: 1 }, cost: 2 },
  { dir: { x: 1, y: -1 }, cost: 3 },
  { dir: { x: 1, y: 1 }, cost: 3 },
  { dir: { x: -1, y: -1 }, cost: 3 },
  { dir: { x: -1, y: 1 }, cost: 3 },
];
const GAPS = [
  { gap: LABEL_GAP, cost: 0 },
  { gap: LABEL_GAP + 14, cost: 4 },
];

function placeLabels(stationPts: Map<string, Point>) {
  // The lines, as dots every few px, to test labels against.
  const dots: Point[] = [];
  for (const { pts } of laid) {
    const total = lengthOf(pts);
    for (let s = 0; s <= total; s += 6) dots.push(along(pts, s));
  }
  const cards: Box = { x0: minX - 8, y0: minY - 8, x1: maxX + 8, y1: maxY + 8 };
  const taken: Box[] = [];
  const out = new Map<string, { dir: Point; gap: number }>();

  // The names hung off the ends of lines stay one size on screen, so they
  // take more room the further out you are; allow for a fairly distant view.
  for (const { line, pts } of laid) {
    const ends = [
      { p: pts[0], dir: unit(pts[1], pts[0]) },
      { p: pts[pts.length - 1], dir: unit(pts[pts.length - 2], pts[pts.length - 1]) },
    ];
    const far = dist(ends[0].p, CORE_CENTER) >= dist(ends[1].p, CORE_CENTER) ? 0 : 1;
    ends.forEach((e, i) => {
      if (Object.values(KEY_POINT).some((k) => dist(k, e.p) < 2)) return;
      const text = i === far ? `${line.code} · ${line.name}` : line.code;
      const w = (text.length * 6.7 + 16) / PILL_VIEW;
      const h = 24 / PILL_VIEW;
      const g = (i === far ? 16 : 12) / PILL_VIEW;
      const left = e.p.x + e.dir.x * g + (e.dir.x > 0.3 ? 0 : e.dir.x < -0.3 ? -w : -w / 2);
      const top = e.p.y + e.dir.y * g + (e.dir.y > 0.3 ? 0 : e.dir.y < -0.3 ? -h : -h / 2);
      taken.push({ x0: left, y0: top, x1: left + w, y1: top + h });
    });
  }

  const boxFor = (p: Point, dir: Point, gap: number, w: number, h: number): Box => {
    const x0 = dir.x > 0 ? p.x + gap : dir.x < 0 ? p.x - gap - w : p.x - w / 2;
    const y0 = dir.y > 0 ? p.y + gap : dir.y < 0 ? p.y - gap - h : p.y - h / 2;
    return { x0, y0, x1: x0 + w, y1: y0 + h };
  };

  // Interchanges first, they have the least room.
  const order = [...stationPts.keys()].sort((a, b) => (LINES_OF[b]?.length ?? 0) - (LINES_OF[a]?.length ?? 0));
  for (const id of order) {
    const p = stationPts.get(id)!;
    const { w, h } = labelSize(id);
    let best = { dir: SIDES[0].dir, gap: LABEL_GAP, score: Infinity };
    for (const g of GAPS) {
      for (const c of SIDES) {
        const box = boxFor(p, c.dir, g.gap, w, h);
        const padded = grow(box, 6);
        let score = c.cost + g.cost;
        // Away from the middle, so labels fan outward.
        score += ((cx - p.x) * c.dir.x + (cy - p.y) * c.dir.y) / 400;
        if (hit(padded, cards)) score += 1000;
        for (const t of taken) if (hit(padded, t)) score += 800;
        for (const d of dots) {
          if (d.x > padded.x0 && d.x < padded.x1 && d.y > padded.y0 && d.y < padded.y1) score += 40;
        }
        for (const [other, q] of stationPts) {
          if (other !== id && q.x > padded.x0 - 10 && q.x < padded.x1 + 10 && q.y > padded.y0 - 10 && q.y < padded.y1 + 10) score += 600;
        }
        if (score < best.score) best = { dir: c.dir, gap: g.gap, score };
      }
    }
    taken.push(boxFor(p, best.dir, best.gap, w, h));
    out.set(id, { dir: best.dir, gap: best.gap });
  }
  return out;
}

// One station per project, however many lines it is on.
const stationPts = new Map<string, Point>();
for (const { placed } of laid) {
  for (const { id, p } of placed) {
    if (!KEY_POINT[id] && !stationPts.has(id)) stationPts.set(id, pt(p.x, p.y));
  }
}
const labelDirs = placeLabels(stationPts);

export const STATION_AT: Record<string, MapStation> = {};
for (const [id, p] of stationPts) {
  const { dir, gap } = labelDirs.get(id)!;
  STATION_AT[id] = { id, x: p.x, y: p.y, label: dir, labelGap: gap, lines: LINES_OF[id] ?? [] };
}

export const MAP_LINES: MapLine[] = laid.map(({ line, pts, placed }) => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const first = pts[0];
  const last = pts[pts.length - 1];
  const ends = [
    { p: first, dir: unit(pts[1], first) },
    { p: last, dir: unit(pts[pts.length - 2], last) },
  ].map((e) => ({ ...e, atKey: Object.values(KEY_POINT).some((k) => dist(k, e.p) < 2) }));
  const far = dist(first, CORE_CENTER) >= dist(last, CORE_CENTER) ? 0 : 1;
  return {
    id: line.id,
    mode: line.mode,
    code: line.code,
    name: line.name,
    style: line.style,
    d: roundedPath(pts),
    stations: placed.filter((s) => STATION_AT[s.id]).map((s) => STATION_AT[s.id]),
    ends,
    far,
    count: placed.length,
    bounds: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
  };
});

// ---------------------------------------------------------------------------
// Focus: a line's id, or a mode's id, picked in the key.
// ---------------------------------------------------------------------------
export function lineInFocus(line: { id: string; mode: ModeId }, focus: string | null) {
  return !focus || focus === line.id || focus === line.mode;
}

export function stationInFocus(id: string, focus: string | null) {
  if (!focus) return true;
  const lines = LINES_OF[id] ?? [];
  return lines.some((l) => {
    const line = MAP_LINES.find((m) => m.id === l);
    return !!line && lineInFocus(line, focus);
  });
}

// The box round a line, or round every line of a mode.
export function boundsOfFocus(focus: string) {
  const picked = MAP_LINES.filter((l) => lineInFocus(l, focus));
  if (!picked.length) return null;
  const x0 = Math.min(...picked.map((l) => l.bounds.x));
  const y0 = Math.min(...picked.map((l) => l.bounds.y));
  const x1 = Math.max(...picked.map((l) => l.bounds.x + l.bounds.w));
  const y1 = Math.max(...picked.map((l) => l.bounds.y + l.bounds.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export { MODES };

// Dev check: lines that cross without a station there, or stations too close together.
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  const segs = laid.map(({ line, pts }) => ({ id: line.id, pts }));
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const a = segs[i].pts;
      const b = segs[j].pts;
      for (let s = 1; s < a.length; s++) {
        for (let t = 1; t < b.length; t++) {
          const x = intersect(a[s - 1], a[s], b[t - 1], b[t]);
          if (!x) continue;
          const shared = [...stationPts.values(), ...Object.values(KEY_POINT)].some((p) => dist(p, x) < 6);
          if (!shared) console.warn(`[transit] ${segs[i].id} crosses ${segs[j].id} at ${round(x.x)},${round(x.y)} with no station`);
        }
      }
    }
  }
  for (const { line, placed } of laid) {
    for (let i = 1; i < placed.length; i++) {
      const gap = dist(placed[i - 1].p, placed[i].p);
      if (gap < 95) console.warn(`[transit] ${line.id}: ${placed[i - 1].id} to ${placed[i].id} only ${Math.round(gap)}px`);
    }
  }
}

function intersect(a: Point, b: Point, c: Point, d: Point): Point | null {
  const r = sub(b, a);
  const s = sub(d, c);
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  if (t < -0.001 || t > 1.001 || u < -0.001 || u > 1.001) return null;
  return add(a, r, t);
}
