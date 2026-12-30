import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useStore } from "../../store/AppStore";
import { SymbolIcon } from "../../components/FurnitureSymbol";
import { TextInput, cx } from "../../components/ui";
import { fmtCmDims } from "../../lib/format";
import { OpeningGlyph } from "./PropertiesPanel";
import type { Opening } from "../../types";

/** Active catalog only: inactive items or categories never appear here (SPEC FR-05). */
export function CatalogPanel({ onAdd, onAddOpening }: { onAdd: (furnitureId: string) => void; onAddOpening: (kind: Opening["kind"]) => void }) {
  const { furniture, categories } = useStore();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>("all");

  const activeCats = useMemo(() => categories.filter((c) => c.active), [categories]);
  const available = useMemo(() => {
    const ok = new Set(activeCats.map((c) => c.id));
    return furniture.filter((f) => f.status === "active" && ok.has(f.categoryId));
  }, [furniture, activeCats]);

  const q = query.trim().toLowerCase();
  const groups = activeCats
    .filter((c) => cat === "all" || c.id === cat)
    .map((c) => ({ cat: c, items: available.filter((f) => f.categoryId === c.id && (!q || f.name.toLowerCase().includes(q))) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-col gap-3 border-b border-line p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-navy">Furniture</h2>
          <span className="text-[12px] text-muted">{available.length} items</span>
        </div>
        <TextInput
          aria-label="Search furniture"
          placeholder="Search furniture…"
          leading={<Search className="size-4" aria-hidden />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-9"
        />
        <div className="scrollbar-thin -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5" role="tablist" aria-label="Categories">
          {[{ id: "all", name: "All" }, ...activeCats].map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={cat === c.id}
              onClick={() => setCat(c.id)}
              className={cx(
                "h-7 shrink-0 rounded-full border px-3 text-[12.5px] font-medium transition-colors",
                cat === c.id ? "border-navy bg-navy text-white" : "border-line bg-white text-muted hover:border-bluegray hover:text-navy",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-2">
        {!q && cat === "all" && (
          <section className="mb-2">
            <h3 className="label-caps px-2.5 pt-2 pb-1.5">Doors & windows</h3>
            <div className="grid grid-cols-2 gap-1.5 px-1">
              {(["door", "window"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onAddOpening(k)}
                  className="group flex items-center gap-2 rounded-lg border border-line bg-paper px-2 py-1.5 text-left text-[13px] font-medium text-ink transition hover:border-bluegray hover:bg-white"
                  title={`Add a ${k}. It snaps onto a wall.`}
                >
                  <span className="text-steel">
                    <OpeningGlyph kind={k} size={26} />
                  </span>
                  {k === "door" ? "Door" : "Window"}
                  <Plus className="ml-auto size-3.5 text-steel opacity-0 transition group-hover:opacity-100" aria-hidden />
                </button>
              ))}
            </div>
          </section>
        )}
        {groups.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No furniture matches “{query}”.</p>}
        {groups.map((g) => (
          <section key={g.cat.id} className="mb-2">
            <h3 className="label-caps px-2.5 pt-2 pb-1.5">{g.cat.name}</h3>
            <ul className="flex flex-col gap-0.5">
              {g.items.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/x-blueprint-furniture", f.id);
                      e.dataTransfer.effectAllowed = "copy";
                    }}
                    onClick={() => onAdd(f.id)}
                    className="group flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-mist/50"
                    title={`Add ${f.name} (or drag onto the plan)`}
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-md border border-line bg-paper text-steel transition group-hover:border-bluegray group-hover:bg-white">
                      <SymbolIcon name={f.name} symbol={f.symbol} w={f.defaultWidth} l={f.defaultLength} size={32} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-ink">{f.name}</span>
                      <span className="block text-[12px] text-muted tnum">{fmtCmDims(f.defaultWidth, f.defaultLength)}</span>
                    </span>
                    <Plus className="size-4 text-steel opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="hidden border-t border-line px-4 py-2.5 text-[12px] text-muted lg:block">Click to add, or drag onto the plan.</p>
    </div>
  );
}
