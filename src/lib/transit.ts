/* ------------------------------------------------------------------ *
 *  Geometry for the map layout (content/lines.ts says what is on it).
 *
 *  A ring runs round the four key projects, with a station beside each.
 *  Every line leaves the ring at a compass point (a "port"), runs
 *  outward, kinks once at 45° and carries on, in the usual octilinear
 *  style of a transit map: only horizontals, verticals and diagonals.
 *  Stations sit at an even spacing along the line, clear of the kinks.
 *  All in world px, centred on the key projects like the other layouts.
 * ------------------------------------------------------------------ */

import { cardHeight } from "@/components/work-card";
import { TRANSIT_LINES, type LineStyle, type Port } from "@/content/lines";
import { widthOf, work } from "@/content/work";

export type Point = { x: number; y: number };

export type MapStation = {
  id: string;
  x: number;
  y: number;
  // Unit vector from the station toward where its label sits.
  label: Point;
};

export type MapLine = {
  id: string;
  code: string;
  name: string;
  style: LineStyle;
  d: string;
  length: number;
  port: Point;
  end: Point;
  endLabel: Point;
  stations: MapStation[];
  // The box round the whole line, for framing it.
  bounds: { x: number; y: number; w: number; h: number };
};

const SPACING = 124; // between stations along a line
const BEND_RADIUS = 30;
const RING_RADIUS = 46;
const D = Math.SQRT1_2;
// Directions in screen space, clockwise from east.
const DIRS: Point[] = [
  { x: 1, y: 0 },
  { x: D, y: D },
  { x: 0, y: 1 },
  { x: -D, y: D },
  { x: -1, y: 0 },
  { x: -D, y: -D },
  { x: 0, y: -1 },
  { x: D, y: -D },
];
const PORT_DIR: Record<Port, number> = { e: 0, se: 1, s: 2, sw: 3, w: 4, nw: 5, n: 6, ne: 7 };

const add = (a: Point, b: Point, k = 1): Point => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const round = (n: number) => Math.round(n * 10) / 10;

// The key projects' box, then the ring round it with room for their tags.
const keys = work.filter((w) => w.category === "key-project");
const rects = keys.map((w) => ({ id: w.id, x: w.x ?? 0, y: w.y ?? 0, w: widthOf(w), h: cardHeight(w, widthOf(w)) }));
const minX = Math.min(...rects.map((r) => r.x));
const maxX = Math.max(...rects.map((r) => r.x + r.w));
const minY = Math.min(...rects.map((r) => r.y));
const maxY = Math.max(...rects.map((r) => r.y + r.h));

export const RING = { x0: minX - 64, x1: maxX + 64, y0: minY - 66, y1: maxY + 46 };
const cx = (RING.x0 + RING.x1) / 2;
const cy = (RING.y0 + RING.y1) / 2;
export const RING_CENTER: Point = { x: cx, y: cy };
export const RING_SIZE = { w: RING.x1 - RING.x0, h: RING.y1 - RING.y0 };

export const RING_PATH = (() => {
  const { x0, x1, y0, y1 } = RING;
  const r = RING_RADIUS;
  return (
    `M${x0 + r} ${y0}H${x1 - r}Q${x1} ${y0} ${x1} ${y0 + r}V${y1 - r}Q${x1} ${y1} ${x1 - r} ${y1}` +
    `H${x0 + r}Q${x0} ${y1} ${x0} ${y1 - r}V${y0 + r}Q${x0} ${y0} ${x0 + r} ${y0}Z`
  );
})();

// Where a line leaves the ring: the middle of a side, or of a rounded corner.
const q = RING_RADIUS / 4;
const PORTS: Record<Port, Point> = {
  n: { x: cx, y: RING.y0 },
  s: { x: cx, y: RING.y1 },
  e: { x: RING.x1, y: cy },
  w: { x: RING.x0, y: cy },
  ne: { x: RING.x1 - q, y: RING.y0 + q },
  se: { x: RING.x1 - q, y: RING.y1 - q },
  sw: { x: RING.x0 + q, y: RING.y1 - q },
  nw: { x: RING.x0 + q, y: RING.y0 + q },
};

