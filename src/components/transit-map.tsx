"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { work, type WorkItem } from "@/content/work";
import type { LineStyle } from "@/content/lines";
import { KEY_STATIONS, MAP_LINES, MODES, STATION_AT, lineInFocus, stationInFocus, type MapLine } from "@/lib/transit";
import { WorkCard, type CalloutDirection } from "./work-card";

const workById = new Map(work.map((w) => [w.id, w]));

// Lines are monochrome like the rest of the site, so each one is told apart by
// how it is drawn: solid, hollow, grey, sleepers, dashes, dots and so on.
function Stroke({ d, style, width = 1 }: { d: string; style: LineStyle; width?: number }) {
  const fg = "var(--foreground)";
  const bg = "var(--background)";
  const p = { d, fill: "none", strokeLinejoin: "round" as const };
  const w = (n: number) => n * width;
  switch (style) {
    case "solid":
      return <path {...p} stroke={fg} strokeWidth={w(9)} strokeLinecap="round" />;
    case "outline":
      return (
        <>
          <path {...p} stroke={fg} strokeWidth={w(11)} strokeLinecap="round" />
          <path {...p} stroke={bg} strokeWidth={w(4.5)} strokeLinecap="round" />
        </>
      );
    case "grey":
      return <path {...p} stroke="var(--muted)" strokeWidth={w(9)} strokeLinecap="round" />;
    case "ticks":
      return (
        <>
          <path {...p} stroke={fg} strokeWidth={w(3)} strokeLinecap="round" />
          <path {...p} stroke={fg} strokeWidth={w(13)} strokeDasharray={`${w(2.5)} ${w(11)}`} />
        </>
      );
    case "dashdot":
      return <path {...p} stroke={fg} strokeWidth={w(5)} strokeDasharray={`${w(20)} ${w(7)} ${w(4)} ${w(7)}`} />;
    case "dashed":
      return <path {...p} stroke={fg} strokeWidth={w(6)} strokeDasharray={`${w(18)} ${w(10)}`} />;
    case "dotted":
      return <path {...p} stroke={fg} strokeWidth={w(7)} strokeLinecap="round" strokeDasharray={`0 ${w(14)}`} />;
    case "thin":
      return <path {...p} stroke={fg} strokeWidth={w(3)} strokeLinecap="round" />;
    case "thindash":
      return <path {...p} stroke={fg} strokeWidth={w(3)} strokeDasharray={`${w(9)} ${w(7)}`} />;
    case "thingrey":
      return <path {...p} stroke="var(--muted)" strokeWidth={w(3)} strokeLinecap="round" />;
  }
}

