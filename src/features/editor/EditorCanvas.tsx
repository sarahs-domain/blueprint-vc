import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import type { Furniture, Opening, PlacedItem, Wall } from "../../types";
import { doorClearance, footprint, nearestWall, roundMm, snapTo, wallLength, type LayoutAnalysis } from "../../lib/geometry";
import { LIMITS } from "../../lib/validation";
import { FurnitureSymbol, SymbolInitials, resolveSymbol } from "../../components/FurnitureSymbol";

export interface View {
  zoom: number;
  panX: number;
  panY: number;
}
export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 6;
export const SNAP_STEP = 0.05;
export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

type Handle = "nw" | "ne" | "sw" | "se";
interface Drag {
  kind: "move" | "resize" | "pan" | "opening" | "opening-resize";
  item?: PlacedItem;
  opening?: Opening;
  handle?: Handle | "a" | "b";
  pointerId: number;
  sx: number;
  sy: number;
  started: boolean;
  panX: number;
  panY: number;
}

const C = {
  navy: "#20384E",
  steel: "#315A7A",
  bluegray: "#A4BAC9",
  mist: "#DCE7EE",
  danger: "#B3412E",
  dangerSoft: "#FBEEEB",
  amber: "#9A6410",
  amberSoft: "#FBF3E4",
};

const ALONG: Record<Wall, { x: number; y: number }> = { top: { x: 1, y: 0 }, bottom: { x: 1, y: 0 }, left: { x: 0, y: 1 }, right: { x: 0, y: 1 } };
const INWARD: Record<Wall, { x: number; y: number }> = { top: { x: 0, y: 1 }, bottom: { x: 0, y: -1 }, left: { x: 1, y: 0 }, right: { x: -1, y: 0 } };

