/* ------------------------------------------------------------------ *
 *  The map layout: what is on the network (lib/transit.ts says where).
 *
 *  Work is grouped into modes (Metro is design, Rail is engineering, and
 *  so on), each with one or more lines. A project that belongs to more than
 *  one line is an interchange: list its id on every line it belongs to and
 *  the lines will meet there. The four key projects are the big
 *  interchanges beside the middle of the map.
 *
 *  Lines are laid out by hand in lib/transit.ts, so which ids can be shared
 *  between which lines is decided there (see `NODES`). To move a plain
 *  project, just move its id within a line or to another line's list.
 *
 *  Monochrome like the rest of the site, so lines are told apart by how
 *  they are drawn (see `LineStyle`), not by colour.
 *
 *  Work that no line lists still appears: it is added to the end of the
 *  last line below, so a new card never goes missing from the map.
 * ------------------------------------------------------------------ */

import { work } from "./work";

export type LineStyle = "solid" | "outline" | "grey" | "ticks" | "dashdot" | "dashed" | "dotted" | "thin" | "thindash" | "thingrey";
export type ModeId = "metro" | "rail" | "tram" | "ferry";

export type TransitMode = { id: ModeId; name: string; means: string };

export type TransitLine = {
  id: string;
  mode: ModeId;
  code: string;
  name: string;
  style: LineStyle;
  // In order along the line, starting from the end the line is laid out from.
  items: string[];
};

export const MODES: TransitMode[] = [
  { id: "metro", name: "Metro", means: "Design" },
  { id: "rail", name: "Rail", means: "Engineering" },
  { id: "tram", name: "Tram", means: "Light & projection" },
  { id: "ferry", name: "Ferry", means: "Media & print" },
];

// Key projects.
const SNAKE = "esp32-led-snake";
const PLANET = "planet-under-pressure";
const BLADE = "blade-design-system";
const HEART = "heart-doll";

const LINES: TransitLine[] = [
  // ---- Metro: design -------------------------------------------------------
  {
    id: "M1",
    mode: "metro",
    code: "M1",
    name: "Systems",
    style: "solid",
    items: [BLADE, "keyscout", "token-visualiser", "healthicons", "pattern-creator"],
  },
  {
    id: "M2",
    mode: "metro",
    code: "M2",
    name: "Product & UI",
    style: "outline",
    items: [BLADE, "ingo-mmt", "ingo-mmt-location", "ingo-mmt-directions", "stratosplash", "mystic-designs"],
  },
  {
    id: "M3",
    mode: "metro",
    code: "M3",
    name: "Physical",
    style: "grey",
    items: ["light-painting", "midi-controller", "projection-car", PLANET, HEART, "cad", "pen-plotter"],
  },

  // ---- Rail: engineering ---------------------------------------------------
  {
    id: "R1",
    mode: "rail",
    code: "R1",
    name: "Code & web",
    style: "ticks",
    items: [
      "language-of-gen-z",
      "mapbox",
      "framer-components",
      "pixel-art-generator",
      "claude-video",
      "lenscribe",
      "project-explorer",
      SNAKE,
      BLADE,
      "scenic-seats",
      "toefl-practice",
      "ascii-plots",
      "middventory",
      "site-hero",
    ],
  },
  {
    id: "R2",
    mode: "rail",
    code: "R2",
    name: "Electronics",
    style: "dashdot",
    items: [HEART, "led-matrix", "gesture-bloom", "light-plot"],
  },

  // ---- Tram: light & projection --------------------------------------------
  {
    id: "T1",
    mode: "tram",
    code: "T1",
    name: "Light & LEDs",
    style: "dashed",
    items: [
      SNAKE,
      "audio-reactive",
      "led-mapping",
      "lightscape-plants",
      "live-camera-led",
      "oled-art",
      "uv-maze",
      "pixel-art-generator",
      "lightscape-steal",
      "oled-hej",
      "light-painting",
    ],
  },
  {
    id: "T2",
    mode: "tram",
    code: "T2",
    name: "Projection",
    style: "dotted",
    items: [PLANET, "projection-mapping", "conclave", "projection-ttt", "coral-dreams"],
  },

  // ---- Ferry: media & print ------------------------------------------------
  {
    id: "F1",
    mode: "ferry",
    code: "F1",
    name: "Generative",
    style: "thin",
    items: [PLANET, "shader", "shader-bands", "force-field", "photo-td"],
  },
  {
    id: "F2",
    mode: "ferry",
    code: "F2",
    name: "Print & plot",
    style: "thindash",
    items: ["pattern-creator", "stratosplash", "ascii-plots", "typography", "data-art", "pen-plotter", "light-plot"],
  },
  {
    id: "F3",
    mode: "ferry",
    code: "F3",
    name: "Film & sound",
    style: "thingrey",
    items: [
      "live-camera-led",
      "claude-video",
      "not-my-hometown",
      "sonic-signature",
      "generative-music",
      "midi-controller",
      "coral-dreams",
      "photo-td",
    ],
  },
];

// Ids of work that exist, so a typo or a removed card above can't leave a ghost station.
const known = new Set(work.map((w) => w.id));

export const TRANSIT_LINES: TransitLine[] = LINES.map((l) => ({ ...l, items: l.items.filter((id) => known.has(id)) }));

{
  const listed = new Set(TRANSIT_LINES.flatMap((l) => l.items));
  const last = TRANSIT_LINES.find((l) => l.id === "R1") ?? TRANSIT_LINES[0];
  for (const id of known) if (!listed.has(id)) last.items.push(id);
}
