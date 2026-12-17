import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useBlocker, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  ChartPie,
  CircleCheck,
  Copy,
  Magnet,
  Maximize,
  Plus,
  Redo2,
  RotateCw,
  Save,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { PlacedItem, Project, Rotation } from "../../types";
import { useStore, type ProjectDraft } from "../../store/AppStore";
import { analyzeLayout, roundMm, snapTo } from "../../lib/geometry";
import { LIMITS } from "../../lib/validation";
import { fmtDims } from "../../lib/format";
import { LogoMark } from "../../components/Logo";
import { TopBar } from "../../components/AppShell";
import { Badge, Button, Dialog, IconButton, Menu, Sheet, cx, useToast } from "../../components/ui";
import { CatalogPanel } from "./CatalogPanel";
import { ItemProperties, RoomProperties } from "./PropertiesPanel";
import { EditorCanvas, SNAP_STEP, clampZoom, type View } from "./EditorCanvas";
import { describeIssues, itemLabels } from "./issues";
import { useHistory } from "./useHistory";
import { NotFoundPage } from "../../components/NotFoundPage";

function useMediaQuery(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

const toDraft = (p: Project): ProjectDraft => ({ name: p.name, roomWidth: p.roomWidth, roomLength: p.roomLength, items: p.items });
const nextRotation = (r: Rotation): Rotation => (((r + 90) % 360) as Rotation);

export default function EditorPage() {
  const { projectId } = useParams();
  const { getProject } = useStore();
  const project = getProject(projectId ?? "");
  if (!project) return <NotFoundPage title="Project not found" message="This project doesn't exist or you don't have access to it." />;
  return <Editor key={project.id} project={project} />;
}

function Editor({ project }: { project: Project }) {
  const { furnitureById, categoryById, saveProject } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useMediaQuery("(min-width: 1024px)");

  const saved = useMemo(() => toDraft(project), [project]);
  const history = useHistory<ProjectDraft>(saved);
  const draft = history.present;
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [snap, setSnap] = useState(() => localStorage.getItem("bp-snap") === "1");
  const [view, setViewState] = useState<View>({ zoom: 1, panX: 0, panY: 0 });
  const setView = useCallback((fn: (v: View) => View) => setViewState(fn), []);
  const [saving, setSaving] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [propsOpen, setPropsOpen] = useState(false);
  const skipGuard = useRef(false);

  useEffect(() => localStorage.setItem("bp-snap", snap ? "1" : "0"), [snap]);

  const room = { width: draft.roomWidth, length: draft.roomLength };
  const analysis = useMemo(() => analyzeLayout({ width: draft.roomWidth, length: draft.roomLength }, draft.items), [draft.roomWidth, draft.roomLength, draft.items]);
  const labels = useMemo(() => itemLabels(draft.items, furnitureById), [draft.items, furnitureById]);
  const issues = useMemo(() => describeIssues(draft.items, analysis, labels, room), [draft.items, analysis, labels, room.width, room.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const selected = draft.items.find((i) => i.id === selectedId) ?? null;

  // If the selected item disappears (undo/delete), clear selection.
  useEffect(() => {
    if (selectedId && !draft.items.some((i) => i.id === selectedId)) setSelectedId(null);
  }, [draft.items, selectedId]);

  // ----- editing operations -----
  const updateItem = useCallback(
    (id: string, patch: Partial<PlacedItem>) =>
      history.set((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
    [history],
  );
  const liveEdit = useCallback(
    (id: string, patch: Partial<PlacedItem>) =>
      history.replace((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
    [history],
  );

  const addItem = (furnitureId: string, at?: { x: number; y: number }) => {
    const f = furnitureById.get(furnitureId);
    if (!f || f.status !== "active") return;
    if (draft.items.length >= LIMITS.maxItems) {
      toast.push({ tone: "danger", title: "Item limit reached", description: `A project can hold up to ${LIMITS.maxItems} items.` });
      return;
    }
    const pos = (v: number) => (snap ? snapTo(v, SNAP_STEP) : roundMm(v));
    let x = at ? at.x - f.defaultWidth / 2 : (draft.roomWidth - f.defaultWidth) / 2;
    let y = at ? at.y - f.defaultLength / 2 : (draft.roomLength - f.defaultLength) / 2;
    if (!at) {
      // cascade so repeated adds don't stack exactly
      const stacked = draft.items.filter((i) => Math.abs(i.x - pos(x)) < 0.3 && Math.abs(i.y - pos(y)) < 0.3).length;
      x += stacked * 0.15;
      y += stacked * 0.15;
    }
    const item: PlacedItem = { id: crypto.randomUUID(), furnitureId, x: pos(x), y: pos(y), width: f.defaultWidth, length: f.defaultLength, rotation: 0 };
    history.set((d) => ({ ...d, items: [...d.items, item] }));
    setSelectedId(item.id);
    setCatalogOpen(false);
  };

  const removeItem = (id: string) => {
    history.set((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));
    setSelectedId(null);
    setPropsOpen(false);
  };

  const duplicateItem = (id: string) => {
    const src = draft.items.find((i) => i.id === id);
    if (!src) return;
    if (draft.items.length >= LIMITS.maxItems) return;
    const copy = { ...src, id: crypto.randomUUID(), x: roundMm(src.x + 0.2), y: roundMm(src.y + 0.2) };
    history.set((d) => ({ ...d, items: [...d.items, copy] }));
    setSelectedId(copy.id);
  };

  const rotateItem = (id: string) => {
    const it = draft.items.find((i) => i.id === id);
    if (it) updateItem(id, { rotation: nextRotation(it.rotation) });
  };

  // ----- save / navigation -----
  const save = useCallback(async (): Promise<boolean> => {
    setSaving(true);
    try {
      await saveProject(project.id, draft);
      toast.push(
        analysis.isValid
          ? { tone: "ok", title: "Project saved" }
          : {
              tone: "info",
              title: "Saved as a draft",
              description: `${analysis.issueCount} layout issue${analysis.issueCount === 1 ? "" : "s"} still need fixing. The layout is marked invalid until then.`,
            },
      );
      return true;
    } catch (e) {
      toast.push({ tone: "danger", title: "Save failed", description: (e as Error).message, action: { label: "Try again", onClick: () => void save() } });
      return false;
    } finally {
      setSaving(false);
    }
  }, [saveProject, project.id, draft, analysis.isValid, analysis.issueCount, toast]);

  const goAnalyze = async () => {
    if (dirty && !(await save())) return;
    skipGuard.current = true;
    navigate(`/projects/${project.id}/analysis`);
  };

  const blocker = useBlocker(({ currentLocation, nextLocation }) => !skipGuard.current && dirty && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  // ----- keyboard shortcuts -----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
        return;
      }
      if (mod && k === "y") {
        e.preventDefault();
        history.redo();
        return;
      }
      if (mod && k === "s") {
        e.preventDefault();
        if (!saving) void save();
        return;
      }
      if (e.key === "Escape") {
        setSelectedId(null);
        return;
      }
      if (!selected) return;
      if (mod && k === "d") {
        e.preventDefault();
        duplicateItem(selected.id);
      } else if (!mod && k === "r") {
        e.preventDefault();
        rotateItem(selected.id);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        removeItem(selected.id);
      } else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 0.1 : 0.01;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        updateItem(selected.id, { x: roundMm(selected.x + dx), y: roundMm(selected.y + dy) });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const zoomBy = (f: number) => setView((v) => ({ ...v, zoom: clampZoom(v.zoom * f) }));
  const fit = () => setView(() => ({ zoom: 1, panX: 0, panY: 0 }));

  const selectedFurniture = selected ? furnitureById.get(selected.furnitureId) : undefined;
  const selectedIssues = selected ? issues.filter((i) => i.itemIds.includes(selected.id)) : [];

  const itemPanel = selected ? (
    <ItemProperties
      key={selected.id}
      item={selected}
      furniture={selectedFurniture}
      categoryName={categoryById.get(selectedFurniture?.categoryId ?? "")?.name ?? ""}
      label={labels.get(selected.id) ?? ""}
      issues={selectedIssues}
      onChange={(p) => updateItem(selected.id, p)}
      onRotate={() => rotateItem(selected.id)}
      onDuplicate={() => duplicateItem(selected.id)}
      onDelete={() => removeItem(selected.id)}
    />
  ) : null;

  const roomPanel = (
    <RoomProperties
      name={draft.name}
      roomWidth={draft.roomWidth}
      roomLength={draft.roomLength}
      analysis={analysis}
      itemCount={draft.items.length}
      issues={issues}
      onChange={(p) => history.set((d) => ({ ...d, ...p }))}
      onSelectIssue={(id) => {
        setSelectedId(id);
        if (!desktop) setPropsOpen(true);
      }}
    />
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-paper">
      <TopBar
        className="px-2 sm:px-4"
        right={
          <>
            <IssuesChip issues={issues} onSelect={(id) => setSelectedId(id)} />
            <Button variant="secondary" size="sm" onClick={goAnalyze} disabled={saving} className="h-9" aria-label="Space analysis">
              <ChartPie className="size-4" aria-hidden />
              <span className="hidden md:inline">Analyze</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => void save()} loading={saving} className="h-9" title="Save (Ctrl+S)">
              {!saving && <Save className="size-4" aria-hidden />}
              <span className="hidden sm:inline">Save</span>
            </Button>
          </>
        }
      >
        <IconButton label="Back to my projects" onClick={() => navigate("/projects")}>
          <ArrowLeft className="size-4" />
        </IconButton>
        <Link to="/projects" className="hidden rounded-lg sm:block" aria-label="My projects">
          <LogoMark />
        </Link>
        <span className="hidden text-bluegray sm:inline" aria-hidden>/</span>
        <div className="min-w-0">
          <h1 className="truncate text-[14.5px] font-semibold text-navy">{draft.name}</h1>
          <p className="flex items-center gap-1.5 text-[12px] text-muted tnum">
            <span className="hidden sm:inline">{fmtDims(draft.roomWidth, draft.roomLength)} ·</span>
            <SaveStatus saving={saving} dirty={dirty} />
          </p>
        </div>
      </TopBar>

      <div className="flex min-h-0 flex-1">
        {desktop && (
          <aside className="w-[272px] shrink-0 border-r border-line bg-white" aria-label="Furniture catalog">
            <CatalogPanel onAdd={(id) => addItem(id)} />
          </aside>
        )}

        <main className="bp-grid relative min-w-0 flex-1" aria-label="Room editor">
          <EditorCanvas
            roomWidth={draft.roomWidth}
            roomLength={draft.roomLength}
            items={draft.items}
            furnitureById={furnitureById}
            labels={labels}
            analysis={analysis}
            selectedId={selectedId}
            onSelect={setSelectedId}
            snap={snap}
            view={view}
            setView={setView}
            onBeginEdit={history.checkpoint}
            onLiveEdit={liveEdit}
            onDropFurniture={(id, x, y) => addItem(id, { x, y })}
            compact={!desktop}
          />

          {draft.items.length === 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center px-6">
              <div className="rounded-xl border border-dashed border-bluegray bg-white/90 px-5 py-4 text-center shadow-panel backdrop-blur">
                <p className="text-sm font-semibold text-navy">Your room is empty</p>
                <p className="mt-1 text-[13px] text-muted">{desktop ? "Pick furniture from the catalog on the left." : "Tap Add to choose furniture."}</p>
              </div>
            </div>
          )}

          {/* Mobile: selected item chip */}
          {!desktop && selected && !propsOpen && (
            <div className="absolute inset-x-0 top-12 flex justify-center px-3">
              <button
                type="button"
                onClick={() => setPropsOpen(true)}
                className="anim-pop flex items-center gap-2 rounded-full border border-line bg-white py-1.5 pr-3 pl-3.5 text-[13px] font-medium text-navy shadow-float"
              >
                {selectedIssues.length > 0 && <TriangleAlert className="size-3.5 text-danger" aria-hidden />}
                {labels.get(selected.id)}
                <span className="text-steel">· Edit</span>
              </button>
            </div>
          )}

          {/* Mobile: zoom + snap stack */}
          {!desktop && (
            <div className="absolute top-3 right-3 flex flex-col items-center gap-0.5 rounded-xl border border-line bg-white p-1 shadow-float">
              <IconButton label="Zoom in" onClick={() => zoomBy(1.25)} disabled={view.zoom >= 5.9}>
                <ZoomIn className="size-[18px]" />
              </IconButton>
              <button type="button" onClick={fit} title="Fit room to screen" aria-label="Fit room to screen" className="h-7 w-9 rounded-md text-[11px] font-semibold text-navy hover:bg-mist/60 tnum">
                {Math.round(view.zoom * 100)}%
              </button>
              <IconButton label="Zoom out" onClick={() => zoomBy(1 / 1.25)} disabled={view.zoom <= 0.26}>
                <ZoomOut className="size-[18px]" />
              </IconButton>
              <span className="my-0.5 h-px w-6 bg-line" aria-hidden />
              <IconButton label={snap ? "Snap to grid: on" : "Snap to grid: off"} active={snap} onClick={() => setSnap((s) => !s)}>
                <Magnet className="size-[18px]" />
              </IconButton>
            </div>
          )}

          {/* Floating toolbar */}
          <div className="absolute inset-x-0 bottom-4 flex justify-center px-2">
            <div role="toolbar" aria-label="Editor tools" className="scrollbar-thin flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-line bg-white p-1 shadow-float">
              {!desktop && (
                <>
                  <Button variant="primary" size="sm" className="h-9" onClick={() => setCatalogOpen(true)}>
                    <Plus className="size-4" aria-hidden /> Add
                  </Button>
                  <Divider />
                </>
              )}
              <IconButton label="Undo (Ctrl+Z)" onClick={history.undo} disabled={!history.canUndo}>
                <Undo2 className="size-[18px]" />
              </IconButton>
              <IconButton label="Redo (Ctrl+Shift+Z)" onClick={history.redo} disabled={!history.canRedo}>
                <Redo2 className="size-[18px]" />
              </IconButton>
              <Divider />
              <IconButton label="Rotate 90° (R)" disabled={!selected} onClick={() => selected && rotateItem(selected.id)}>
                <RotateCw className="size-[18px]" />
              </IconButton>
              <IconButton label="Duplicate (Ctrl+D)" disabled={!selected} onClick={() => selected && duplicateItem(selected.id)}>
                <Copy className="size-[18px]" />
              </IconButton>
              <IconButton label="Remove (Delete)" disabled={!selected} onClick={() => selected && removeItem(selected.id)} className="hover:text-danger">
                <Trash2 className="size-[18px]" />
              </IconButton>
              {desktop && (
                <>
                  <Divider />
                  <IconButton label={snap ? "Snap to grid: on" : "Snap to grid: off"} active={snap} onClick={() => setSnap((s) => !s)}>
                    <Magnet className="size-[18px]" />
                  </IconButton>
                  <Divider />
                  <IconButton label="Zoom out" onClick={() => zoomBy(1 / 1.25)} disabled={view.zoom <= 0.26}>
                    <ZoomOut className="size-[18px]" />
                  </IconButton>
                  <button type="button" onClick={fit} title="Fit room to screen" className="h-9 min-w-14 rounded-lg px-1.5 text-[12.5px] font-semibold text-navy hover:bg-mist/60 tnum">
                    {Math.round(view.zoom * 100)}%
                  </button>
                  <IconButton label="Zoom in" onClick={() => zoomBy(1.25)} disabled={view.zoom >= 5.9}>
                    <ZoomIn className="size-[18px]" />
                  </IconButton>
                  <IconButton label="Fit room to screen" onClick={fit}>
                    <Maximize className="size-[18px]" />
                  </IconButton>
                </>
              )}
              {!desktop && (
                <>
                  <Divider />
                  <IconButton label={selected ? "Item properties" : "Room properties"} onClick={() => setPropsOpen(true)}>
                    <SlidersHorizontal className="size-[18px]" />
                  </IconButton>
                </>
              )}
            </div>
          </div>
        </main>

        {desktop && (
          <aside className="scrollbar-thin w-[300px] shrink-0 overflow-y-auto border-l border-line bg-white" aria-label={selected ? "Item properties" : "Room properties"}>
            {itemPanel ?? roomPanel}
          </aside>
        )}
      </div>

      {!desktop && (
        <>
          <Sheet open={catalogOpen} onClose={() => setCatalogOpen(false)} title="Add furniture">
            <div className="h-[60dvh]">
              <CatalogPanel onAdd={(id) => addItem(id)} />
            </div>
          </Sheet>
          <Sheet open={propsOpen} onClose={() => setPropsOpen(false)} title={selected ? "Item" : "Room"} modal={false} maxHeight="46dvh">
            {itemPanel ?? roomPanel}
          </Sheet>
        </>
      )}

      <Dialog
        open={blocker.state === "blocked"}
        onClose={() => blocker.reset?.()}
        size="sm"
        title="You have unsaved changes"
        description="Save your layout before leaving, or your latest changes will be lost."
        footer={
          <>
            <Button onClick={() => blocker.reset?.()}>Stay</Button>
            <Button variant="ghost" className="text-danger hover:bg-danger-soft" onClick={() => blocker.proceed?.()}>
              Leave without saving
            </Button>
            <Button
              variant="primary"
              loading={saving}
              onClick={async () => {
                if (await save()) blocker.proceed?.();
              }}
            >
              Save & leave
            </Button>
          </>
        }
      />
    </div>
  );
}

const Divider = () => <span className="mx-1 h-6 w-px shrink-0 bg-line" aria-hidden />;

function SaveStatus({ saving, dirty }: { saving: boolean; dirty: boolean }) {
  if (saving) return <span>Saving…</span>;
  if (dirty)
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-amber">
        <span className="size-1.5 rounded-full bg-amber" aria-hidden /> Unsaved changes
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-ok">
      <CircleCheck className="size-3" aria-hidden /> Saved
    </span>
  );
}

function IssuesChip({ issues, onSelect }: { issues: ReturnType<typeof describeIssues>; onSelect: (id: string) => void }) {
  if (issues.length === 0)
    return (
      <span className="hidden sm:block">
        <Badge tone="ok" className="h-7 px-2.5">
          <CircleCheck className="size-3.5" aria-hidden /> Layout OK
        </Badge>
      </span>
    );
  return (
    <Menu
      className="w-80"
      trigger={(t) => (
        <button {...t} type="button" className={cx("inline-flex h-8 items-center gap-1.5 rounded-full bg-danger-soft px-2.5 text-[12.5px] font-semibold text-danger transition hover:ring-2 hover:ring-danger/20")}>
          <TriangleAlert className="size-3.5" aria-hidden />
          {issues.length}
          <span className="hidden sm:inline">issue{issues.length === 1 ? "" : "s"}</span>
        </button>
      )}
    >
      {(close) => (
        <>
          <p className="label-caps px-2.5 pt-1.5 pb-2">Placement issues</p>
          {issues.map((i) => (
            <button
              key={i.key}
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onSelect(i.itemIds[0]!);
              }}
              className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-ink hover:bg-danger-soft"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden />
              {i.text}
            </button>
          ))}
        </>
      )}
    </Menu>
  );
}