// ---------------------------------------------------------------------------
// The lines themselves, drawn under the key project cards.
// ---------------------------------------------------------------------------
export function MapLines({ focus }: { focus: string | null }) {
  // Thin lines first, so the heavy metro lines run over them where they cross.
  const drawn = [...MAP_LINES].reverse();
  return (
    <svg aria-hidden className="map-in pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1">
      {drawn.map((line) => (
        <g key={line.id} className={`transition-opacity duration-300 ${lineInFocus(line, focus) ? "" : "opacity-15"}`}>
          <Stroke d={line.d} style={line.style} />
        </g>
      ))}

      {/* The key projects' own stations, with a short link into each card. */}
      {KEY_STATIONS.map((k) => (
        <g key={k.id}>
          <path d={`M${k.stub.x1} ${k.stub.y}H${k.stub.x2}`} stroke="var(--foreground)" strokeWidth={2.5} />
          <circle cx={k.x} cy={k.y} r={15} fill="var(--background)" stroke="var(--foreground)" strokeWidth={4.5} />
          <circle cx={k.x} cy={k.y} r={5} fill="var(--foreground)" />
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
      {/* Each line's code at both ends, and its name at the far one. */}
      {MAP_LINES.flatMap((line) =>
        line.ends.map((end, i) => {
          if (end.atKey) return null;
          // Far out the names would run into each other, so only the codes stay.
          const named = i === line.far && view.s >= 0.5;
          const gap = (named ? 16 : 12) * pillScale;
          return (
            <div
              key={`end-${line.id}-${i}`}
              aria-hidden
              className={`map-in pointer-events-none absolute z-10 whitespace-nowrap bg-foreground px-2 py-1 font-mono text-[11px] uppercase leading-none tracking-wider text-background transition-opacity duration-300 ${
                lineInFocus(line, focus) ? "" : "opacity-15"
              }`}
              style={{
                left: end.p.x + end.dir.x * gap,
                top: end.p.y + end.dir.y * gap,
                // Hang off the end of the line, whichever way it points.
                transform: `scale(${pillScale}) translate(${end.dir.x > 0.3 ? "0%" : end.dir.x < -0.3 ? "-100%" : "-50%"}, ${
                  end.dir.y > 0.3 ? "0%" : end.dir.y < -0.3 ? "-100%" : "-50%"
                })`,
                transformOrigin: "0 0",
              }}
            >
              {named ? `${line.code} · ${line.name}` : line.code}
            </div>
          );
        }),
      )}

      {Object.values(STATION_AT).map((st) => {
        const w = workById.get(st.id);
        if (!w || !shown.has(w.category)) return null;
        const active = hover === st.id || activeId === st.id;
        const dim = !stationInFocus(st.id, focus);
        const hub = st.lines.length > 1;
        const sx = view.x + st.x * view.s;
        const sy = view.y + st.y * view.s;
        // Open the card toward the middle of the view, and below the station near the top.
        // A card plus its callout needs ~380px; use whichever side has the room.
        const below = sy < 380 && size.h - sy > sy;
        const callout: CalloutDirection = { x: sx > size.w / 2 ? "left" : "right", y: below ? "down" : "up" };
        const { x: nx, y: ny } = st.label;
        const gap = st.labelGap;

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
              w.url ? "cursor-pointer" : ""
            } ${dim ? "pointer-events-none opacity-15" : ""}`}
            style={{ left: st.x - 15, top: st.y - 15, width: 30, height: 30 }}
          >
            {/* The station: hollow, filling in when pointed at. Interchanges are bigger. */}
            <span
              aria-hidden
              style={{ transform: `translate(-50%, -50%) scale(${dotScale})` }}
              className={`absolute left-1/2 top-1/2 rounded-full border-foreground bg-background transition-[background-color,scale] duration-150 group-hover:scale-125 group-hover:bg-foreground group-focus-visible:scale-125 group-focus-visible:bg-foreground group-data-[active=true]:scale-125 group-data-[active=true]:bg-foreground ${
                hub
                  ? `h-[22px] w-[22px] border-[4px] ${st.lines.length > 2 ? "shadow-[0_0_0_3px_var(--background),0_0_0_5px_var(--foreground)]" : ""}`
                  : "h-3.5 w-3.5 border-[2.5px]"
              }`}
            />
            <span
              aria-hidden
              className={`pointer-events-none absolute left-1/2 top-1/2 flex w-max max-w-[120px] flex-col gap-0.5 font-mono text-[12px] uppercase leading-tight tracking-wider transition-opacity duration-200 [text-shadow:0_0_6px_#000,0_0_2px_#000] ${
                labelsOn || active ? "" : "opacity-0"
              } ${active ? "text-foreground" : "text-muted"} ${nx > 0 ? "items-start text-left" : nx < 0 ? "items-end text-right" : "items-center text-center"}`}
              style={{
                transform: `translate(calc(${nx * gap}px - ${((1 - nx) / 2) * 100}%), calc(${ny * gap}px - ${((1 - ny) / 2) * 100}%))`,
              }}
            >
              <span>{w.title}</span>
              {hub && <span className="text-[10px] tracking-widest opacity-70">{st.lines.join(" · ")}</span>}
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
      })}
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
  const picked = MAP_LINES.find((l) => l.id === focus)?.code ?? MODES.find((m) => m.id === focus)?.name;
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
        <span className={focus ? "text-foreground" : ""}>{picked ?? "Lines"}</span>
      </button>
      {open && (
        <div className="toast-in max-h-[calc(100svh-14rem)] w-[min(19rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain border border-line bg-surface p-2 shadow-2xl shadow-black">
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted">Pick a line or a mode to follow it</p>
            {focus && (
              <button
                type="button"
                onClick={() => onFocus(null)}
                className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-foreground"
              >
                Show all
              </button>
            )}
          </div>

          <ul className="mb-2 flex flex-col gap-1 border-b border-line pb-2">
            <li className="flex items-center gap-3 px-3 py-1.5 text-sm text-muted">
              <Swatch>
                <circle cx="30" cy="8" r="6" fill="var(--background)" stroke="var(--foreground)" strokeWidth="3" />
                <circle cx="30" cy="8" r="2" fill="var(--foreground)" />
              </Swatch>
              <span className="flex-1">Key projects</span>
              <span className="font-mono text-[10px] tabular-nums">{String(KEY_STATIONS.length).padStart(2, "0")}</span>
            </li>
            <li className="flex items-center gap-3 px-3 py-1.5 text-sm text-muted">
              <Swatch>
                <path d="M4 8H56" stroke="var(--line)" strokeWidth="1.5" />
                <circle cx="30" cy="8" r="5.5" fill="var(--background)" stroke="var(--foreground)" strokeWidth="3" />
              </Swatch>
              <span className="flex-1">Interchange</span>
              <span className="font-mono text-[10px] text-muted">2+ lines</span>
            </li>
          </ul>

          {MODES.map((mode) => {
            const lines = MAP_LINES.filter((l) => l.mode === mode.id);
            return (
              <section key={mode.id} className="mb-1">
                <button
                  type="button"
                  aria-pressed={focus === mode.id}
                  data-sound={focus === mode.id ? "toggle-off" : "toggle-on"}
                  onClick={() => onFocus(focus === mode.id ? null : mode.id)}
                  className={`flex w-full items-baseline gap-2 px-3 pb-1 pt-2 text-left font-mono text-[10px] uppercase tracking-wider transition-colors hover:text-foreground ${
                    focus === mode.id ? "text-foreground" : "text-muted"
                  }`}
                >
                  <span>{mode.name}</span>
                  <span className="text-faint">{mode.means}</span>
                </button>
                <ul className="flex flex-col gap-0.5">
                  {lines.map((line) => (
                    <LegendRow
                      key={line.id}
                      line={line}
                      on={focus === line.id}
                      dim={!!focus && !lineInFocus(line, focus)}
                      onPick={() => onFocus(focus === line.id ? null : line.id)}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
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
        className={`flex w-full items-center gap-3 border px-3 py-1.5 text-left text-sm transition-colors ${
          on
            ? "border-foreground text-foreground"
            : `border-transparent hover:border-faint hover:text-foreground ${dim ? "text-muted" : "text-foreground"}`
        }`}
      >
        <Swatch>
          <Stroke d="M4 8H56" style={line.style} width={0.75} />
        </Swatch>
        <span className="flex-1 truncate">
          <span className="mr-2 inline-grid h-4 min-w-4 place-items-center rounded-[3px] bg-foreground px-0.5 font-mono text-[10px] font-bold leading-none text-background">
            {line.code}
          </span>
          {line.name}
        </span>
        <span className="font-mono text-[10px] tabular-nums text-muted">{String(line.count).padStart(2, "0")}</span>
      </button>
    </li>
  );
}
