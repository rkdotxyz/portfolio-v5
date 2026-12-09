"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { work, type WorkItem } from "@/content/work";
import type { LineStyle } from "@/content/lines";
import { KEY_STATIONS, LINE_OF, MAP_LINES, RING_PATH, type MapLine } from "@/lib/transit";
import { WorkCard, type CalloutDirection } from "./work-card";

const workById = new Map(work.map((w) => [w.id, w]));

// Lines are monochrome like the rest of the site, so each one is told apart by
// how it is drawn: solid, double, dashed, dotted, sleepers and so on.
function Stroke({ d, style, width = 1 }: { d: string; style: LineStyle | "ring"; width?: number }) {
  const fg = "var(--foreground)";
  const bg = "var(--background)";
  const p = { d, fill: "none", strokeLinejoin: "round" as const };
  const w = (n: number) => n * width;
  switch (style) {
    case "ring":
      return <path {...p} stroke={fg} strokeWidth={w(8)} strokeLinecap="round" />;
    case "outline":
      return (
        <>
          <path {...p} stroke={fg} strokeWidth={w(10)} strokeLinecap="round" />
          <path {...p} stroke={bg} strokeWidth={w(4)} strokeLinecap="round" />
        </>
      );
    case "dashed":
      return <path {...p} stroke={fg} strokeWidth={w(5)} strokeDasharray={`${w(16)} ${w(9)}`} />;
    case "dotted":
      return <path {...p} stroke={fg} strokeWidth={w(6)} strokeLinecap="round" strokeDasharray={`0 ${w(13)}`} />;
    case "ticks":
      return (
        <>
          <path {...p} stroke={fg} strokeWidth={w(2.5)} strokeLinecap="round" />
          <path {...p} stroke={fg} strokeWidth={w(12)} strokeDasharray={`${w(2)} ${w(11)}`} />
        </>
      );
    case "dashdot":
      return <path {...p} stroke={fg} strokeWidth={w(4)} strokeDasharray={`${w(18)} ${w(7)} ${w(3)} ${w(7)}`} />;
    case "grey":
      return <path {...p} stroke="var(--muted)" strokeWidth={w(6)} strokeLinecap="round" />;
    case "thin":
      return <path {...p} stroke={fg} strokeWidth={w(2.5)} strokeLinecap="round" />;
  }
}