export function EditorCanvas({
  roomWidth,
  roomLength,
  items,
  openings,
  furnitureById,
  labels,
  doorLabels,
  analysis,
  selectedId,
  onSelect,
  snap,
  view,
  setView,
  onBeginEdit,
  onLiveEdit,
  onLiveEditOpening,
  onDropFurniture,
  compact,
}: {
  roomWidth: number;
  roomLength: number;
  items: PlacedItem[];
  openings: Opening[];
  furnitureById: Map<string, Furniture>;
  labels: Map<string, string>;
  doorLabels: Map<string, string>;
  analysis: LayoutAnalysis;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  snap: boolean;
  view: View;
  setView: (fn: (v: View) => View) => void;
  onBeginEdit: () => void;
  onLiveEdit: (id: string, patch: Partial<PlacedItem>) => void;
  onLiveEditOpening: (id: string, patch: Partial<Opening>) => void;
  onDropFurniture: (furnitureId: string, x: number, y: number) => void;
  compact: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [dragging, setDragging] = useState<{ kind: Drag["kind"]; id?: string } | null>(null);
  const drag = useRef<Drag | null>(null);
  const room = { width: roomWidth, length: roomLength };

  useLayoutEffect(() => {
    const el = wrapRef.current!;
    const ro = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ----- layout (meters → pixels) -----
  const padX = compact ? 62 : 84;
  const padTop = compact ? 64 : 84;
  const padBottom = compact ? 92 : 104;
  const availW = Math.max(40, size.w - padX * 2);
  const availH = Math.max(40, size.h - padTop - padBottom);
  const basePpm = Math.max(2, Math.min(availW / roomWidth, availH / roomLength));
  const ppm = basePpm * view.zoom;
  const baseX = (z: number) => padX + (availW - roomWidth * basePpm * z) / 2;
  const baseY = (z: number) => padTop + (availH - roomLength * basePpm * z) / 2;
  const tx = baseX(view.zoom) + view.panX;
  const ty = baseY(view.zoom) + view.panY;
  const X = (m: number) => tx + m * ppm;
  const Y = (m: number) => ty + m * ppm;

  // Latest layout for the native wheel listener, refreshed after each render.
  const latest = useRef({ basePpm, baseX, baseY });
  useLayoutEffect(() => {
    latest.current = { basePpm, baseX, baseY };
  });

  // Mouse wheel / trackpad pinch zooms around the cursor. Pan by dragging empty space.
  useEffect(() => {
    const el = svgRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const L = latest.current;
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      setView((v) => {
        const zoom = clampZoom(v.zoom * Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0018)));
        const ppm0 = L.basePpm * v.zoom;
        const ppm1 = L.basePpm * zoom;
        const mx = (px - (L.baseX(v.zoom) + v.panX)) / ppm0;
        const my = (py - (L.baseY(v.zoom) + v.panY)) / ppm0;
        return { zoom, panX: px - mx * ppm1 - L.baseX(zoom), panY: py - my * ppm1 - L.baseY(zoom) };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setView]);

  // ----- pointer interactions -----
  const begin = (e: RPointerEvent, d: Pick<Drag, "kind" | "item" | "opening" | "handle">) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    svgRef.current?.setPointerCapture(e.pointerId);
    drag.current = { ...d, pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, started: false, panX: view.panX, panY: view.panY };
  };

  const s = (v: number) => (snap ? snapTo(v, SNAP_STEP) : roundMm(v));
  const toMeters = (clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { mx: (clientX - r.left - tx) / ppm, my: (clientY - r.top - ty) / ppm };
  };

  const onPointerMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dxPx = e.clientX - d.sx;
    const dyPx = e.clientY - d.sy;
    if (!d.started) {
      if (Math.hypot(dxPx, dyPx) < 3) return;
      d.started = true;
      setDragging({ kind: d.kind, id: d.item?.id ?? d.opening?.id });
      if (d.kind !== "pan") onBeginEdit();
    }
    if (d.kind === "pan") {
      setView((v) => ({ ...v, panX: d.panX + dxPx, panY: d.panY + dyPx }));
      return;
    }
    if (d.kind === "opening" || d.kind === "opening-resize") {
      const o = d.opening!;
      const { mx, my } = toMeters(e.clientX, e.clientY);
      if (d.kind === "opening") {
        // follow the pointer to the nearest wall, centred on the pointer
        let { wall, t } = nearestWall(mx, my, room);
        if (wallLength(wall, room) < o.width) {
          wall = o.wall;
          t = wall === "top" || wall === "bottom" ? mx : my;
        }
        const len = wallLength(wall, room);
        const offset = Math.min(Math.max(s(t - o.width / 2), 0), roundMm(len - o.width));
        onLiveEditOpening(o.id, { wall, offset });
      } else {
        const len = wallLength(o.wall, room);
        const t = o.wall === "top" || o.wall === "bottom" ? mx : my;
        const end = o.offset + o.width;
        const min = LIMITS.openingMin;
        const max = Math.min(LIMITS.openingMax, len);
        if (d.handle === "a") {
          const start = Math.min(Math.max(s(t), 0, end - max), end - min);
          onLiveEditOpening(o.id, { offset: roundMm(start), width: roundMm(end - start) });
        } else {
          const stop = Math.max(Math.min(s(t), len, o.offset + max), o.offset + min);
          onLiveEditOpening(o.id, { width: roundMm(stop - o.offset) });
        }
      }
      return;
    }
    const it = d.item!;
    const dx = dxPx / ppm;
    const dy = dyPx / ppm;
    if (d.kind === "move") {
      onLiveEdit(it.id, { x: s(it.x + dx), y: s(it.y + dy) });
      return;
    }
    // resize from a corner: move the grabbed edges, keep the opposite ones fixed
    const r = footprint(it);
    const h = d.handle as Handle;
    const min = LIMITS.itemMin;
    const max = LIMITS.itemMax;
    let left = r.x;
    let top = r.y;
    let right = r.x + r.w;
    let bottom = r.y + r.h;
    if (h.includes("w")) left = Math.min(Math.max(s(r.x + dx), right - max), right - min);
    if (h.includes("e")) right = Math.max(Math.min(s(r.x + r.w + dx), left + max), left + min);
    if (h.includes("n")) top = Math.min(Math.max(s(r.y + dy), bottom - max), bottom - min);
    if (h.includes("s")) bottom = Math.max(Math.min(s(r.y + r.h + dy), top + max), top + min);
    const w = roundMm(right - left);
    const hh = roundMm(bottom - top);
    const rotated = it.rotation === 90 || it.rotation === 270;
    onLiveEdit(it.id, { x: roundMm(left), y: roundMm(top), width: rotated ? hh : w, length: rotated ? w : hh });
  };

  const end = (e: RPointerEvent) => {
    if (drag.current?.pointerId === e.pointerId) {
      drag.current = null;
      setDragging(null);
    }
  };

  // ----- grid steps -----
  const major = ppm >= 14 ? 1 : 5;
  const minor = [0.1, 0.25, 0.5, 1].find((st) => st * ppm >= 9 && st < major) ?? major;
  const rulerStep = ppm >= 30 ? 1 : ppm >= 10 ? 2 : 5;
  const wallT = Math.min(14, Math.max(6, 0.12 * ppm));
  const roomPxW = roomWidth * ppm;
  const roomPxH = roomLength * ppm;

  const selectedItem = items.find((i) => i.id === selectedId) ?? null;
  const selectedOpening = openings.find((o) => o.id === selectedId) ?? null;
  const ready = size.w > 0;
  // While an item is being dragged, hold back its warning styling until it's dropped.
  const quiet = (id: string) => (dragging?.kind === "move" || dragging?.kind === "resize") && dragging.id === id;

  /** Screen geometry and state of one placed item, shared by the button layer and the label layer. */
  const itemLayout = (it: PlacedItem) => {
    const r = footprint(it);
    const f = furnitureById.get(it.furnitureId);
    const fx = X(r.x);
    const fy = Y(r.y);
    const fw = r.w * ppm;
    const fh = r.h * ppm;
    const bad = !quiet(it.id) && (analysis.overlapIds.has(it.id) || analysis.outOfBoundsIds.has(it.id));
    const blocking = !bad && !quiet(it.id) && analysis.blockingItemIds.has(it.id);
    const label = labels.get(it.id) ?? f?.name ?? "Item";
    const maxChars = Math.floor((fw - 8) / 6.4);
    const showLabel = fw >= 54 && fh >= 24 && maxChars >= 4;
    const text = label.length > maxChars ? `${label.slice(0, Math.max(1, maxChars - 1))}…` : label;
    return { r, f, fx, fy, fw, fh, cxp: fx + fw / 2, cyp: fy + fh / 2, bad, blocking, label, showLabel, text };
  };

  /** Wall band rectangle (px) occupied by an opening. */
  const bandRect = (o: Opening) => {
    const a = o.offset * ppm;
    const w = o.width * ppm;
    switch (o.wall) {
      case "top":
        return { x: tx + a, y: ty - wallT, w, h: wallT };
      case "bottom":
        return { x: tx + a, y: ty + roomPxH, w, h: wallT };
      case "left":
        return { x: tx - wallT, y: ty + a, w: wallT, h: w };
      case "right":
        return { x: tx + roomPxW, y: ty + a, w: wallT, h: w };
    }
  };
  /** Point on the inner face of a wall, `t` meters along it. */
  const inner = (wall: Wall, t: number) => {
    switch (wall) {
      case "top":
        return { x: X(t), y: ty };
      case "bottom":
        return { x: X(t), y: ty + roomPxH };
      case "left":
        return { x: tx, y: Y(t) };
      case "right":
        return { x: tx + roomPxW, y: Y(t) };
    }
  };

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden">
      {/* The canvas takes pointer input (pan, drag, drop). Every item, door and window inside is a focusable
          button with keyboard equivalents (arrows, R, Delete), and the side panel offers number fields. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <svg
        ref={svgRef}
        width={size.w}
        height={size.h}
        className="block touch-none select-none"
        style={{ cursor: dragging?.kind === "pan" || dragging?.kind === "move" || dragging?.kind === "opening" ? "grabbing" : "default" }}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("text/x-blueprint-furniture")) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
          }
        }}
        onDrop={(e) => {
          const id = e.dataTransfer.getData("text/x-blueprint-furniture");
          if (!id) return;
          e.preventDefault();
          const { mx, my } = toMeters(e.clientX, e.clientY);
          onDropFurniture(id, mx, my);
        }}
        role="application"
        aria-label={`Room plan, ${roomWidth.toFixed(2)} by ${roomLength.toFixed(2)} meters. Use Tab to focus furniture, doors and windows; arrow keys to move.`}
      >
        <defs>
          <pattern id={`${uid}-minor`} patternUnits="userSpaceOnUse" x={tx} y={ty} width={minor * ppm} height={minor * ppm}>
            <path d={`M ${minor * ppm} 0 L 0 0 0 ${minor * ppm}`} fill="none" stroke={C.mist} strokeWidth={1} />
          </pattern>
          <pattern id={`${uid}-major`} patternUnits="userSpaceOnUse" x={tx} y={ty} width={major * ppm} height={major * ppm}>
            <path d={`M ${major * ppm} 0 L 0 0 0 ${major * ppm}`} fill="none" stroke={C.bluegray} strokeOpacity={0.55} strokeWidth={1} />
          </pattern>
          <pattern id={`${uid}-wall`} patternUnits="userSpaceOnUse" width={6} height={6} patternTransform="rotate(45)">
            <rect width={6} height={6} fill="#fff" />
            <line x1={0} y1={0} x2={0} y2={6} stroke={C.navy} strokeWidth={1.4} />
          </pattern>
          <pattern id={`${uid}-danger`} patternUnits="userSpaceOnUse" width={7} height={7} patternTransform="rotate(-45)">
            <line x1={0} y1={0} x2={0} y2={7} stroke={C.danger} strokeOpacity={0.35} strokeWidth={2} />
          </pattern>
          <filter id={`${uid}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor={C.navy} floodOpacity="0.18" />
          </filter>
        </defs>

        {/* Background: pan + deselect */}
        <rect
          width={size.w}
          height={size.h}
          fill="transparent"
          style={{ cursor: dragging?.kind === "pan" ? "grabbing" : "grab" }}
          onPointerDown={(e) => {
            onSelect(null);
            begin(e, { kind: "pan" });
          }}
        />

        {ready && (
          <>
            {/* Floor + grid */}
            <g pointerEvents="none">
              <rect data-room x={tx} y={ty} width={roomPxW} height={roomPxH} fill="#fff" filter={`url(#${uid}-shadow)`} />
              <rect x={tx} y={ty} width={roomPxW} height={roomPxH} fill={`url(#${uid}-minor)`} />
              <rect x={tx} y={ty} width={roomPxW} height={roomPxH} fill={`url(#${uid}-major)`} />
            </g>

            {/* Door swing zones (under furniture) */}
            <g pointerEvents="none">
              {openings.map((o) => {
                const z = doorClearance(o, room);
                if (!z) return null;
                const blocked = analysis.blockedDoorIds.has(o.id);
                return (
                  <rect
                    key={`z-${o.id}`}
                    x={X(z.x)}
                    y={Y(z.y)}
                    width={z.w * ppm}
                    height={z.h * ppm}
                    fill={blocked ? C.amberSoft : "#EEF4F8"}
                    fillOpacity={blocked ? 0.95 : 0.7}
                    stroke={blocked ? C.amber : "none"}
                    strokeDasharray="3 3"
                  />
                );
              })}
            </g>

            {/* Walls (hatched poché) */}
            <path
              pointerEvents="none"
              fillRule="evenodd"
              fill={`url(#${uid}-wall)`}
              stroke={C.navy}
              strokeWidth={1.5}
              d={`M ${tx - wallT} ${ty - wallT} h ${roomPxW + wallT * 2} v ${roomPxH + wallT * 2} h ${-(roomPxW + wallT * 2)} Z M ${tx} ${ty} v ${roomPxH} h ${roomPxW} v ${-roomPxH} Z`}
            />

            {/* Rulers */}
            <g pointerEvents="none" className="tnum" fontSize={10} fill={C.steel}>
              {Array.from({ length: Math.floor(roomWidth / rulerStep + 1e-9) + 1 }, (_, i) => i * rulerStep).map((m) => (
                <g key={`rx${m}`}>
                  <line x1={X(m)} x2={X(m)} y1={ty - wallT - 4} y2={ty - wallT - 9} stroke={C.bluegray} />
                  <text x={X(m)} y={ty - wallT - 13} textAnchor="middle">{m}</text>
                </g>
              ))}
              {Array.from({ length: Math.floor(roomLength / rulerStep + 1e-9) + 1 }, (_, i) => i * rulerStep).map((m) => (
                <g key={`ry${m}`}>
                  <line y1={Y(m)} y2={Y(m)} x1={tx - wallT - 4} x2={tx - wallT - 9} stroke={C.bluegray} />
                  <text x={tx - wallT - 13} y={Y(m) + 3.5} textAnchor="end">{m}</text>
                </g>
              ))}
            </g>

            {/* Dimension lines */}
            <DimLine x1={tx} y1={ty - wallT - (compact ? 34 : 40)} x2={tx + roomPxW} y2={ty - wallT - (compact ? 34 : 40)} label={`${roomWidth.toFixed(2)} m`} />
            <DimLine x1={tx - wallT - (compact ? 32 : 44)} y1={ty} x2={tx - wallT - (compact ? 32 : 44)} y2={ty + roomPxH} label={`${roomLength.toFixed(2)} m`} vertical />

            {/* Doors and windows */}
            {openings.map((o) => {
              const b = bandRect(o);
              const isSel = o.id === selectedId;
              const label = doorLabels.get(o.id) ?? (o.kind === "door" ? "Door" : "Window");
              const along = ALONG[o.wall];
              const inward = INWARD[o.wall];
              const hit = 10;
              const hitRect = {
                x: b.x - (along.x ? 0 : inward.x > 0 ? 0 : hit) - (along.x ? 0 : inward.x > 0 ? 0 : 0),
                y: b.y,
                w: b.w,
                h: b.h,
              };
              // widen the hit area a little into the room so thin walls are easy to grab
              if (o.wall === "top") hitRect.h += hit;
              if (o.wall === "bottom") { hitRect.y -= hit; hitRect.h += hit; }
              if (o.wall === "left") hitRect.w += hit;
              if (o.wall === "right") { hitRect.x -= hit; hitRect.w += hit; }
              const color = isSel ? C.steel : C.navy;
              let leaf: React.ReactNode = null;
              if (o.kind === "door") {
                const hingeT = o.hinge === "start" ? o.offset : o.offset + o.width;
                const otherT = o.hinge === "start" ? o.offset + o.width : o.offset;
                const h = inner(o.wall, hingeT);
                const other = inner(o.wall, otherT);
                const r = o.width * ppm;
                const tip = { x: h.x + inward.x * r, y: h.y + inward.y * r };
                const cross = (tip.x - h.x) * (other.y - h.y) - (tip.y - h.y) * (other.x - h.x);
                leaf = (
                  <>
                    <line x1={h.x} y1={h.y} x2={tip.x} y2={tip.y} stroke={color} strokeWidth={2} strokeLinecap="round" />
                    <path d={`M ${tip.x} ${tip.y} A ${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${other.x} ${other.y}`} fill="none" stroke={color} strokeWidth={1} strokeDasharray="4 3" />
                  </>
                );
              }
              return (
                <g
                  key={o.id}
                  data-plan-id={o.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSel}
                  aria-label={`${label} on the ${o.wall} wall, ${o.width.toFixed(2)} meters wide, ${o.offset.toFixed(2)} meters from the corner${analysis.blockedDoorIds.has(o.id) ? ", furniture is in its way" : ""}`}
                  onFocus={() => onSelect(o.id)}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelect(o.id);
                    begin(e, { kind: "opening", opening: o });
                  }}
                  style={{ cursor: dragging?.kind === "opening" ? "grabbing" : "grab", outline: "none" }}
                >
                  <rect x={hitRect.x} y={hitRect.y} width={hitRect.w} height={hitRect.h} fill="transparent" />
                  <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#fff" />
                  {o.kind === "window" ? (
                    <g stroke={color} pointerEvents="none">
                      <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#EAF2F8" strokeWidth={1.2} />
                      {along.x ? (
                        <line x1={b.x} x2={b.x + b.w} y1={b.y + b.h / 2} y2={b.y + b.h / 2} strokeWidth={1} />
                      ) : (
                        <line y1={b.y} y2={b.y + b.h} x1={b.x + b.w / 2} x2={b.x + b.w / 2} strokeWidth={1} />
                      )}
                    </g>
                  ) : (
                    <g pointerEvents="none">
                      {along.x ? (
                        <>
                          <line x1={b.x} x2={b.x} y1={b.y} y2={b.y + b.h} stroke={C.navy} strokeWidth={1.5} />
                          <line x1={b.x + b.w} x2={b.x + b.w} y1={b.y} y2={b.y + b.h} stroke={C.navy} strokeWidth={1.5} />
                        </>
                      ) : (
                        <>
                          <line y1={b.y} y2={b.y} x1={b.x} x2={b.x + b.w} stroke={C.navy} strokeWidth={1.5} />
                          <line y1={b.y + b.h} y2={b.y + b.h} x1={b.x} x2={b.x + b.w} stroke={C.navy} strokeWidth={1.5} />
                        </>
                      )}
                      {leaf}
                    </g>
                  )}
                </g>
              );
            })}

            {/* Furniture: each item is one focusable button holding only shapes. */}
            {items.map((it) => {
              const { r, f, fx, fy, fw, fh, cxp, cyp, bad, blocking, label } = itemLayout(it);
              const isSel = it.id === selectedId;
              return (
                <g
                  key={it.id}
                  data-plan-id={it.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSel}
                  aria-label={`${label}, ${r.w.toFixed(2)} by ${r.h.toFixed(2)} meters at x ${it.x.toFixed(2)}, y ${it.y.toFixed(2)}, rotated ${it.rotation} degrees${bad ? ", has a placement problem" : blocking ? ", in the way of a door" : ""}`}
                  onFocus={() => onSelect(it.id)}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelect(it.id);
                    begin(e, { kind: "move", item: it });
                  }}
                  style={{ cursor: dragging?.kind === "move" ? "grabbing" : "grab", outline: "none" }}
                >
                  <rect x={fx} y={fy} width={fw} height={fh} fill={bad ? C.dangerSoft : isSel ? "#EEF4F8" : "#fff"} fillOpacity={0.94} />
                  <g transform={`rotate(${it.rotation} ${cxp} ${cyp})`} color={bad ? C.danger : isSel ? C.navy : C.steel}>
                    <FurnitureSymbol
                      kind={resolveSymbol(f)}
                      x={cxp - (it.width * ppm) / 2}
                      y={cyp - (it.length * ppm) / 2}
                      width={it.width * ppm}
                      height={it.length * ppm}
                      strokeWidth={isSel ? 1.6 : 1.3}
                    />
                  </g>
                  {bad && <rect x={fx} y={fy} width={fw} height={fh} fill={`url(#${uid}-danger)`} stroke={C.danger} strokeWidth={1.5} strokeDasharray="5 3" />}
                  {blocking && <rect x={fx} y={fy} width={fw} height={fh} fill="none" stroke={C.amber} strokeWidth={1.5} strokeDasharray="2 3" />}
                </g>
              );
            })}

            {/* Furniture labels and badges, drawn in their own layer: a label may be shortened to fit, and
                text inside the buttons would then not match their full spoken names (WCAG 2.5.3). */}
            <g aria-hidden pointerEvents="none">
              {items.map((it) => {
                const { f, fx, fy, fw, fh, cxp, cyp, bad, blocking, showLabel, text } = itemLayout(it);
                const isSel = it.id === selectedId;
                const kind = resolveSymbol(f);
                return (
                  <g key={it.id}>
                    {showLabel ? (
                      <text
                        x={cxp}
                        y={cyp + 4}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={600}
                        fill={bad ? C.danger : C.navy}
                        stroke="#fff"
                        strokeWidth={3.5}
                        paintOrder="stroke"
                      >
                        {text}
                      </text>
                    ) : kind === "generic" && f?.name ? (
                      <SymbolInitials name={f.name} x={fx} y={fy} width={fw} height={fh} color={bad ? C.danger : isSel ? C.navy : C.steel} />
                    ) : null}
                    {bad && (
                      <g transform={`translate(${fx + fw - 10} ${fy + 10})`}>
                        <path d="M0 -7 L7.5 6 L-7.5 6 Z" fill={C.danger} stroke="#fff" strokeWidth={1.5} strokeLinejoin="round" />
                        <text y={4.5} textAnchor="middle" fontSize={9} fontWeight={800} fill="#fff">!</text>
                      </g>
                    )}
                    {blocking && (
                      <g transform={`translate(${fx + fw - 10} ${fy + 10})`}>
                        <circle r={6.5} fill={C.amber} stroke="#fff" strokeWidth={1.5} />
                        <text y={3.2} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#fff">i</text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Selection overlays */}
            {selectedItem && (
              <Selection
                item={selectedItem}
                X={X}
                Y={Y}
                ppm={ppm}
                compact={compact}
                onHandleDown={(e, handle) => {
                  e.stopPropagation();
                  begin(e, { kind: "resize", item: selectedItem, handle });
                }}
              />
            )}
            {selectedOpening && (
              <OpeningSelection
                o={selectedOpening}
                band={bandRect(selectedOpening)}
                compact={compact}
                onHandleDown={(e, handle) => {
                  e.stopPropagation();
                  begin(e, { kind: "opening-resize", opening: selectedOpening, handle });
                }}
              />
            )}
          </>
        )}
      </svg>

      <div className="pointer-events-none absolute top-3 left-3 rounded-md border border-line bg-white/85 px-2 py-1 text-[11px] font-medium text-muted backdrop-blur tnum">
        Grid {minor < 1 ? `${Math.round(minor * 100)} cm` : `${minor} m`}
        {snap && <span className="text-steel"> · Snap 5 cm</span>}
      </div>
    </div>
  );
}

function DimLine({ x1, y1, x2, y2, label, vertical }: { x1: number; y1: number; x2: number; y2: number; label: string; vertical?: boolean }) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const w = label.length * 6.6 + 14;
  return (
    <g pointerEvents="none" className="tnum">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.steel} strokeWidth={1} />
      {vertical ? (
        <>
          <line x1={x1 - 5} x2={x1 + 5} y1={y1} y2={y1} stroke={C.steel} />
          <line x1={x2 - 5} x2={x2 + 5} y1={y2} y2={y2} stroke={C.steel} />
        </>
      ) : (
        <>
          <line x1={x1} x2={x1} y1={y1 - 5} y2={y1 + 5} stroke={C.steel} />
          <line x1={x2} x2={x2} y1={y2 - 5} y2={y2 + 5} stroke={C.steel} />
        </>
      )}
      <g transform={vertical ? `rotate(-90 ${mx} ${my})` : undefined}>
        <rect x={mx - w / 2} y={my - 10} width={w} height={20} rx={10} fill={C.navy} />
        <text x={mx} y={my + 4} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="#fff">
          {label}
        </text>
      </g>
    </g>
  );
}

