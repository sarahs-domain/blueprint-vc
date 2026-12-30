import { useState, type FormEvent } from "react";
import { Archive, ArchiveRestore, Check, Pencil, Plus, Search, Tag, X } from "lucide-react";
import { useStore } from "../../store/AppStore";
import { AppShell } from "../../components/AppShell";
import { SYMBOLS, SYMBOL_LABELS, SymbolIcon, isSymbolKind, symbolFor } from "../../components/FurnitureSymbol";
import { Badge, Button, Dialog, Field, IconButton, Segmented, Select, TextInput, cx, useToast } from "../../components/ui";
import { fmtCmDims } from "../../lib/format";
import { LIMITS, parseNumber, validateName, validateRange } from "../../lib/validation";
import { roundMm } from "../../lib/geometry";
import type { Category, Furniture } from "../../types";

type Tab = "items" | "categories";

export default function CatalogAdminPage() {
  const [tab, setTab] = useState<Tab>("items");
  const { furniture, categories } = useStore();
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label-caps !text-bluegray">Administration</p>
            <h1 className="mt-1.5 text-[28px] leading-tight font-semibold tracking-[-0.02em] text-white sm:text-[32px]">Furniture catalog</h1>
            <p className="mt-1 text-sm text-bluegray">
              {furniture.filter((f) => f.status === "active").length} active items in {categories.filter((c) => c.active).length} categories. Retired items stay in existing layouts.
            </p>
          </div>
          <Segmented<Tab>
            className="w-full sm:w-72"
            label="Catalog section"
            dark
            value={tab}
            onChange={setTab}
            options={[
              { value: "items", label: "Items" },
              { value: "categories", label: "Categories" },
            ]}
          />
        </div>
        {tab === "items" ? <ItemsTab /> : <CategoriesTab />}
      </div>
    </AppShell>
  );
}

/* ---------------- Items ---------------- */