// ---------------------------------------------------------------------------
// The lines themselves, drawn under the key project cards.
// ---------------------------------------------------------------------------
export function MapLines({ focus }: { focus: string | null }) {
  return (
    <svg aria-hidden className="map-in pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1">
      <Stroke d={RING_PATH} style="ring" />

      {MAP_LINES.map((line, i) => (
        <g key={line.id} className={`transition-opacity duration-300 ${focus && focus !== line.id ? "opacity-15" : ""}`}>
          <Stroke d={line.d} style={line.style} />
          {/* A little train shuttling out and back. Not for reduced motion. */}
          <g className="motion-reduce:hidden">
            <rect x={-10} y={-4} width={20} height={8} rx={2} fill="var(--background)" stroke="var(--foreground)" strokeWidth={1.5} />
            <animateMotion
              path={line.d}
              dur={`${((line.length * 2) / 36).toFixed(1)}s`}
              begin={`-${i * 4}s`}
              repeatCount="indefinite"
              rotate="auto"
              calcMode="spline"
              keyPoints="0;1;0"
              keyTimes="0;0.5;1"
              keySplines="0.45 0 0.55 1;0.45 0 0.55 1"
            />
          </g>
        </g>
      ))}

      {/* The ring's own stations, one beside each key project. */}
      {KEY_STATIONS.map((k) => (
        <g key={k.id}>
          <path d={`M${k.stub.x1} ${k.stub.y}H${k.stub.x2}`} stroke="var(--foreground)" strokeWidth={2} />
          <circle cx={k.x} cy={k.y} r={12} fill="var(--background)" stroke="var(--foreground)" strokeWidth={4} />
          <circle cx={k.x} cy={k.y} r={3.5} fill="var(--foreground)" />
        </g>
      ))}

      {/* Where each line leaves the ring, marked with its letter. */}
      {MAP_LINES.map((line) => (
        <g key={line.id} className={`transition-opacity duration-300 ${focus && focus !== line.id ? "opacity-15" : ""}`}>
          <rect x={line.port.x - 11} y={line.port.y - 11} width={22} height={22} rx={5} fill="var(--foreground)" />
          <text
            x={line.port.x}
            y={line.port.y + 0.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--background)"
            fontSize={12}
            fontWeight={700}
            fontFamily="var(--font-geist-mono), monospace"
          >
            {line.code}
          </text>
        </g>
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Stations: one per side project or exploration, each with a label that fans
// outward from the ring. Pointing at one (or tabbing to it) shows its card.
// ---------------------------------------------------------------------------
type View = { x: number; y: number; s: number };

export function MapStations({
  view,
  size,
  focus,
  shown,
  activeId,
  describe,
  onOpen,
  onFocusStation,
  onBlurStation,
}: {
  view: View;
  size: { w: number; h: number };
  focus: string | null;
  shown: ReadonlySet<string>;
  // A station held open by a tap or by keyboard focus.
  activeId: string | null;
  describe: (w: WorkItem) => string;
  onOpen: (id: string) => void;
  onFocusStation: (id: string, x: number, y: number) => void;
  onBlurStation: (id: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  // Labels are too small to read once zoomed well out; the line names take over.
  const labelsOn = view.s >= 0.6;
  // Station dots swell a little when zoomed out, so the network still reads.
  const dotScale = Math.min(Math.max(0.6 / view.s, 1), 2);
  // The line names at each end stay the same size on screen as you zoom.
  const pillScale = Math.min(1 / view.s, 3);

  return (
    <>
      {MAP_LINES.map((line) => (
        <div
          key={`end-${line.id}`}
          aria-hidden
          className={`map-in pointer-events-none absolute z-10 whitespace-nowrap bg-foreground px-2 py-1 font-mono text-[11px] uppercase leading-none tracking-wider text-background transition-opacity duration-300 ${
            focus && focus !== line.id ? "opacity-15" : ""
          }`}
          style={{
            left: line.end.x + line.endLabel.x * 28 * pillScale,
            top: line.end.y + line.endLabel.y * 28 * pillScale,
            transform: `translate(-50%, -50%) scale(${pillScale})`,
          }}
        >
          {line.code} · {line.name}
        </div>
      ))}

      {MAP_LINES.flatMap((line) =>
        line.stations.map((st) => {
          const w = workById.get(st.id);
          if (!w || !shown.has(w.category)) return null;
          const active = hover === st.id || activeId === st.id;
          const dim = focus && focus !== LINE_OF[st.id];
          const sx = view.x + st.x * view.s;
          const sy = view.y + st.y * view.s;
          // Open the card toward the middle of the view, and below the station near the top.
          // A card plus its callout needs ~380px; use whichever side has the room.
          const below = sy < 380 && size.h - sy > sy;
          const callout: CalloutDirection = { x: sx > size.w / 2 ? "left" : "right", y: below ? "down" : "up" };
          const { x: nx, y: ny } = st.label;
          const gap = 15;

          const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpen(st.id);
            }
          };

          return (
            <div
              key={st.id}
              data-work-id={st.id}
              data-active={active}
              tabIndex={0}
              role="button"
              aria-label={describe(w)}
              onKeyDown={onKeyDown}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHover(st.id)}
              onPointerLeave={() => setHover((h) => (h === st.id ? null : h))}
              onFocus={(e) => {
                // Only keyboard focus; a click shouldn't leave the card behind.
                if (e.currentTarget.matches(":focus-visible")) onFocusStation(st.id, st.x, st.y);
              }}
              onBlur={() => onBlurStation(st.id)}
              className={`map-in group absolute outline-none transition-opacity duration-300 ${active ? "z-40" : "hover:z-40"} ${
                w.category === "key-project" || w.url ? "cursor-pointer" : ""
              } ${dim ? "pointer-events-none opacity-15" : ""}`}
              style={{ left: st.x - 15, top: st.y - 15, width: 30, height: 30 }}
            >
              {/* The station: hollow, filling in when pointed at. */}
              <span
                aria-hidden
                style={{ transform: `translate(-50%, -50%) scale(${dotScale})` }}
                className="absolute left-1/2 top-1/2 h-3.5 w-3.5 rounded-full border-[2.5px] border-foreground bg-background transition-[background-color,scale] duration-150 group-hover:scale-125 group-hover:bg-foreground group-focus-visible:scale-125 group-focus-visible:bg-foreground group-data-[active=true]:scale-125 group-data-[active=true]:bg-foreground"
              />
              <span
                aria-hidden
                className={`pointer-events-none absolute left-1/2 top-1/2 w-max max-w-[120px] font-mono text-[12px] uppercase leading-tight tracking-wider transition-opacity duration-200 [text-shadow:0_0_6px_#000,0_0_2px_#000] ${
                  labelsOn || active ? "" : "opacity-0"
                } ${active ? "text-foreground" : "text-muted"} ${nx > 0.4 ? "text-left" : nx < -0.4 ? "text-right" : "text-center"}`}
                style={{
                  transform: `translate(calc(${nx * gap}px - ${((1 - nx) / 2) * 100}%), calc(${ny * gap}px - ${((1 - ny) / 2) * 100}%))`,
                }}
              >
                {w.title}
              </span>

              {active && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute left-1/2"
                  style={{
                    width: 220,
                    [below ? "top" : "bottom"]: `calc(100% + ${6 / view.s}px)`,
                    transform: `translateX(-50%) scale(${1 / view.s})`,
                    transformOrigin: below ? "50% 0" : "50% 100%",
                  }}
                >
                  <WorkCard item={w} active callout={callout} scale={1} />
                </div>
              )}
            </div>
          );
        }),
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// The key: what each line looks like. Pick one to isolate it.
// ---------------------------------------------------------------------------
export function MapLegend({
  open,
  onToggle,
  focus,
  onFocus,
}: {
  open: boolean;
  onToggle: () => void;
  focus: string | null;
  onFocus: (id: string | null) => void;
}) {
  return (
    <div className="absolute left-4 top-4 flex flex-col items-start gap-2 sm:left-6 sm:top-6" onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-expanded={open}
        data-sound={open ? "close" : "open"}
        onClick={onToggle}
        className="flex h-9 items-center gap-2 rounded-full border border-line bg-surface/90 px-3.5 font-mono text-[11px] text-muted backdrop-blur transition-colors hover:text-foreground sm:text-xs"
      >
        <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M1.5 12h4l3-8h5" />
          <circle cx="5.5" cy="12" r="1.4" fill="var(--background)" />
          <circle cx="8.5" cy="4" r="1.4" fill="var(--background)" />
        </svg>
        <span className={focus ? "text-foreground" : ""}>
          {focus ? `Line ${MAP_LINES.find((l) => l.id === focus)?.code}` : "Lines"}
        </span>
      </button>
      {open && (
        <div className="toast-in w-[min(19rem,calc(100vw-2rem))] border border-line bg-surface p-2 shadow-2xl shadow-black">
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted">Pick a line to follow it</p>
            {focus && (
              <button
                type="button"
                onClick={() => onFocus(null)}
                className="font-mono text-[10px] uppercase tracking-wider text-muted hover:text-foreground"
              >
                Show all
              </button>
            )}
          </div>
          <ul className="flex flex-col gap-1">
            <li className="flex items-center gap-3 px-3 py-2 text-sm text-muted">
              <Swatch>
                <Stroke d="M4 8H56" style="ring" width={0.75} />
              </Swatch>
              <span className="flex-1">Key projects</span>
              <span className="font-mono text-[10px] tabular-nums">{String(KEY_STATIONS.length).padStart(2, "0")}</span>
            </li>
            {MAP_LINES.map((line) => (
              <LegendRow key={line.id} line={line} on={focus === line.id} dim={!!focus && focus !== line.id} onPick={() => onFocus(focus === line.id ? null : line.id)} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Swatch({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden width="60" height="16" viewBox="0 0 60 16" className="shrink-0">
      {children}
    </svg>
  );
}

function LegendRow({ line, on, dim, onPick }: { line: MapLine; on: boolean; dim: boolean; onPick: () => void }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={on}
        data-sound={on ? "toggle-off" : "toggle-on"}
        onClick={onPick}
        className={`flex w-full items-center gap-3 border px-3 py-2 text-left text-sm transition-colors ${
          on
            ? "border-foreground text-foreground"
            : `border-transparent hover:border-faint hover:text-foreground ${dim ? "text-muted" : "text-foreground"}`
        }`}
      >
        <Swatch>
          <Stroke d="M4 8H56" style={line.style} width={0.75} />
        </Swatch>
        <span className="flex-1 truncate">
          <span className="mr-2 inline-grid h-4 w-4 place-items-center rounded-[3px] bg-foreground font-mono text-[10px] font-bold leading-none text-background">
            {line.code}
          </span>
          {line.name}
        </span>
        <span className="font-mono text-[10px] tabular-nums text-muted">{String(line.stations.length).padStart(2, "0")}</span>
      </button>
    </li>
  );
}