function Selection({
  item,
  X,
  Y,
  ppm,
  compact,
  onHandleDown,
}: {
  item: PlacedItem;
  X: (m: number) => number;
  Y: (m: number) => number;
  ppm: number;
  compact: boolean;
  onHandleDown: (e: RPointerEvent, h: Handle) => void;
}) {
  const r = footprint(item);
  const fx = X(r.x);
  const fy = Y(r.y);
  const fw = r.w * ppm;
  const fh = r.h * ppm;
  const hs = 9;
  const hit = compact ? 30 : 18;
  const corners: { h: Handle; x: number; y: number; cursor: string }[] = [
    { h: "nw", x: fx, y: fy, cursor: "nwse-resize" },
    { h: "ne", x: fx + fw, y: fy, cursor: "nesw-resize" },
    { h: "sw", x: fx, y: fy + fh, cursor: "nesw-resize" },
    { h: "se", x: fx + fw, y: fy + fh, cursor: "nwse-resize" },
  ];
  const tag = `${r.w.toFixed(2)} × ${r.h.toFixed(2)} m`;
  const tagW = tag.length * 6.3 + 16;
  return (
    <g>
      <rect x={fx - 3} y={fy - 3} width={fw + 6} height={fh + 6} fill="none" stroke={C.steel} strokeWidth={1.2} strokeDasharray="4 3" pointerEvents="none" />
      {corners.map((c) => (
        <g key={c.h} style={{ cursor: c.cursor }} onPointerDown={(e) => onHandleDown(e, c.h)}>
          <rect x={c.x - hit / 2} y={c.y - hit / 2} width={hit} height={hit} fill="transparent" />
          <rect x={c.x - hs / 2} y={c.y - hs / 2} width={hs} height={hs} fill="#fff" stroke={C.steel} strokeWidth={1.5} />
        </g>
      ))}
      <g pointerEvents="none" className="tnum">
        <rect x={fx + fw / 2 - tagW / 2} y={fy + fh + 12} width={tagW} height={20} rx={4} fill={C.steel} />
        <text x={fx + fw / 2} y={fy + fh + 26} textAnchor="middle" fontSize={11} fontWeight={600} fill="#fff">
          {tag}
        </text>
      </g>
    </g>
  );
}

