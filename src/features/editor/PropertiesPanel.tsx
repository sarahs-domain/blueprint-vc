import { useEffect, useState } from "react";
import { CircleCheck, Copy, Keyboard, RotateCw, Ruler, Trash2, TriangleAlert, Undo } from "lucide-react";
import type { Furniture, PlacedItem, Rotation } from "../../types";
import { ROTATIONS } from "../../types";
import { footprint, type LayoutAnalysis } from "../../lib/geometry";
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
            <SymbolIcon name={furniture?.name ?? ""} w={item.width} l={item.length} size={38} />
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
              <li key={i.key} className="flex items-start gap-2 rounded-md bg-danger-soft px-2.5 py-1.5 text-[12.5px] text-danger">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {i.text}
              </li>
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
  onChange,
  onSelectIssue,
}: {
  name: string;
  roomWidth: number;
  roomLength: number;
  analysis: LayoutAnalysis;
  itemCount: number;
  issues: Issue[];
  onChange: (patch: { name?: string; roomWidth?: number; roomLength?: number }) => void;
  onSelectIssue: (itemId: string) => void;
}) {
  const [nameText, setNameText] = useState(name);
  const [nameErr, setNameErr] = useState<string | null>(null);
  useEffect(() => setNameText(name), [name]);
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
        {issues.length === 0 ? (
          <p className="flex items-center gap-2 text-[13px] text-ok">
            <CircleCheck className="size-4" aria-hidden /> No overlaps or out-of-bounds items.
          </p>
        ) : (
          <>
            <Badge tone="danger" className="mb-2.5">
              <TriangleAlert className="size-3" aria-hidden /> {issues.length} issue{issues.length === 1 ? "" : "s"} · saved as draft
            </Badge>
            <ul className="flex flex-col gap-1">
              {issues.map((i) => (
                <li key={i.key}>
                  <button
                    type="button"
                    onClick={() => onSelectIssue(i.itemIds[0]!)}
                    className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] text-ink transition hover:bg-danger-soft"
                  >
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden />
                    {i.text}
                  </button>
                </li>
              ))}
            </ul>
          </>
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
              ["R", "Rotate 90°"],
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
