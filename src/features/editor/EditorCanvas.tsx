import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import type { Furniture, PlacedItem } from "../../types";
import { footprint, roundMm, snapTo, type LayoutAnalysis } from "../../lib/geometry";
import { LIMITS } from "../../lib/validation";
import { FurnitureSymbol, symbolFor } from "../../components/FurnitureSymbol";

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
  kind: "move" | "resize" | "pan";
  item?: PlacedItem;
  handle?: Handle;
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
  paper: "#F8FAFC",
  danger: "#B3412E",
  dangerSoft: "#FBEEEB",
};

export function EditorCanvas({
  roomWidth,
  roomLength,
  items,
  furnitureById,
  labels,
  analysis,
  selectedId,
  onSelect,
  snap,
  view,
  setView,
  onBeginEdit,
  onLiveEdit,
  onDropFurniture,
  compact,
}: {
  roomWidth: number;
  roomLength: number;
  items: PlacedItem[];
  furnitureById: Map<string, Furniture>;
  labels: Map<string, string>;
  analysis: LayoutAnalysis;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  snap: boolean;
  view: View;
  setView: (fn: (v: View) => View) => void;
  onBeginEdit: () => void;
  onLiveEdit: (id: string, patch: Partial<PlacedItem>) => void;
  onDropFurniture: (furnitureId: string, x: number, y: number) => void;
  compact: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [dragging, setDragging] = useState<Drag["kind"] | null>(null);
  const drag = useRef<Drag | null>(null);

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

  const latest = useRef({ basePpm, baseX, baseY });
  latest.current = { basePpm, baseX, baseY };

  // Ctrl/⌘ + wheel zooms around the cursor; plain wheel pans.
  useEffect(() => {
    const el = svgRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const L = latest.current;
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        setView((v) => {
          const zoom = clampZoom(v.zoom * Math.exp(-e.deltaY * 0.0025));
          const ppm0 = L.basePpm * v.zoom;
          const ppm1 = L.basePpm * zoom;
          const mx = (px - (L.baseX(v.zoom) + v.panX)) / ppm0;
          const my = (py - (L.baseY(v.zoom) + v.panY)) / ppm0;
          return { zoom, panX: px - mx * ppm1 - L.baseX(zoom), panY: py - my * ppm1 - L.baseY(zoom) };
        });
      } else {
        setView((v) => ({ ...v, panX: v.panX - e.deltaX, panY: v.panY - e.deltaY }));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setView]);

  // ----- pointer interactions -----
  const begin = (e: RPointerEvent, d: Pick<Drag, "kind" | "item" | "handle">) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    svgRef.current?.setPointerCapture(e.pointerId);
    drag.current = { ...d, pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, started: false, panX: view.panX, panY: view.panY };
  };

  const s = (v: number) => (snap ? snapTo(v, SNAP_STEP) : roundMm(v));

  const onPointerMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dxPx = e.clientX - d.sx;
    const dyPx = e.clientY - d.sy;
    if (!d.started) {
      if (Math.hypot(dxPx, dyPx) < 3) return;
      d.started = true;
      setDragging(d.kind);
      if (d.kind !== "pan") onBeginEdit();
    }
    if (d.kind === "pan") {
      setView((v) => ({ ...v, panX: d.panX + dxPx, panY: d.panY + dyPx }));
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
    const h = d.handle!;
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
  const wallT = Math.min(14, Math.max(5, 0.12 * ppm));
  const roomPxW = roomWidth * ppm;
  const roomPxH = roomLength * ppm;

  const selected = items.find((i) => i.id === selectedId) ?? null;
  const ready = size.w > 0;

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden">
      <svg
        ref={svgRef}
        width={size.w}
        height={size.h}
        className="block touch-none select-none"
        style={{ cursor: dragging === "pan" ? "grabbing" : dragging === "move" ? "grabbing" : "default" }}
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
          const rect = svgRef.current!.getBoundingClientRect();
          onDropFurniture(id, (e.clientX - rect.left - tx) / ppm, (e.clientY - rect.top - ty) / ppm);
        }}
        role="application"
        aria-label={`Room plan, ${roomWidth.toFixed(2)} by ${roomLength.toFixed(2)} meters. Use Tab to focus furniture, arrow keys to move.`}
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
          style={{ cursor: dragging === "pan" ? "grabbing" : "grab" }}
          onPointerDown={(e) => {
            onSelect(null);
            begin(e, { kind: "pan" });
          }}
        />

        {ready && (
          <>
            {/* Floor + grid */}
            <g pointerEvents="none">
              <rect x={tx} y={ty} width={roomPxW} height={roomPxH} fill="#fff" filter={`url(#${uid}-shadow)`} />
              <rect x={tx} y={ty} width={roomPxW} height={roomPxH} fill={`url(#${uid}-minor)`} />
              <rect x={tx} y={ty} width={roomPxW} height={roomPxH} fill={`url(#${uid}-major)`} />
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

            {/* Furniture */}
            {items.map((it) => {
              const r = footprint(it);
              const f = furnitureById.get(it.furnitureId);
              const fx = X(r.x);
              const fy = Y(r.y);
              const fw = r.w * ppm;
              const fh = r.h * ppm;
              const cxp = fx + fw / 2;
              const cyp = fy + fh / 2;
              const bad = analysis.overlapIds.has(it.id) || analysis.outOfBoundsIds.has(it.id);
              const isSel = it.id === selectedId;
              const label = labels.get(it.id) ?? f?.name ?? "Item";
              const maxChars = Math.floor((fw - 8) / 6.4);
              const showLabel = fw >= 54 && fh >= 24 && maxChars >= 4;
              const text = label.length > maxChars ? `${label.slice(0, Math.max(1, maxChars - 1))}…` : label;
              return (
                <g
                  key={it.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSel}
                  aria-label={`${label}, ${r.w.toFixed(2)} by ${r.h.toFixed(2)} meters at x ${it.x.toFixed(2)}, y ${it.y.toFixed(2)}, rotated ${it.rotation} degrees${bad ? ", has a placement issue" : ""}`}
                  onFocus={() => onSelect(it.id)}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelect(it.id);
                    begin(e, { kind: "move", item: it });
                  }}
                  style={{ cursor: dragging === "move" ? "grabbing" : "grab", outline: "none" }}
                >
                  <rect x={fx} y={fy} width={fw} height={fh} fill={bad ? C.dangerSoft : isSel ? "#EEF4F8" : "#fff"} fillOpacity={0.94} />
                  <g transform={`rotate(${it.rotation} ${cxp} ${cyp})`} color={bad ? C.danger : isSel ? C.navy : C.steel}>
                    <FurnitureSymbol
                      kind={symbolFor(f?.name ?? "")}
                      x={cxp - (it.width * ppm) / 2}
                      y={cyp - (it.length * ppm) / 2}
                      width={it.width * ppm}
                      height={it.length * ppm}
                      strokeWidth={isSel ? 1.6 : 1.3}
                    />
                  </g>
                  {bad && <rect x={fx} y={fy} width={fw} height={fh} fill={`url(#${uid}-danger)`} stroke={C.danger} strokeWidth={1.5} strokeDasharray="5 3" />}
                  {showLabel && (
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
                      pointerEvents="none"
                    >
                      {text}
                    </text>
                  )}
                  {bad && (
                    <g transform={`translate(${fx + fw - 10} ${fy + 10})`} pointerEvents="none">
                      <path d="M0 -7 L7.5 6 L-7.5 6 Z" fill={C.danger} stroke="#fff" strokeWidth={1.5} strokeLinejoin="round" />
                      <text y={4.5} textAnchor="middle" fontSize={9} fontWeight={800} fill="#fff">!</text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Selection: dashed outline, corner handles, size tag */}
            {selected && <Selection item={selected} X={X} Y={Y} ppm={ppm} compact={compact} onHandleDown={(e, handle) => { e.stopPropagation(); begin(e, { kind: "resize", item: selected, handle }); }} />}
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
