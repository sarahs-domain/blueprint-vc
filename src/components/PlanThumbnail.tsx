import { useMemo } from "react";
import type { Furniture, PlacedItem } from "../types";
import { analyzeLayout, footprint } from "../lib/geometry";
import { FurnitureSymbol, symbolFor } from "./FurnitureSymbol";

/** Static, read-only plan drawing in meter units (cards, analysis preview). */
export function PlanThumbnail({
  roomWidth,
  roomLength,
  items,
  furnitureById,
  className,
  showIssues = true,
}: {
  roomWidth: number;
  roomLength: number;
  items: PlacedItem[];
  furnitureById: Map<string, Furniture>;
  className?: string;
  showIssues?: boolean;
}) {
  const analysis = useMemo(() => analyzeLayout({ width: roomWidth, length: roomLength }, items), [roomWidth, roomLength, items]);
  const pad = Math.max(roomWidth, roomLength) * 0.06;
  const wall = Math.max(roomWidth, roomLength) * 0.018;
  return (
    <svg
      viewBox={`${-pad} ${-pad} ${roomWidth + pad * 2} ${roomLength + pad * 2}`}
      className={className}
      role="img"
      aria-label={`Plan preview, ${roomWidth} by ${roomLength} meters, ${items.length} items`}
    >
      <rect x={0} y={0} width={roomWidth} height={roomLength} fill="#fff" />
      {Array.from({ length: Math.floor(roomWidth) }, (_, i) => (
        <line key={`v${i}`} x1={i + 1} y1={0} x2={i + 1} y2={roomLength} stroke="#DCE7EE" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
      ))}
      {Array.from({ length: Math.floor(roomLength) }, (_, i) => (
        <line key={`h${i}`} x1={0} y1={i + 1} x2={roomWidth} y2={i + 1} stroke="#DCE7EE" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
      ))}
      <rect x={-wall / 2} y={-wall / 2} width={roomWidth + wall} height={roomLength + wall} fill="none" stroke="#20384E" strokeWidth={wall} />
      {items.map((it) => {
        const r = footprint(it);
        const f = furnitureById.get(it.furnitureId);
        const bad = showIssues && (analysis.overlapIds.has(it.id) || analysis.outOfBoundsIds.has(it.id));
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        return (
          <g key={it.id}>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={bad ? "#FBEEEB" : "#F8FAFC"} />
            <g transform={`rotate(${it.rotation} ${cx} ${cy})`} color={bad ? "#B3412E" : "#315A7A"}>
              <FurnitureSymbol kind={symbolFor(f?.name ?? "")} x={cx - it.width / 2} y={cy - it.length / 2} width={it.width} height={it.length} strokeWidth={1} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
