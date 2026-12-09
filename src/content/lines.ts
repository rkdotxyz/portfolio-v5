/* ------------------------------------------------------------------ *
 *  The map layout: every side project and exploration is a station on
 *  one of these lines; the four key projects sit at the centre, inside
 *  the ring, where every line starts.
 *
 *  A line's `items` run outward from the centre, so put the stations you
 *  want seen first near the start. `port` is where the line leaves the
 *  ring (a compass point), `bend` which way it kinks on the way out.
 *  Monochrome like the rest of the site, so lines differ by how they are
 *  drawn (see `LineStyle`), not by colour.
 *
 *  Work that no line lists still appears: it is added to the shortest
 *  line, so a new card never goes missing from the map.
 * ------------------------------------------------------------------ */

import { work } from "./work";

export type LineStyle = "outline" | "dashed" | "dotted" | "ticks" | "dashdot" | "grey" | "thin";
export type Port = "nw" | "ne" | "e" | "se" | "s" | "sw" | "w" | "n";

export type TransitLine = {
  id: string;
  code: string;
  name: string;
  style: LineStyle;
  port: Port;
  bend: 1 | -1;
  items: string[];
};

const LINES: TransitLine[] = [
  {
    id: "light",
    code: "A",
    name: "Light & LEDs",
    style: "outline",
    port: "nw",
    bend: -1,
    items: ["audio-reactive", "led-mapping", "live-camera-led", "light-painting", "led-matrix", "oled-art", "oled-hej"],
  },
  {
    id: "web",
    code: "B",
    name: "Web & data",
    style: "dashed",
    port: "ne",
    bend: 1,
    items: [
      "scenic-seats",
      "language-of-gen-z",
      "mapbox",
      "middventory",
      "stratosplash",
      "data-art",
      "framer-components",
      "site-hero",
    ],
  },
  {
    id: "ai",
    code: "C",
    name: "AI, film & more",
    style: "grey",
    port: "e",
    bend: -1,
    items: ["claude-video", "lenscribe", "toefl-practice", "not-my-hometown", "mystic-designs", "cad"],
  },
  {
    id: "projection",
    code: "D",
    name: "Projection & installations",
    style: "dotted",
    port: "se",
    bend: 1,
    items: [
      "conclave",
      "projection-mapping",
      "coral-dreams",
      "projection-car",
      "gesture-bloom",
      "projection-ttt",
      "midi-controller",
    ],
  },
  {
    id: "plotter",
    code: "E",
    name: "Pen plotter",
    style: "ticks",
    port: "s",
    bend: -1,
    items: ["pen-plotter", "light-plot", "uv-maze", "ascii-plots", "lightscape-plants", "lightscape-steal"],
  },
  {
    id: "systems",
    code: "F",
    name: "Design systems & tools",
    style: "dashdot",
    port: "sw",
    bend: -1,
    items: [
      "pattern-creator",
      "token-visualiser",
      "keyscout",
      "healthicons",
      "project-explorer",
      "ingo-mmt",
      "ingo-mmt-directions",
      "ingo-mmt-location",
    ],
  },
  {
    id: "generative",
    code: "G",
    name: "Shaders & generative",
    style: "thin",
    port: "w",
    bend: 1,
    items: ["shader", "shader-bands", "force-field", "pixel-art-generator", "sonic-signature", "photo-td", "typography", "generative-music"],
  },
];

// Ids of work that exist, so a typo or a removed card above can't leave a ghost station.
const known = new Set(work.filter((w) => w.category !== "key-project").map((w) => w.id));

export const TRANSIT_LINES: TransitLine[] = LINES.map((l) => ({ ...l, items: l.items.filter((id) => known.has(id)) }));

{
  const listed = new Set(TRANSIT_LINES.flatMap((l) => l.items));
  for (const id of known) {
    if (listed.has(id)) continue;
    const shortest = TRANSIT_LINES.reduce((a, b) => (b.items.length < a.items.length ? b : a));
    shortest.items.push(id);
  }
}
