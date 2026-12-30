import { useState } from "react";
import { CircleCheck, Copy, DoorOpen, FlipHorizontal2, Info, Keyboard, Move, RotateCw, Ruler, Trash2, TriangleAlert, Undo } from "lucide-react";
import type { Furniture, Opening, PlacedItem, Rotation, Wall } from "../../types";
import { ROTATIONS, WALLS } from "../../types";
import { footprint, wallLength, type LayoutAnalysis } from "../../lib/geometry";
import { LIMITS, validateName } from "../../lib/validation";
import { fmtArea, fmtCmDims, fmtDims, fmtPercent } from "../../lib/format";
import { SymbolIcon } from "../../components/FurnitureSymbol";
import { Badge, Button, Field, Segmented, TextInput, cx } from "../../components/ui";
import { NumberField } from "./NumberField";
import type { Issue } from "./issues";

const Section = ({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) => (
  <section className={cx("border-b border-line p-4", className)}>
    {title && <h3 className="label-caps mb-3">{title}</h3>}
    {children}
  </section>
);

export function ItemProperties({
  item,
  furniture,
  categoryName,
  label,
  issues,
  onChange,
  onRotate,
  onDuplicate,
  onDelete,
  onMoveInside,
}: {
  item: PlacedItem;
  furniture: Furniture | undefined;
  categoryName: string;
  label: string;
  issues: Issue[];
  onChange: (patch: Partial<PlacedItem>) => void;
  onRotate: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMoveInside: () => void;
}) {
  const r = footprint(item);
  const rotated = item.rotation === 90 || item.rotation === 270;
  const isDefault = furniture && Math.abs(furniture.defaultWidth - item.width) < 1e-9 && Math.abs(furniture.defaultLength - item.length) < 1e-9;
  const pos = { min: -LIMITS.roomMax, max: LIMITS.roomMax * 2 };
  return (
    <div>
      <Section>
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-lg border border-line bg-paper text-steel">
            <SymbolIcon name={furniture?.name ?? ""} symbol={furniture?.symbol} w={item.width} l={item.length} size={38} />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold text-navy">{label}</h2>
            <p className="text-[12.5px] text-muted">
              {categoryName}
              {furniture && ` · catalog ${fmtCmDims(furniture.defaultWidth, furniture.defaultLength)}`}
            </p>
          </div>
        </div>
        {furniture?.status === "inactive" && (
          <p className="mt-3 rounded-md bg-amber-soft px-2.5 py-1.5 text-[12px] text-amber">
            This catalog item has been retired. It stays in your layout but can't be added again.
          </p>
        )}
        {issues.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1.5">
            {issues.map((i) => (
              <IssueNote key={i.key} issue={i} action={i.kind === "bounds" ? { label: "Move inside", onClick: onMoveInside } : undefined} />
            ))}
          </ul>
        )}
      </Section>

      <Section title="Size">
        <div className="grid grid-cols-2 gap-3">
          <NumberField id="it-w" label="Width" value={item.width} min={LIMITS.itemMin} max={LIMITS.itemMax} requirePositive onCommit={(v) => onChange({ width: v })} />
          <NumberField id="it-l" label="Depth" value={item.length} min={LIMITS.itemMin} max={LIMITS.itemMax} requirePositive onCommit={(v) => onChange({ length: v })} />
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-2 text-[12px] text-muted">
          <span className="tnum">
            {rotated ? <>On plan: {fmtDims(r.w, r.h)} (rotated)</> : <>Footprint {fmtArea(r.w * r.h)}</>}
          </span>
          {!isDefault && furniture && (
            <button
              type="button"
              className="inline-flex items-center gap-1 font-medium text-steel hover:underline"
              onClick={() => onChange({ width: furniture.defaultWidth, length: furniture.defaultLength })}
            >
              <Undo className="size-3" aria-hidden /> Catalog size
            </button>
          )}
        </div>
      </Section>

      <Section title="Position (top-left)">
        <div className="grid grid-cols-2 gap-3">
          <NumberField id="it-x" label="X" value={item.x} min={pos.min} max={pos.max} onCommit={(v) => onChange({ x: v })} />
          <NumberField id="it-y" label="Y" value={item.y} min={pos.min} max={pos.max} onCommit={(v) => onChange({ y: v })} />
        </div>
      </Section>

      <Section title="Rotation">
        <div className="flex items-center gap-2">
          <Segmented<Rotation>
            className="flex-1"
            label="Rotation"
            value={item.rotation}
            onChange={(v) => onChange({ rotation: v })}
            options={ROTATIONS.map((d) => ({ value: d, label: `${d}°` }))}
          />
          <Button size="sm" variant="secondary" onClick={onRotate} aria-label="Rotate 90° clockwise" title="Rotate 90° (R)" className="h-10 px-2.5">
            <RotateCw className="size-4" aria-hidden />
          </Button>
        </div>
      </Section>

      <Section className="border-b-0">
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={onDuplicate}>
            <Copy className="size-4" aria-hidden /> Duplicate
          </Button>
          <Button onClick={onDelete} className="text-danger hover:border-danger/40 hover:bg-danger-soft">
            <Trash2 className="size-4" aria-hidden /> Remove
          </Button>
        </div>
      </Section>
    </div>
  );
}