// A station on the ring beside each key project, and the short stub into its card.
export const KEY_STATIONS = rects.map((r) => {
  const left = r.x + r.w / 2 < cx;
  const y = r.y + r.h / 2;
  return {
    id: r.id,
    x: left ? RING.x0 : RING.x1,
    y,
    stub: { x1: left ? RING.x0 : RING.x1, x2: left ? r.x : r.x + r.w, y },
  };
});

// A polyline with its bends rounded off.
function roundedPath(pts: Point[]) {
  let d = `M${round(pts[0].x)} ${round(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [p, c, n] = [pts[i - 1], pts[i], pts[i + 1]];
    const r = Math.min(BEND_RADIUS, dist(p, c) / 2, dist(c, n) / 2);
    const a = add(c, { x: (p.x - c.x) / dist(p, c), y: (p.y - c.y) / dist(p, c) }, r);
    const b = add(c, { x: (n.x - c.x) / dist(c, n), y: (n.y - c.y) / dist(c, n) }, r);
    d += `L${round(a.x)} ${round(a.y)}Q${round(c.x)} ${round(c.y)} ${round(b.x)} ${round(b.y)}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${round(last.x)} ${round(last.y)}`;
}

// The point `at` px along a polyline, and which way the line runs there.
function along(pts: Point[], at: number) {
  let left = at;
  for (let i = 1; i < pts.length; i++) {
    const len = dist(pts[i - 1], pts[i]);
    if (left <= len || i === pts.length - 1) {
      const t = { x: (pts[i].x - pts[i - 1].x) / len, y: (pts[i].y - pts[i - 1].y) / len };
      return { p: add(pts[i - 1], t, left), t };
    }
    left -= len;
  }
  throw new Error("empty line");
}

// Which side of the line a label goes: away from the middle of the map, so
// labels fan outward instead of crowding the ring.
function labelSide(p: Point, t: Point): Point {
  const n1 = { x: -t.y, y: t.x };
  const n2 = { x: t.y, y: -t.x };
  const score = (n: Point) => (p.x - cx) * n.x + (p.y - cy) * n.y;
  const [a, b] = [score(n1), score(n2)];
  if (Math.abs(a - b) < 2) return n1.x >= n2.x ? n1 : n2;
  return a > b ? n1 : n2;
}

export const MAP_LINES: MapLine[] = TRANSIT_LINES.map((line) => {
  const n = line.items.length;
  const k = PORT_DIR[line.port];
  const out = DIRS[k];
  const kink = DIRS[(k + line.bend + 8) % 8];

  // Out for 2.5 spacings, 45° for 2, then back to the outward direction.
  // The kinks fall half a spacing from the nearest stations.
  const a = 2.5 * SPACING;
  const b = 2 * SPACING;
  const c = Math.max(SPACING, (n + 0.45) * SPACING - a - b);
  const start = PORTS[line.port];
  const p1 = add(start, out, a);
  const p2 = add(p1, kink, b);
  const p3 = add(p2, out, c);
  const pts = [start, p1, p2, p3];

  const stations = line.items.map((id, i) => {
    const { p, t } = along(pts, (i + 1) * SPACING);
    return { id, x: round(p.x), y: round(p.y), label: labelSide(p, t) };
  });

  const all = [start, p3, ...stations];
  const [x0, x1] = [Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x))];
  const [y0, y1] = [Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y))];

  return {
    id: line.id,
    code: line.code,
    name: line.name,
    style: line.style,
    d: roundedPath(pts),
    length: dist(pts[0], pts[1]) + dist(pts[1], pts[2]) + dist(pts[2], pts[3]),
    port: start,
    end: p3,
    endLabel: out,
    stations,
    bounds: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
  };
});

export const STATION_AT: Record<string, MapStation> = Object.fromEntries(
  MAP_LINES.flatMap((l) => l.stations.map((s) => [s.id, s])),
);
export const LINE_OF: Record<string, string> = Object.fromEntries(
  MAP_LINES.flatMap((l) => l.stations.map((s) => [s.id, l.id])),
);