function OpeningSelection({
  o,
  band,
  compact,
  onHandleDown,
}: {
  o: Opening;
  band: { x: number; y: number; w: number; h: number };
  compact: boolean;
  onHandleDown: (e: RPointerEvent, h: "a" | "b") => void;
}) {
  const horizontal = o.wall === "top" || o.wall === "bottom";
  const hs = 9;
  const hit = compact ? 30 : 18;
  const cy = band.y + band.h / 2;
  const cx = band.x + band.w / 2;
  const ends = horizontal
    ? [
        { h: "a" as const, x: band.x, y: cy },
        { h: "b" as const, x: band.x + band.w, y: cy },
      ]
    : [
        { h: "a" as const, x: cx, y: band.y },
        { h: "b" as const, x: cx, y: band.y + band.h },
      ];
  const tag = `${o.width.toFixed(2)} m`;
  const tagW = tag.length * 6.3 + 16;
  // label sits outside the room
  const out = { top: { x: cx, y: band.y - 16 }, bottom: { x: cx, y: band.y + band.h + 16 }, left: { x: band.x - tagW / 2 - 6, y: cy }, right: { x: band.x + band.w + tagW / 2 + 6, y: cy } }[o.wall];
  return (
    <g>
      <rect x={band.x - 3} y={band.y - 3} width={band.w + 6} height={band.h + 6} fill="none" stroke={C.steel} strokeWidth={1.2} strokeDasharray="4 3" pointerEvents="none" />
      {ends.map((c) => (
        <g key={c.h} style={{ cursor: horizontal ? "ew-resize" : "ns-resize" }} onPointerDown={(e) => onHandleDown(e, c.h)}>
          <rect x={c.x - hit / 2} y={c.y - hit / 2} width={hit} height={hit} fill="transparent" />
          <rect x={c.x - hs / 2} y={c.y - hs / 2} width={hs} height={hs} fill="#fff" stroke={C.steel} strokeWidth={1.5} />
        </g>
      ))}
      <g pointerEvents="none" className="tnum">
        <rect x={out.x - tagW / 2} y={out.y - 10} width={tagW} height={20} rx={4} fill={C.steel} />
        <text x={out.x} y={out.y + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="#fff">
          {tag}
        </text>
      </g>
    </g>
  );
}