export function RoomProperties({
  name,
  roomWidth,
  roomLength,
  analysis,
  itemCount,
  issues,
  doorCount,
  onChange,
  onSelectIssue,
  onAddDoor,
}: {
  name: string;
  roomWidth: number;
  roomLength: number;
  analysis: LayoutAnalysis;
  itemCount: number;
  issues: Issue[];
  onChange: (patch: { name?: string; roomWidth?: number; roomLength?: number }) => void;
  onSelectIssue: (itemId: string) => void;
  doorCount: number;
  onAddDoor: () => void;
}) {
  const problems = issues.filter((i) => i.severity === "problem");
  const headsUps = issues.filter((i) => i.severity === "heads-up");
  const [nameText, setNameText] = useState(name);
  const [nameErr, setNameErr] = useState<string | null>(null);
  // Follow outside changes (undo/redo) by adjusting state during render, not in an effect.
  const [syncedName, setSyncedName] = useState(name);
  if (syncedName !== name) {
    setSyncedName(name);
    setNameText(name);
  }
  const commitName = () => {
    const err = validateName(nameText, "Project name");
    setNameErr(err);
    if (!err && nameText.trim() !== name) onChange({ name: nameText.trim() });
  };

  return (
    <div>
      <Section>
        <div className="flex items-center gap-2 text-navy">
          <Ruler className="size-4 text-steel" aria-hidden />
          <h2 className="text-[15px] font-semibold">Room</h2>
        </div>
        <p className="mt-1 text-[12.5px] text-muted">Select a piece of furniture to edit it.</p>
      </Section>

      <Section title="Project">
        <Field label="Name" htmlFor="room-name" error={nameErr}>
          <TextInput
            id="room-name"
            value={nameText}
            maxLength={LIMITS.nameMax}
            invalid={!!nameErr}
            className="h-9"
            onChange={(e) => setNameText(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </Field>
      </Section>

      <Section title="Dimensions">
        <div className="grid grid-cols-2 gap-3">
          <NumberField id="room-w" label="Width (X)" value={roomWidth} min={LIMITS.roomMin} max={LIMITS.roomMax} requirePositive onCommit={(v) => onChange({ roomWidth: v })} />
          <NumberField id="room-l" label="Length (Y)" value={roomLength} min={LIMITS.roomMin} max={LIMITS.roomMax} requirePositive onCommit={(v) => onChange({ roomLength: v })} />
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            { k: "Area", v: fmtArea(analysis.totalArea) },
            { k: "Items", v: String(itemCount) },
            { k: "Occupied", v: analysis.occupancyPercent === null ? "—" : fmtPercent(analysis.occupancyPercent) },
          ].map((s) => (
            <div key={s.k} className="rounded-lg bg-paper px-2 py-2 ring-1 ring-line">
              <dt className="text-[11px] text-muted">{s.k}</dt>
              <dd className="mt-0.5 text-[13.5px] font-semibold text-navy tnum">{s.v}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Layout check">
        {problems.length === 0 ? (
          <p className="flex items-center gap-2 text-[13px] text-ok">
            <CircleCheck className="size-4" aria-hidden /> Everything fits, nothing overlaps.
          </p>
        ) : (
          <>
            <Badge tone="danger" className="mb-2.5">
              <TriangleAlert className="size-3" aria-hidden /> {problems.length} to fix · saved as draft
            </Badge>
            <IssueList issues={problems} onSelect={onSelectIssue} />
          </>
        )}
        {headsUps.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-[12px] font-medium text-amber">Heads-up (doesn't block anything)</p>
            <IssueList issues={headsUps} onSelect={onSelectIssue} />
          </div>
        )}
        {doorCount === 0 && (
          <div className="mt-3 flex items-start gap-2.5 rounded-lg bg-amber-soft/70 px-3 py-2.5 text-[12.5px] text-ink">
            <DoorOpen className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-navy">No door marked yet</p>
              <p className="mt-0.5 text-muted">Mark the door so you can see where its swing needs to stay clear.</p>
              <Button size="sm" variant="secondary" className="mt-2 h-8" onClick={onAddDoor}>
                Add door
              </Button>
            </div>
          </div>
        )}
      </Section>

      <Section className="border-b-0">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-medium text-steel">
            <Keyboard className="size-4" aria-hidden /> Keyboard shortcuts
          </summary>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12.5px]">
            {[
              ["← ↑ → ↓", "Nudge 1 cm (Shift: 10 cm)"],
              ["R", "Rotate 90° · flip a door"],
              ["Ctrl D", "Duplicate"],
              ["Delete", "Remove"],
              ["Ctrl Z", "Undo"],
              ["Ctrl ⇧ Z", "Redo"],
              ["Ctrl S", "Save"],
              ["Esc", "Deselect"],
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt>
                  <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-sans text-[11px] text-navy">{k}</kbd>
                </dt>
                <dd className="text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </details>
      </Section>
    </div>
  );
}

function IssueNote({ issue, action }: { issue: Issue; action?: { label: string; onClick: () => void } }) {
  const problem = issue.severity === "problem";
  return (
    <li className={cx("flex items-start gap-2 rounded-md px-2.5 py-1.5 text-[12.5px]", problem ? "bg-danger-soft text-danger" : "bg-amber-soft text-amber")}>
      {problem ? <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> : <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
      <span className="min-w-0 flex-1">{issue.text}</span>
      {action && (
        <button type="button" onClick={action.onClick} className="-my-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[12px] font-semibold text-navy shadow-sm ring-1 ring-line hover:ring-bluegray">
          <Move className="size-3" aria-hidden /> {action.label}
        </button>
      )}
    </li>
  );
}

function IssueList({ issues, onSelect }: { issues: Issue[]; onSelect: (id: string) => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {issues.map((i) => {
        const problem = i.severity === "problem";
        return (
          <li key={i.key}>
            <button
              type="button"
              onClick={() => onSelect(i.itemIds[0]!)}
              className={cx("flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] text-ink transition", problem ? "hover:bg-danger-soft" : "hover:bg-amber-soft")}
            >
              {problem ? <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden /> : <Info className="mt-0.5 size-3.5 shrink-0 text-amber" aria-hidden />}
              {i.text}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const WALL_LABEL: Record<Wall, string> = { top: "Top", right: "Right", bottom: "Bottom", left: "Left" };

export function OpeningProperties({
  opening,
  label,
  room,
  blockedBy,
  onChange,
  onDelete,
}: {
  opening: Opening;
  label: string;
  room: { width: number; length: number };
  blockedBy: string[];
  onChange: (patch: Partial<Opening>) => void;
  onDelete: () => void;
}) {
  const len = wallLength(opening.wall, room);
  const horizontal = opening.wall === "top" || opening.wall === "bottom";
  const isDoor = opening.kind === "door";
  const fromLabel = horizontal ? "From left corner" : "From top corner";
  const setWall = (wall: Wall) => {
    const l = wallLength(wall, room);
    const width = Math.min(opening.width, l);
    onChange({ wall, width, offset: Math.min(Math.max(0, opening.offset), Math.round((l - width) * 1000) / 1000) });
  };
  return (
    <div>
      <Section>
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-lg border border-line bg-paper text-steel">
            <OpeningGlyph kind={opening.kind} />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold text-navy">{label}</h2>
            <p className="text-[12.5px] text-muted">
              {isDoor ? "The shaded area is the door's swing. Keep it clear." : "Windows sit in the wall; they don't take floor space."}
            </p>
          </div>
        </div>
        {blockedBy.length > 0 && (
          <p className="mt-3 flex items-start gap-2 rounded-md bg-amber-soft px-2.5 py-1.5 text-[12.5px] text-amber">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {blockedBy.join(", ")} {blockedBy.length === 1 ? "is" : "are"} in the way of this door.
          </p>
        )}
      </Section>

      <Section title="Wall">
        <Segmented<Wall> label="Wall" value={opening.wall} onChange={setWall} options={WALLS.map((w) => ({ value: w, label: WALL_LABEL[w] }))} />
        <p className="mt-2 text-[12px] text-muted">Tip: drag it on the plan to slide it along a wall or onto another one.</p>
      </Section>

      <Section title="Size & position">
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            key={`w-${opening.wall}`}
            id="op-w"
            label="Width"
            value={opening.width}
            min={LIMITS.openingMin}
            max={Math.min(LIMITS.openingMax, len)}
            requirePositive
            onCommit={(v) => onChange({ width: v, offset: Math.min(opening.offset, Math.round((len - v) * 1000) / 1000) })}
          />
          <NumberField
            key={`o-${opening.wall}`}
            id="op-o"
            label={fromLabel}
            value={opening.offset}
            min={0}
            max={Math.max(0, Math.round((len - opening.width) * 1000) / 1000)}
            onCommit={(v) => onChange({ offset: v })}
          />
        </div>
      </Section>

      {isDoor && (
        <Section title="Hinge side">
          <div className="flex items-center gap-2">
            <Segmented<Opening["hinge"]>
              className="flex-1"
              label="Hinge side"
              value={opening.hinge}
              onChange={(v) => onChange({ hinge: v })}
              options={[
                { value: "start", label: horizontal ? "Left" : "Top" },
                { value: "end", label: horizontal ? "Right" : "Bottom" },
              ]}
            />
            <Button size="sm" variant="secondary" onClick={() => onChange({ hinge: opening.hinge === "start" ? "end" : "start" })} aria-label="Flip door" title="Flip (R)" className="h-10 px-2.5">
              <FlipHorizontal2 className="size-4" aria-hidden />
            </Button>
          </div>
        </Section>
      )}

      <Section className="border-b-0">
        <Button onClick={onDelete} className="w-full text-danger hover:border-danger/40 hover:bg-danger-soft">
          <Trash2 className="size-4" aria-hidden /> Remove {isDoor ? "door" : "window"}
        </Button>
      </Section>
    </div>
  );
}

export function OpeningGlyph({ kind, size = 30 }: { kind: Opening["kind"]; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden>
      {kind === "door" ? (
        <>
          <path d="M3 27h6M23 27h6" strokeWidth={3} />
          <path d="M9 27V8" strokeWidth={2} strokeLinecap="round" />
          <path d="M9 8a19 19 0 0 1 14 19" strokeDasharray="3 2.5" />
        </>
      ) : (
        <>
          <rect x="3" y="13" width="26" height="6" fill="#EAF2F8" />
          <path d="M3 16h26" />
        </>
      )}
    </svg>
  );
}
