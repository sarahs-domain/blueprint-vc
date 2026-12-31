import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from "react-router";
import {
  ArrowLeft,
  ChartPie,
  CircleCheck,
  Copy,
  DoorOpen,
  FlipHorizontal2,
  Info,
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
import type { Opening, PlacedItem, Project, Rotation, Wall } from "../../types";
import { useStore, type ProjectDraft } from "../../store/AppStore";
import { analyzeLayout, roundMm, snapTo, wallLength, type RoomSize } from "../../lib/geometry";
import { LIMITS } from "../../lib/validation";
import { fmtDims } from "../../lib/format";
import { LogoMark } from "../../components/Logo";
import { TopBar } from "../../components/AppShell";
import { Badge, Button, Dialog, IconButton, Menu, Sheet, cx, useToast } from "../../components/ui";
import { CatalogPanel } from "./CatalogPanel";
import { ItemProperties, OpeningGlyph, OpeningProperties, RoomProperties } from "./PropertiesPanel";
import { EditorCanvas, SNAP_STEP, clampZoom, type View } from "./EditorCanvas";
import { describeIssues, itemLabels, openingLabels, type Issue } from "./issues";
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

const toDraft = (p: Project): ProjectDraft => ({ name: p.name, roomWidth: p.roomWidth, roomLength: p.roomLength, items: p.items, openings: p.openings });
const nextRotation = (r: Rotation): Rotation => (((r + 90) % 360) as Rotation);

const OPENING_DEFAULT_WIDTH = { door: 0.9, window: 1.2 } as const;

/** Keep every opening on its wall after the room shrinks. */
function fitOpenings(openings: Opening[], room: RoomSize): Opening[] {
  return openings.map((o) => {
    const len = wallLength(o.wall, room);
    const width = roundMm(Math.min(o.width, len));
    const offset = roundMm(Math.min(Math.max(0, o.offset), len - width));
    return width === o.width && offset === o.offset ? o : { ...o, width, offset };
  });
}

/** Find a free spot for a new door/window: prefer the bottom wall for doors, top for windows, centred, not on top of another opening. */
function findSlot(kind: Opening["kind"], openings: Opening[], room: RoomSize): { wall: Wall; offset: number; width: number } {
  const order: Wall[] = kind === "door" ? ["bottom", "left", "right", "top"] : ["top", "right", "left", "bottom"];
  const width0 = OPENING_DEFAULT_WIDTH[kind];
  for (const wall of order) {
    const len = wallLength(wall, room);
    const width = Math.min(width0, len);
    const taken = openings.filter((o) => o.wall === wall).map((o) => [o.offset - 0.1, o.offset + o.width + 0.1] as const);
    const centre = (len - width) / 2;
    const candidates = [centre, ...Array.from({ length: Math.floor(len / 0.1) + 1 }, (_, i) => i * 0.1)].filter((c) => c >= 0 && c + width <= len + 1e-9);
    candidates.sort((a, b) => Math.abs(a - centre) - Math.abs(b - centre));
    const free = candidates.find((c) => taken.every(([a, b]) => c + width <= a || c >= b));
    if (free !== undefined) return { wall, offset: roundMm(free), width: roundMm(width) };
  }
  const len = wallLength(order[0]!, room);
  const width = Math.min(width0, len);
  return { wall: order[0]!, offset: roundMm((len - width) / 2), width: roundMm(width) };
}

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

  const [searchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const want = searchParams.get("select");
    return want && (project.items.some((i) => i.id === want) || project.openings.some((o) => o.id === want)) ? want : null;
  });
  const skipKey = `bp-openings-skip-${project.id}`;
  const [setupSkipped, setSetupSkipped] = useState(() => localStorage.getItem(skipKey) === "1");
  const [snap, setSnap] = useState(() => localStorage.getItem("bp-snap") === "1");
  const [view, setViewState] = useState<View>({ zoom: 1, panX: 0, panY: 0 });
  const setView = useCallback((fn: (v: View) => View) => setViewState(fn), []);
  const [saving, setSaving] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [propsOpen, setPropsOpen] = useState(false);
  const skipGuard = useRef(false);

  useEffect(() => localStorage.setItem("bp-snap", snap ? "1" : "0"), [snap]);

  const room = { width: draft.roomWidth, length: draft.roomLength };
  const analysis = useMemo(
    () => analyzeLayout({ width: draft.roomWidth, length: draft.roomLength }, draft.items, draft.openings),
    [draft.roomWidth, draft.roomLength, draft.items, draft.openings],
  );
  const labels = useMemo(() => itemLabels(draft.items, furnitureById), [draft.items, furnitureById]);
  const doorLabels = useMemo(() => openingLabels(draft.openings), [draft.openings]);
  const issues = useMemo(
    () => describeIssues(draft.items, analysis, labels, { width: draft.roomWidth, length: draft.roomLength }, doorLabels),
    [draft.items, analysis, labels, doorLabels, draft.roomWidth, draft.roomLength],
  );
  const selected = draft.items.find((i) => i.id === selectedId) ?? null;
  const selectedOpening = draft.openings.find((o) => o.id === selectedId) ?? null;
  // A selection whose item was removed (delete/undo) simply counts as no selection.
  const activeId = selected || selectedOpening ? selectedId : null;
  const doorCount = draft.openings.filter((o) => o.kind === "door").length;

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

  const updateOpening = useCallback(
    (id: string, patch: Partial<Opening>) =>
      history.set((d) => ({ ...d, openings: d.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
    [history],
  );
  const liveEditOpening = useCallback(
    (id: string, patch: Partial<Opening>) =>
      history.replace((d) => ({ ...d, openings: d.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
    [history],
  );

  const addOpening = (kind: Opening["kind"]) => {
    if (draft.openings.length >= LIMITS.maxOpenings) {
      toast.push({ tone: "danger", title: "Limit reached", description: `A room can have up to ${LIMITS.maxOpenings} doors and windows.` });
      return;
    }
    const slot = findSlot(kind, draft.openings, room);
    const o: Opening = { id: crypto.randomUUID(), kind, hinge: "start", ...slot };
    history.set((d) => ({ ...d, openings: [...d.openings, o] }));
    setSelectedId(o.id);
    setCatalogOpen(false);
  };

  const removeOpening = (id: string) => {
    history.set((d) => ({ ...d, openings: d.openings.filter((o) => o.id !== id) }));
    setSelectedId(null);
    setPropsOpen(false);
  };

  const moveInside = (id: string) => {
    const it = draft.items.find((i) => i.id === id);
    if (!it) return;
    const rotated = it.rotation === 90 || it.rotation === 270;
    const w = rotated ? it.length : it.width;
    const h = rotated ? it.width : it.length;
    updateItem(id, {
      x: roundMm(Math.min(Math.max(0, it.x), Math.max(0, draft.roomWidth - w))),
      y: roundMm(Math.min(Math.max(0, it.y), Math.max(0, draft.roomLength - h))),
    });
  };

  const skipSetup = () => {
    localStorage.setItem(skipKey, "1");
    setSetupSkipped(true);
  };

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
  const save = useCallback(async function saveNow(): Promise<boolean> {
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
      toast.push({ tone: "danger", title: "Save failed", description: (e as Error).message, action: { label: "Try again", onClick: () => void saveNow() } });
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
      if (selectedOpening) {
        const o = selectedOpening;
        if (!mod && k === "r" && o.kind === "door") {
          e.preventDefault();
          updateOpening(o.id, { hinge: o.hinge === "start" ? "end" : "start" });
        } else if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          removeOpening(o.id);
        } else if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          const step = (e.shiftKey ? 0.1 : 0.01) * (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1);
          const len = wallLength(o.wall, room);
          updateOpening(o.id, { offset: roundMm(Math.min(Math.max(0, o.offset + step), len - o.width)) });
        }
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

  // Phone: the properties sheet covers the lower part of the canvas. Slide the plan up so the
  // selected item stays visible above it (only as far as needed, never for desktop).
  useEffect(() => {
    if (desktop || !propsOpen || !activeId) return;
    const frame = requestAnimationFrame(() => {
      const el = document.querySelector(`[data-plan-id="${CSS.escape(activeId)}"]`);
      const sheet = document.querySelector("[data-sheet]");
      if (!el || !sheet) return;
      const item = el.getBoundingClientRect();
      const sheetTop = sheet.getBoundingClientRect().top;
      const margin = 16;
      if (item.bottom <= sheetTop - margin) return;
      const top = el.closest("main")?.getBoundingClientRect().top ?? 0;
      // Centre the item in the visible strip between the top of the canvas and the sheet.
      const target = (top + sheetTop) / 2;
      const shift = target - (item.top + item.height / 2);
      setView((v) => ({ ...v, panY: v.panY + shift }));
    });
    return () => cancelAnimationFrame(frame);
  }, [desktop, propsOpen, activeId, setView]);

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
      onMoveInside={() => moveInside(selected.id)}
    />
  ) : selectedOpening ? (
    <OpeningProperties
      key={selectedOpening.id}
      opening={selectedOpening}
      label={doorLabels.get(selectedOpening.id) ?? ""}
      room={room}
      blockedBy={analysis.clearancePairs.filter(([d]) => d === selectedOpening.id).map(([, i]) => labels.get(i) ?? "Item")}
      onChange={(p) => updateOpening(selectedOpening.id, p)}
      onDelete={() => removeOpening(selectedOpening.id)}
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
      doorCount={doorCount}
      onAddDoor={() => addOpening("door")}
      onChange={(p) => history.set((d) => {
        const next = { ...d, ...p };
        return { ...next, openings: fitOpenings(next.openings, { width: next.roomWidth, length: next.roomLength }) };
      })}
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
            <Button variant="secondary" size="sm" onClick={goAnalyze} disabled={saving} className="h-9" title="Space analysis">
              <ChartPie className="size-4" aria-hidden />
              {/* Visible from md up; screen-reader-only below, so the name always matches the visible word. */}
              <span className="sr-only md:not-sr-only">Analyze</span>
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
            <CatalogPanel onAdd={(id) => addItem(id)} onAddOpening={addOpening} />
          </aside>
        )}

        <main className="bp-grid relative min-w-0 flex-1" aria-label="Room editor">
          <EditorCanvas
            roomWidth={draft.roomWidth}
            roomLength={draft.roomLength}
            items={draft.items}
            openings={draft.openings}
            furnitureById={furnitureById}
            labels={labels}
            doorLabels={doorLabels}
            analysis={analysis}
            selectedId={activeId}
            onSelect={setSelectedId}
            snap={snap}
            view={view}
            setView={setView}
            onBeginEdit={history.checkpoint}
            onLiveEdit={liveEdit}
            onLiveEditOpening={liveEditOpening}
            onDropFurniture={(id, x, y) => addItem(id, { x, y })}
            compact={!desktop}
          />

          {/* Once furniture is placed the person has chosen to start there: the card would only cover it. */}
          {draft.openings.length === 0 && draft.items.length === 0 && !setupSkipped ? (
            <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center px-4">
              <section className="anim-pop w-full max-w-sm rounded-2xl border border-bluegray/70 bg-white/95 p-5 text-center shadow-float backdrop-blur" aria-label="Set up doors and windows">
                <div className="mx-auto flex w-fit items-center gap-1 text-steel">
                  <OpeningGlyph kind="door" size={34} />
                  <OpeningGlyph kind="window" size={34} />
                </div>
                <h2 className="mt-2 text-[15.5px] font-semibold text-navy">Start with doors and windows</h2>
                <p className="mt-1 text-[13px] text-muted">
                  They decide where furniture can go. Add them first, then drag each one to its spot on the wall.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button variant="primary" onClick={() => addOpening("door")}>
                    <DoorOpen className="size-4" aria-hidden /> Add door
                  </Button>
                  <Button onClick={() => addOpening("window")}>
                    <Plus className="size-4" aria-hidden /> Add window
                  </Button>
                </div>
                <button type="button" onClick={skipSetup} className="mt-3 text-[12.5px] font-medium text-muted underline-offset-2 hover:text-navy hover:underline">
                  Skip for now
                </button>
              </section>
            </div>
          ) : draft.items.length === 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center px-6">
              <div className="rounded-xl border border-dashed border-bluegray bg-white/90 px-5 py-4 text-center shadow-panel backdrop-blur">
                <p className="text-sm font-semibold text-navy">Your room is empty</p>
                <p className="mt-1 text-[13px] text-muted">{desktop ? "Pick furniture from the catalog on the left." : "Tap Add to choose furniture."}</p>
              </div>
            </div>
          )}

          {/* Mobile: selected item chip, just above the toolbar (at the top it covered the room's width label) */}
          {!desktop && (selected || selectedOpening) && !propsOpen && (
            <div className="absolute inset-x-0 bottom-[4.5rem] flex justify-center px-3">
              <button
                type="button"
                onClick={() => setPropsOpen(true)}
                className="anim-pop flex max-w-full items-center gap-2 rounded-full border border-line bg-white py-1.5 pr-3 pl-3.5 text-[13px] font-medium text-navy shadow-float"
              >
                {selectedIssues.some((i) => i.severity === "problem") && <TriangleAlert className="size-3.5 text-danger" aria-hidden />}
                {selected ? labels.get(selected.id) : doorLabels.get(selectedOpening!.id)}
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
              <button type="button" onClick={fit} title="Fit room to screen" aria-label={`${Math.round(view.zoom * 100)}% zoom: fit room to screen`} className="h-7 w-9 rounded-md text-[11px] font-semibold text-navy hover:bg-mist/60 tnum">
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
              {selectedOpening?.kind === "door" ? (
                <IconButton label="Flip door (R)" onClick={() => updateOpening(selectedOpening.id, { hinge: selectedOpening.hinge === "start" ? "end" : "start" })}>
                  <FlipHorizontal2 className="size-[18px]" />
                </IconButton>
              ) : (
                <IconButton label="Rotate 90° (R)" disabled={!selected} onClick={() => selected && rotateItem(selected.id)}>
                  <RotateCw className="size-[18px]" />
                </IconButton>
              )}
              <IconButton label="Duplicate (Ctrl+D)" disabled={!selected} onClick={() => selected && duplicateItem(selected.id)}>
                <Copy className="size-[18px]" />
              </IconButton>
              <IconButton
                label="Remove (Delete)"
                disabled={!selected && !selectedOpening}
                onClick={() => (selected ? removeItem(selected.id) : selectedOpening && removeOpening(selectedOpening.id))}
                className="hover:text-danger"
              >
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
                  <button type="button" onClick={fit} title="Fit room to screen" aria-label={`${Math.round(view.zoom * 100)}% zoom: fit room to screen`} className="h-9 min-w-14 rounded-lg px-1.5 text-[12.5px] font-semibold text-navy hover:bg-mist/60 tnum">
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
                  <IconButton label={selected || selectedOpening ? "Properties" : "Room properties"} onClick={() => setPropsOpen(true)}>
                    <SlidersHorizontal className="size-[18px]" />
                  </IconButton>
                </>
              )}
            </div>
          </div>
        </main>

        {desktop && (
          <aside className="scrollbar-thin w-[300px] shrink-0 overflow-y-auto border-l border-line bg-white" aria-label={selected || selectedOpening ? "Properties" : "Room properties"}>
            {itemPanel ?? roomPanel}
          </aside>
        )}
      </div>

      {!desktop && (
        <>
          <Sheet open={catalogOpen} onClose={() => setCatalogOpen(false)} title="Add furniture">
            <div className="h-[60dvh]">
              <CatalogPanel onAdd={(id) => addItem(id)} onAddOpening={addOpening} />
            </div>
          </Sheet>
          <Sheet open={propsOpen} onClose={() => setPropsOpen(false)} title={selected ? "Item" : selectedOpening ? (selectedOpening.kind === "door" ? "Door" : "Window") : "Room"} modal={false} maxHeight="46dvh">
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

function IssuesChip({ issues, onSelect }: { issues: Issue[]; onSelect: (id: string) => void }) {
  const problems = issues.filter((i) => i.severity === "problem");
  if (issues.length === 0)
    return (
      <span className="hidden sm:block">
        <Badge tone="ok" className="h-7 px-2.5">
          <CircleCheck className="size-3.5" aria-hidden /> Layout OK
        </Badge>
      </span>
    );
  const onlyHeadsUp = problems.length === 0;
  return (
    <Menu
      className="w-80"
      trigger={(t) => (
        <button
          {...t}
          type="button"
          className={cx(
            "inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold transition hover:ring-2",
            onlyHeadsUp ? "bg-amber-soft text-amber hover:ring-amber/20" : "bg-danger-soft text-danger hover:ring-danger/20",
          )}
        >
          {onlyHeadsUp ? <Info className="size-3.5" aria-hidden /> : <TriangleAlert className="size-3.5" aria-hidden />}
          {onlyHeadsUp ? issues.length : problems.length}
          <span className="hidden sm:inline">{onlyHeadsUp ? `heads-up${issues.length === 1 ? "" : "s"}` : `to fix`}</span>
        </button>
      )}
    >
      {(close) => (
        <>
          <p className="label-caps px-2.5 pt-1.5 pb-2">Layout check</p>
          {issues.map((i) => (
            <button
              key={i.key}
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onSelect(i.itemIds[0]!);
              }}
              className={cx("flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-ink", i.severity === "problem" ? "hover:bg-danger-soft" : "hover:bg-amber-soft")}
            >
              {i.severity === "problem" ? (
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden />
              ) : (
                <Info className="mt-0.5 size-3.5 shrink-0 text-amber" aria-hidden />
              )}
              {i.text}
            </button>
          ))}
        </>
      )}
    </Menu>
  );
}