function ItemsTab() {
  const { furniture, categories, categoryById, furnitureUsage: usage, setFurnitureStatus } = useStore();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [editing, setEditing] = useState<Furniture | "new" | null>(null);
  const [retiring, setRetiring] = useState<Furniture | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = furniture
    .filter((f) => (cat === "all" || f.categoryId === cat) && (status === "all" || f.status === status) && f.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (categoryById.get(a.categoryId)?.name ?? "").localeCompare(categoryById.get(b.categoryId)?.name ?? "") || a.name.localeCompare(b.name));

  const toggle = async (f: Furniture, next: Furniture["status"]) => {
    setBusy(true);
    try {
      await setFurnitureStatus(f.id, next);
      toast.push({ tone: "ok", title: next === "inactive" ? `“${f.name}” retired` : `“${f.name}” is active again` });
      setRetiring(null);
    } catch (e) {
      toast.push({ tone: "danger", title: "Couldn't update item", description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-8 rounded-xl border border-line bg-white shadow-panel">
      <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center">
        <TextInput aria-label="Search items" placeholder="Search items…" leading={<Search className="size-4" aria-hidden />} value={q} onChange={(e) => setQ(e.target.value)} className="md:w-64" />
        <div className="grid grid-cols-2 gap-3 md:flex">
          <Select aria-label="Filter by category" value={cat} onChange={setCat} options={[{ value: "all", label: "All categories" }, ...categories.map((c) => ({ value: c.id, label: c.name + (c.active ? "" : " (inactive)") }))]} />
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(v) => setStatus(v as typeof status)}
            options={[
              { value: "all", label: "All statuses" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </div>
        <Button variant="primary" className="md:ml-auto" onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden /> Add item
        </Button>
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[12px] text-muted">
              <th className="px-4 py-2.5 font-medium">Item</th>
              <th className="px-4 py-2.5 font-medium">Category</th>
              <th className="px-4 py-2.5 font-medium">Dimensions (W × D)</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">In layouts</th>
              <th className="px-4 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((f) => (
              <tr key={f.id} className={cx("transition-colors hover:bg-paper", f.status === "inactive" && "text-muted")}>
                {/* The cell's text is the item name below; the rule can't see text inside nested spans. */}
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <span className={cx("grid size-9 shrink-0 place-items-center rounded-md border border-line bg-paper", f.status === "inactive" ? "text-bluegray" : "text-steel")}>
                      <SymbolIcon name={f.name} symbol={f.symbol} w={f.defaultWidth} l={f.defaultLength} size={28} />
                    </span>
                    <span className={cx("font-medium", f.status === "active" ? "text-ink" : "text-muted")}>{f.name}</span>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-muted">{categoryById.get(f.categoryId)?.name}</td>
                <td className="px-4 py-2.5 text-ink tnum">{fmtCmDims(f.defaultWidth, f.defaultLength)}</td>
                <td className="px-4 py-2.5">
                  <StatusBadge status={f.status} />
                </td>
                <td className="px-4 py-2.5 text-muted tnum">{usage.get(f.id) ?? 0}</td>
                <td className="px-4 py-2.5">
                  <RowActions f={f} onEdit={() => setEditing(f)} onRetire={() => setRetiring(f)} onRestore={() => toggle(f, "active")} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="divide-y divide-line md:hidden">
        {rows.map((f) => (
          <li key={f.id} className="flex items-center gap-3 px-4 py-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md border border-line bg-paper text-steel">
              <SymbolIcon name={f.name} symbol={f.symbol} w={f.defaultWidth} l={f.defaultLength} size={30} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={cx("truncate text-sm font-medium", f.status === "active" ? "text-ink" : "text-muted")}>{f.name}</p>
              <p className="text-[12.5px] text-muted tnum">
                {categoryById.get(f.categoryId)?.name} · {fmtCmDims(f.defaultWidth, f.defaultLength)}
              </p>
              <StatusBadge status={f.status} className="mt-1" />
            </div>
            <RowActions f={f} onEdit={() => setEditing(f)} onRetire={() => setRetiring(f)} onRestore={() => toggle(f, "active")} />
          </li>
        ))}
      </ul>

      {rows.length === 0 && <p className="px-4 py-12 text-center text-sm text-muted">No items match these filters.</p>}

      <ItemDialog key={editing === "new" ? "new" : editing?.id ?? "none"} item={editing} onClose={() => setEditing(null)} />

      <Dialog
        open={!!retiring}
        onClose={() => !busy && setRetiring(null)}
        size="sm"
        title={`Retire “${retiring?.name}”?`}
        description={
          <>
            It will no longer appear in the editor's catalog. {usage.get(retiring?.id ?? "") ?? 0} placed instance
            {(usage.get(retiring?.id ?? "") ?? 0) === 1 ? "" : "s"} in existing layouts will stay exactly as they are. You can reactivate it at any time.
          </>
        }
        footer={
          <>
            <Button onClick={() => setRetiring(null)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="primary" loading={busy} onClick={() => retiring && toggle(retiring, "inactive")}>
              <Archive className="size-4" aria-hidden /> Retire item
            </Button>
          </>
        }
      />
    </section>
  );
}

function StatusBadge({ status, className }: { status: Furniture["status"]; className?: string }) {
  return status === "active" ? (
    <Badge tone="ok" className={className}>
      <span className="size-1.5 rounded-full bg-ok" aria-hidden /> Active
    </Badge>
  ) : (
    <Badge tone="neutral" className={className}>
      <span className="size-1.5 rounded-full border border-steel" aria-hidden /> Inactive
    </Badge>
  );
}

function RowActions({ f, onEdit, onRetire, onRestore }: { f: Furniture; onEdit: () => void; onRetire: () => void; onRestore: () => void }) {
  return (
    <div className="flex items-center justify-end gap-1">
      <IconButton size="sm" label={`Edit ${f.name}`} onClick={onEdit}>
        <Pencil className="size-4" />
      </IconButton>
      {f.status === "active" ? (
        <IconButton size="sm" label={`Retire ${f.name}`} onClick={onRetire}>
          <Archive className="size-4" />
        </IconButton>
      ) : (
        <IconButton size="sm" label={`Reactivate ${f.name}`} onClick={onRestore}>
          <ArchiveRestore className="size-4" />
        </IconButton>
      )}
    </div>
  );
}

function ItemDialog({ item, onClose }: { item: Furniture | "new" | null; onClose: () => void }) {
  const { categories, saveFurniture } = useStore();
  const toast = useToast();
  const existing = item && item !== "new" ? item : null;
  const activeCats = categories.filter((c) => c.active || c.id === existing?.categoryId);
  const [name, setName] = useState(existing?.name ?? "");
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? "");
  const [w, setW] = useState(existing ? String(Math.round(existing.defaultWidth * 100)) : "");
  const [l, setL] = useState(existing ? String(Math.round(existing.defaultLength * 100)) : "");
  const [symbol, setSymbol] = useState<string>(existing?.symbol ?? "");
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);

  const minCm = LIMITS.itemMin * 100;
  const maxCm = LIMITS.itemMax * 100;

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const next = {
      name: validateName(name, "Item name"),
      category: categoryId ? null : "Choose a category.",
      w: validateRange(w, "Width", minCm, maxCm, "cm"),
      l: validateRange(l, "Depth", minCm, maxCm, "cm"),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    try {
      await saveFurniture({
        id: existing?.id,
        name: name.trim(),
        categoryId,
        defaultWidth: roundMm(parseNumber(w)! / 100),
        defaultLength: roundMm(parseNumber(l)! / 100),
        status: existing?.status ?? "active",
        symbol: isSymbolKind(symbol) ? symbol : null,
      });
      toast.push({ tone: "ok", title: existing ? "Item updated" : "Item added to catalog" });
      onClose();
    } catch (err) {
      toast.push({ tone: "danger", title: "Couldn't save item", description: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const wn = parseNumber(w);
  const ln = parseNumber(l);
  const chosen = isSymbolKind(symbol) ? symbol : null;
  const matched = symbolFor(name);
  const symbolHint = chosen
    ? "Used everywhere this item is drawn."
    : !name.trim()
      ? "Matched from the item name once you type one."
      : matched === "generic"
        ? "No drawing matches this name, so it shows a box with its initials. Pick one above if a drawing fits."
        : `Matched from the name: ${SYMBOL_LABELS[matched]}.`;

  return (
    <Dialog
      open={!!item}
      onClose={() => !busy && onClose()}
      title={existing ? "Edit catalog item" : "Add catalog item"}
      description={existing ? "Changes apply to new placements. Furniture already in layouts keeps its own size." : "New items appear in every user's editor catalog."}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} onClick={() => submit()}>
            {existing ? "Save changes" : "Add item"}
          </Button>
        </>
      }
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex gap-4">
          <div className="flex flex-1 flex-col gap-4">
            <Field label="Item name" htmlFor="fi-name" error={errors.name} required>
              <TextInput id="fi-name" value={name} maxLength={LIMITS.nameMax} placeholder="e.g. Small desk" invalid={!!errors.name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Category" htmlFor="fi-cat" error={errors.category} required>
              <Select id="fi-cat" value={categoryId} invalid={!!errors.category} onChange={setCategoryId} options={[{ value: "", label: "Choose a category…" }, ...activeCats.map((c) => ({ value: c.id, label: c.name }))]} />
            </Field>
          </div>
          <div className="hidden w-28 shrink-0 flex-col items-center justify-center gap-2 rounded-lg border border-line bg-paper text-steel sm:flex" aria-hidden>
            {wn && ln && wn > 0 && ln > 0 ? <SymbolIcon name={name} symbol={chosen} w={wn} l={ln} size={72} /> : <span className="text-[12px] text-muted">Preview</span>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Width (X)" htmlFor="fi-w" error={errors.w} required>
            <TextInput id="fi-w" inputMode="decimal" value={w} suffix="cm" placeholder="140" invalid={!!errors.w} onChange={(e) => setW(e.target.value)} />
          </Field>
          <Field label="Depth (Y)" htmlFor="fi-l" error={errors.l} required>
            <TextInput id="fi-l" inputMode="decimal" value={l} suffix="cm" placeholder="70" invalid={!!errors.l} onChange={(e) => setL(e.target.value)} />
          </Field>
        </div>
        <p className="-mt-1 text-[12px] text-muted">Default size for new placements, {minCm}–{maxCm} cm. Stored in meters.</p>
        <Field label="Symbol" htmlFor="fi-sym" hint={symbolHint}>
          <Select
            id="fi-sym"
            value={symbol}
            onChange={setSymbol}
            options={[{ value: "", label: "Automatic (from the name)" }, ...SYMBOLS.map(([value, label]) => ({ value, label }))]}
          />
        </Field>
        <button type="submit" hidden aria-label="Submit" />
      </form>
    </Dialog>
  );
}

/* ---------------- Categories ---------------- */

function CategoriesTab() {
  const { categories, furniture, saveCategory, setCategoryActive } = useStore();
  const toast = useToast();
  const [newName, setNewName] = useState("");
  const [newErr, setNewErr] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editErr, setEditErr] = useState<string | null>(null);
  // "new" or a category id while its request is running; blocks repeat clicks and Enter presses.
  const [pending, setPending] = useState<string | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const err = validateName(newName, "Category name");
    setNewErr(err);
    if (err) return;
    setPending("new");
    try {
      await saveCategory(newName);
      setNewName("");
      toast.push({ tone: "ok", title: "Category added" });
    } catch (x) {
      setNewErr((x as Error).message);
    } finally {
      setPending(null);
    }
  };

  const rename = async (c: Category) => {
    if (pending) return;
    const err = validateName(editName, "Category name");
    setEditErr(err);
    if (err) return;
    setPending(c.id);
    try {
      await saveCategory(editName, c.id);
      setEditId(null);
      toast.push({ tone: "ok", title: "Category renamed" });
    } catch (x) {
      setEditErr((x as Error).message);
    } finally {
      setPending(null);
    }
  };

  const toggle = async (c: Category) => {
    if (pending) return;
    setPending(c.id);
    try {
      await setCategoryActive(c.id, !c.active);
      toast.push({
        tone: "ok",
        title: c.active ? `“${c.name}” deactivated` : `“${c.name}” reactivated`,
        description: c.active ? "Its items are hidden from the editor catalog. Existing layouts are unchanged." : undefined,
      });
    } catch (x) {
      toast.push({ tone: "danger", title: "Couldn't update category", description: (x as Error).message });
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="mt-8 rounded-xl border border-line bg-white shadow-panel">
      <form noValidate onSubmit={add} className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-start">
        <div className="flex-1">
          <TextInput
            aria-label="New category name"
            placeholder="New category name"
            leading={<Tag className="size-4" aria-hidden />}
            value={newName}
            maxLength={LIMITS.nameMax}
            invalid={!!newErr}
            onChange={(e) => setNewName(e.target.value)}
          />
          {newErr && <p className="mt-1.5 text-[12.5px] text-danger" role="alert">{newErr}</p>}
        </div>
        <Button type="submit" variant="primary" loading={pending === "new"}>
          <Plus className="size-4" aria-hidden /> Add category
        </Button>
      </form>
      <ul className="divide-y divide-line">
        {categories.map((c) => {
          const count = furniture.filter((f) => f.categoryId === c.id).length;
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              {editId === c.id ? (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <TextInput
                      aria-label={`Rename ${c.name}`}
                      value={editName}
                      // Focus moves here because the admin just clicked "Rename"; it's the expected next step.
                      // oxlint-disable-next-line jsx-a11y/no-autofocus
                      autoFocus
                      maxLength={LIMITS.nameMax}
                      invalid={!!editErr}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") rename(c);
                        if (e.key === "Escape") setEditId(null);
                      }}
                      className="h-9 max-w-xs flex-1"
                    />
                    <IconButton size="sm" label="Save name" disabled={pending === c.id} onClick={() => rename(c)}>
                      <Check className="size-4" />
                    </IconButton>
                    <IconButton size="sm" label="Cancel" onClick={() => setEditId(null)}>
                      <X className="size-4" />
                    </IconButton>
                  </div>
                  {editErr && <p className="mt-1.5 text-[12.5px] text-danger" role="alert">{editErr}</p>}
                </div>
              ) : (
                <div className="min-w-0 flex-1">
                  <p className={cx("text-sm font-medium", c.active ? "text-ink" : "text-muted")}>{c.name}</p>
                  <p className="text-[12.5px] text-muted">
                    {count} item{count === 1 ? "" : "s"}
                  </p>
                </div>
              )}
              {c.active ? <Badge tone="ok">Active</Badge> : <Badge>Inactive</Badge>}
              {editId !== c.id && (
                <div className="flex items-center gap-1">
                  <IconButton
                    size="sm"
                    label={`Rename ${c.name}`}
                    onClick={() => {
                      setEditId(c.id);
                      setEditName(c.name);
                      setEditErr(null);
                    }}
                  >
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton size="sm" label={c.active ? `Deactivate ${c.name}` : `Reactivate ${c.name}`} disabled={pending === c.id} onClick={() => toggle(c)}>
                    {c.active ? <Archive className="size-4" /> : <ArchiveRestore className="size-4" />}
                  </IconButton>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="border-t border-line px-4 py-3 text-[12px] text-muted">
        Categories are never deleted, so existing catalog items always keep a valid category. Deactivating hides its items from new placements.
      </p>
    </section>
  );
}
