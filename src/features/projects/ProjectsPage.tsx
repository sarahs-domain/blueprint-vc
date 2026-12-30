import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ChartPie, CircleCheck, Copy, Ellipsis, Info, PencilRuler, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useStore } from "../../store/AppStore";
import { AppShell } from "../../components/AppShell";
import { PlanThumbnail } from "../../components/PlanThumbnail";
import { Badge, Button, Corners, Dialog, Field, IconButton, Menu, MenuItem, TextInput, useToast } from "../../components/ui";
import { analyzeLayout } from "../../lib/geometry";
import { firstName, fmtArea, fmtDims, relativeTime } from "../../lib/format";
import { parseNumber, validateName, validateRoomDim } from "../../lib/validation";
import type { Project } from "../../types";

export default function ProjectsPage() {
  const { currentUser, myProjects, furnitureById, duplicateProject, deleteProject } = useStore();
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  const duplicating = useRef(false);
  const onDuplicate = async (p: Project) => {
    if (duplicating.current) return; // one copy at a time, however fast the clicks
    duplicating.current = true;
    try {
      await duplicateProject(p.id);
      toast.push({ tone: "ok", title: "Project duplicated", description: `“${p.name} (copy)” is ready to edit.` });
    } catch (e) {
      toast.push({ tone: "danger", title: "Couldn't duplicate project", description: (e as Error).message });
    } finally {
      duplicating.current = false;
    }
  };

  const onDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteProject(toDelete.id);
      toast.push({ tone: "ok", title: "Project deleted", description: `“${toDelete.name}” and its furniture were removed.` });
      setToDelete(null);
    } catch (e) {
      toast.push({ tone: "danger", title: "Couldn't delete project", description: (e as Error).message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label-caps text-steel">My projects</p>
            <h1 className="mt-1.5 text-[28px] leading-tight font-semibold tracking-[-0.02em] text-navy sm:text-[32px]">
              Welcome back, {firstName(currentUser?.name ?? "")}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {myProjects.length === 0
                ? "Create your first room to start planning."
                : `${myProjects.length} project${myProjects.length === 1 ? "" : "s"} · pick up where you left off.`}
            </p>
          </div>
          {myProjects.length > 0 && (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden /> New project
            </Button>
          )}
        </div>

        {myProjects.length === 0 ? (
          <EmptyState onCreate={() => setCreating(true)} />
        ) : (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {myProjects.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                furnitureById={furnitureById}
                onDuplicate={() => onDuplicate(p)}
                onDelete={() => setToDelete(p)}
                onAnalyze={() => navigate(`/projects/${p.id}/analysis`)}
                onOpen={() => navigate(`/projects/${p.id}/edit`)}
              />
            ))}
            <li>
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="group flex h-full min-h-56 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-bluegray bg-white/50 text-sm font-medium text-steel transition hover:border-steel hover:bg-white"
              >
                <span className="relative grid size-11 place-items-center rounded-lg border border-line bg-white transition group-hover:border-steel">
                  <Plus className="size-5" aria-hidden />
                </span>
                New project
              </button>
            </li>
          </ul>
        )}
      </div>

      <NewProjectDialog open={creating} onClose={() => setCreating(false)} />

      <Dialog
        open={!!toDelete}
        onClose={() => !deleting && setToDelete(null)}
        size="sm"
        title="Delete this project?"
        description={
          <>
            “{toDelete?.name}” and all {toDelete?.items.length ?? 0} placed items will be permanently removed. Your
            other projects won't be affected.
          </>
        }
        footer={
          <>
            <Button onClick={() => setToDelete(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={onDelete} loading={deleting}>
              <Trash2 className="size-4" aria-hidden /> Delete project
            </Button>
          </>
        }
      />
    </AppShell>
  );
}

function ProjectCard({
  project: p,
  furnitureById,
  onDuplicate,
  onDelete,
  onAnalyze,
  onOpen,
}: {
  project: Project;
  furnitureById: ReturnType<typeof useStore>["furnitureById"];
  onDuplicate: () => void;
  onDelete: () => void;
  onAnalyze: () => void;
  onOpen: () => void;
}) {
  const a = analyzeLayout({ width: p.roomWidth, length: p.roomLength }, p.items, p.openings);
  return (
    <li className="group relative">
      <article className="relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-panel transition group-hover:border-bluegray group-focus-within:border-steel">
        <Link to={`/projects/${p.id}/edit`} className="absolute inset-0 z-0 rounded-xl" aria-label={`Open ${p.name}`} />
        <div className="pointer-events-none relative flex aspect-[16/10] items-center justify-center border-b border-line bg-paper p-4">
          <div className="bp-grid absolute inset-0 opacity-60" aria-hidden />
          <PlanThumbnail
            roomWidth={p.roomWidth}
            roomLength={p.roomLength}
            items={p.items}
            openings={p.openings}
            furnitureById={furnitureById}
            className="absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] drop-shadow-[0_6px_10px_rgb(32_56_78/0.10)]"
          />
        </div>
        <div className="pointer-events-none flex flex-1 items-start justify-between gap-3 p-4">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold text-navy">{p.name}</h2>
            <p className="mt-0.5 text-[13px] text-muted tnum">
              {fmtDims(p.roomWidth, p.roomLength)} · {fmtArea(p.roomWidth * p.roomLength)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {a.isValid ? (
                <Badge tone="ok">
                  <CircleCheck className="size-3" aria-hidden /> Layout OK
                </Badge>
              ) : (
                <Badge tone="danger">
                  <TriangleAlert className="size-3" aria-hidden /> {a.issueCount} to fix
                </Badge>
              )}
              {a.blockedDoorIds.size > 0 && (
                <Badge tone="amber">
                  <Info className="size-3" aria-hidden /> Door blocked
                </Badge>
              )}
              <span className="text-[12px] text-muted">
                {p.items.length} item{p.items.length === 1 ? "" : "s"} · edited {relativeTime(p.updatedAt)}
              </span>
            </div>
          </div>
          <div className="pointer-events-auto relative z-10">
            <Menu
              trigger={(t) => (
                <IconButton label={`More actions for ${p.name}`} size="sm" {...t}>
                  <Ellipsis className="size-4" />
                </IconButton>
              )}
            >
              {(close) => (
                <>
                  <MenuItem icon={<PencilRuler className="size-4" />} onClick={() => { close(); onOpen(); }}>
                    Open in editor
                  </MenuItem>
                  <MenuItem icon={<ChartPie className="size-4" />} onClick={() => { close(); onAnalyze(); }}>
                    Space analysis
                  </MenuItem>
                  <MenuItem icon={<Copy className="size-4" />} onClick={() => { close(); onDuplicate(); }}>
                    Duplicate
                  </MenuItem>
                  <div className="mx-1 my-1 border-t border-line" />
                  <MenuItem danger icon={<Trash2 className="size-4" />} onClick={() => { close(); onDelete(); }}>
                    Delete…
                  </MenuItem>
                </>
              )}
            </Menu>
          </div>
        </div>
      </article>
    </li>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="relative mx-auto mt-12 flex max-w-lg flex-col items-center rounded-xl border border-line bg-white px-6 py-12 text-center shadow-panel">
      <Corners />
      <svg viewBox="0 0 120 90" className="h-24 w-32 text-steel" aria-hidden>
        <rect x="10" y="10" width="100" height="70" fill="#F8FAFC" stroke="currentColor" strokeWidth="2.5" />
        <path d="M10 45 H50 M70 10 V35" stroke="#A4BAC9" strokeWidth="1.5" fill="none" />
        <rect x="20" y="52" width="24" height="20" rx="2" fill="none" stroke="#A4BAC9" strokeWidth="1.5" strokeDasharray="3 3" />
        <path d="M86 55 v14 M79 62 h14" stroke="currentColor" strokeWidth="2" />
      </svg>
      <h2 className="mt-4 text-lg font-semibold text-navy">No projects yet</h2>
      <p className="mt-1 max-w-sm text-sm text-muted">
        Enter your room's real dimensions, then add furniture from the catalog to see how everything fits.
      </p>
      <Button variant="primary" className="mt-6" onClick={onCreate}>
        <Plus className="size-4" aria-hidden /> Create your first project
      </Button>
    </div>
  );
}

function NewProjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createProject } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState("");
  const [width, setWidth] = useState("");
  const [length, setLength] = useState("");
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setName("");
    setWidth("");
    setLength("");
    setErrors({});
    onClose();
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const next = {
      name: validateName(name, "Project name"),
      width: validateRoomDim(width, "Width"),
      length: validateRoomDim(length, "Length"),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    try {
      const id = await createProject(name, parseNumber(width)!, parseNumber(length)!);
      navigate(`/projects/${id}/edit`);
    } catch (err) {
      toast.push({ tone: "danger", title: "Couldn't create project", description: (err as Error).message });
      setBusy(false);
    }
  };

  const w = parseNumber(width);
  const l = parseNumber(length);
  const preview = w && l && !errors.width && !errors.length && w >= 0.5 && l >= 0.5 && w <= 100 && l <= 100;

  return (
    <Dialog
      open={open}
      onClose={close}
      title="New project"
      description="Enter the inside dimensions of your room. You can change them later."
      footer={
        <>
          <Button onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => submit()} loading={busy}>
            Create & open editor
          </Button>
        </>
      }
    >
      <form noValidate onSubmit={submit} className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <div className="flex flex-col gap-4">
          <Field label="Project name" htmlFor="np-name" error={errors.name} required>
            <TextInput id="np-name" value={name} maxLength={150} placeholder="e.g. Bedroom" invalid={!!errors.name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Width (X)" htmlFor="np-w" error={errors.width} required>
              <TextInput id="np-w" inputMode="decimal" value={width} placeholder="4.00" suffix="m" invalid={!!errors.width} onChange={(e) => setWidth(e.target.value)} />
            </Field>
            <Field label="Length (Y)" htmlFor="np-l" error={errors.length} required>
              <TextInput id="np-l" inputMode="decimal" value={length} placeholder="5.00" suffix="m" invalid={!!errors.length} onChange={(e) => setLength(e.target.value)} />
            </Field>
          </div>
          <button type="submit" hidden aria-label="Submit" />
        </div>
        <div className="hidden flex-col items-center justify-center rounded-lg border border-line bg-paper p-3 sm:flex" aria-hidden>
          {preview ? (
            <>
              <div className="flex h-24 w-full items-center justify-center">
                <div
                  className="border-[2.5px] border-navy bg-white"
                  style={{
                    width: `${(w! / Math.max(w!, l!)) * 96}px`,
                    height: `${(l! / Math.max(w!, l!)) * 96}px`,
                  }}
                />
              </div>
              <p className="mt-2 text-[12px] font-medium text-navy tnum">{fmtArea(w! * l!)}</p>
            </>
          ) : (
            <p className="text-center text-[12px] text-muted">Room preview</p>
          )}
        </div>
      </form>
    </Dialog>
  );
}
