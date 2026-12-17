import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, CircleAlert, CircleCheck, Info, PencilRuler, RefreshCw, Sparkles, TriangleAlert } from "lucide-react";
import { useStore } from "../../store/AppStore";
import { AppShell } from "../../components/AppShell";
import { PlanThumbnail } from "../../components/PlanThumbnail";
import { NotFoundPage } from "../../components/NotFoundPage";
import { Badge, Button, Corners, Spinner, cx } from "../../components/ui";
import { analyzeLayout, footprint } from "../../lib/geometry";
import { fmtArea, fmtDims, fmtPercent, relativeTime } from "../../lib/format";
import { describeIssues, itemLabels } from "../editor/issues";
import { mockRecommendations, type Recommendation } from "./mockRecommendations";

type AiState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; recs: Recommendation[]; at: string }
  | { status: "empty" }
  | { status: "error"; message: string };

const COOLDOWN = 10;

export default function AnalysisPage() {
  const { projectId } = useParams();
  const { getProject, furnitureById, settings } = useStore();
  const project = getProject(projectId ?? "");
  const [ai, setAi] = useState<AiState>({ status: "idle" });
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const data = useMemo(() => {
    if (!project) return null;
    const room = { width: project.roomWidth, length: project.roomLength };
    const analysis = analyzeLayout(room, project.items);
    const labels = itemLabels(project.items, furnitureById);
    const issues = describeIssues(project.items, analysis, labels, room);
    return { room, analysis, labels, issues };
  }, [project, furnitureById]);

  if (!project || !data) return <NotFoundPage title="Project not found" message="This project doesn't exist or you don't have access to it." />;
  const { analysis: a, labels, issues, room } = data;

  const requestAi = async () => {
    setAi({ status: "loading" });
    setCooldown(COOLDOWN);
    await new Promise((r) => setTimeout(r, 1400));
    if (settings.failAi) {
      setAi({ status: "error", message: "The recommendation service didn't respond in time." });
      return;
    }
    const recs = mockRecommendations(room, project.items, a, issues, labels, furnitureById);
    setAi(project.items.length === 0 || recs.length === 0 ? { status: "empty" } : { status: "success", recs, at: new Date().toISOString() });
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to={`/projects/${project.id}/edit`} aria-label="Back to editor" className="grid size-9 place-items-center rounded-lg border border-line bg-white text-steel hover:border-bluegray hover:text-navy">
              <ArrowLeft className="size-4" />
            </Link>
            <div>
              <p className="label-caps text-steel">Space analysis</p>
              <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.02em] text-navy sm:text-[28px]">{project.name}</h1>
            </div>
          </div>
          <Link to={`/projects/${project.id}/edit`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-steel">
            <PencilRuler className="size-4" aria-hidden /> Back to editor
          </Link>
        </div>

        <p className="mt-2 text-[13px] text-muted tnum">
          {fmtDims(project.roomWidth, project.roomLength)} · {project.items.length} items · last saved {relativeTime(project.updatedAt)}
        </p>

        {!a.isValid && (
          <div role="status" className="mt-6 flex items-start gap-3 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-danger">Occupancy metrics are unavailable</p>
              <p className="text-[13px] text-danger/90">
                This layout has {a.issueCount} placement issue{a.issueCount === 1 ? "" : "s"}. Fix them in the editor to see occupied and free area. Counting overlapping or out-of-room
                furniture would give misleading numbers.
              </p>
            </div>
          </div>
        )}

        {/* Stat tiles */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <StatTile label="Total area" value={fmtArea(a.totalArea)} sub={`${project.roomWidth.toFixed(2)} m × ${project.roomLength.toFixed(2)} m`} />
          <StatTile label="Occupied" value={a.occupiedArea === null ? null : fmtArea(a.occupiedArea)} sub="Sum of furniture footprints" />
          <StatTile label="Free space" value={a.freeArea === null ? null : fmtArea(a.freeArea)} sub="Open floor area" accent />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          {/* Occupancy */}
          <Card className="lg:col-span-4" title="Space occupied">
            <div className="flex flex-col items-center py-2">
              <Donut percent={a.occupancyPercent} />
              <ul className="mt-5 flex w-full flex-col gap-2 text-[13px]">
                <Legend swatch="bg-steel" label="Furniture" value={a.occupiedArea === null ? "—" : fmtArea(a.occupiedArea)} />
                <Legend swatch="bg-mist ring-1 ring-bluegray/60" label="Free floor" value={a.freeArea === null ? "—" : fmtArea(a.freeArea)} />
              </ul>
            </div>
          </Card>

          {/* Plan preview */}
          <Card className="lg:col-span-8" title="Layout" action={issues.length === 0 ? <Badge tone="ok"><CircleCheck className="size-3" aria-hidden /> No issues</Badge> : <Badge tone="danger"><TriangleAlert className="size-3" aria-hidden /> {issues.length} issue{issues.length === 1 ? "" : "s"}</Badge>}>
            <div className="relative flex h-72 items-center justify-center rounded-lg border border-line bg-paper p-4 sm:h-80">
              <div className="bp-grid absolute inset-0 rounded-lg opacity-60" aria-hidden />
              <PlanThumbnail roomWidth={project.roomWidth} roomLength={project.roomLength} items={project.items} furnitureById={furnitureById} className="relative h-full w-full" />
            </div>
          </Card>

          {/* Issues + breakdown */}
          <Card className="lg:col-span-5" title="Placement issues">
            {issues.length === 0 ? (
              <p className="flex items-center gap-2 rounded-lg bg-ok-soft px-3 py-2.5 text-[13px] text-ok">
                <CircleCheck className="size-4" aria-hidden /> No overlaps and nothing outside the room.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {issues.map((i) => (
                  <li key={i.key} className="flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-2 text-[13px] text-ink">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden />
                    <span>
                      <span className="font-semibold text-danger">{i.kind === "overlap" ? "Overlap" : "Out of bounds"}:</span> {i.text}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="label-caps mt-6 mb-2">Furniture footprints</h3>
            <div className="overflow-hidden rounded-lg border border-line">
              <table className="w-full text-[13px]">
                <thead className="bg-paper text-left text-[12px] text-muted">
                  <tr>
                    <th className="px-3 py-2 font-medium">Item</th>
                    <th className="px-3 py-2 font-medium">Size</th>
                    <th className="px-3 py-2 text-right font-medium">Area</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line tnum">
                  {project.items.map((it) => {
                    const r = footprint(it);
                    const bad = a.overlapIds.has(it.id) || a.outOfBoundsIds.has(it.id);
                    return (
                      <tr key={it.id}>
                        <td className="px-3 py-1.5 text-ink">
                          {labels.get(it.id)}
                          {bad && <TriangleAlert className="ml-1.5 inline size-3 text-danger" aria-label="has an issue" />}
                        </td>
                        <td className="px-3 py-1.5 text-muted">{fmtDims(r.w, r.h)}</td>
                        <td className="px-3 py-1.5 text-right text-ink">{fmtArea(r.w * r.h)}</td>
                      </tr>
                    );
                  })}
                  {project.items.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-muted">No furniture placed yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* AI recommendations */}
          <Card className="lg:col-span-7" title={<span className="flex items-center gap-2"><Sparkles className="size-4 text-steel" aria-hidden /> Layout recommendations</span>}>
            <AiPanel state={ai} onRequest={requestAi} cooldown={cooldown} />
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

function Card({ title, action, children, className }: { title: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-xl border border-line bg-white p-5 shadow-panel", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-navy">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function StatTile({ label, value, sub, accent }: { label: string; value: string | null; sub: string; accent?: boolean }) {
  return (
    <div className={cx("relative rounded-lg border bg-white px-5 py-4 shadow-panel", accent ? "border-steel/40" : "border-line")}>
      <Corners size={6} className="opacity-70" />
      <p className="label-caps">{label}</p>
      {value === null ? (
        <p className="mt-2 flex items-center gap-2 text-[28px] leading-none font-semibold text-bluegray" title="Unavailable until placement issues are fixed">
          —<span className="text-[12px] font-medium text-muted">unavailable</span>
        </p>
      ) : (
        <p className="mt-2 text-[28px] leading-none font-semibold tracking-tight text-navy tnum">{value}</p>
      )}
      <p className="mt-2 text-[12.5px] text-muted">{sub}</p>
    </div>
  );
}

function Donut({ percent }: { percent: number | null }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const p = percent === null ? 0 : Math.min(100, percent);
  return (
    <div className="relative size-44">
      <svg viewBox="0 0 140 140" className="size-full -rotate-90" role="img" aria-label={percent === null ? "Occupancy unavailable" : `${fmtPercent(percent)} of the floor is occupied`}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="#DCE7EE" strokeWidth="16" strokeDasharray={percent === null ? "4 6" : undefined} />
        {percent !== null && (
          <circle cx="70" cy="70" r={r} fill="none" stroke="#315A7A" strokeWidth="16" strokeDasharray={`${(p / 100) * c} ${c}`} strokeLinecap="butt" className="transition-[stroke-dasharray] duration-700" />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cx("text-[30px] font-semibold tracking-tight tnum", percent === null ? "text-bluegray" : "text-navy")}>{percent === null ? "—" : fmtPercent(percent)}</span>
        <span className="text-[12px] text-muted">occupied</span>
      </div>
    </div>
  );
}

function Legend({ swatch, label, value }: { swatch: string; label: string; value: string }) {
  return (
    <li className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-muted">
        <span className={cx("size-3 rounded-sm", swatch)} aria-hidden /> {label}
      </span>
      <span className="font-semibold text-navy tnum">{value}</span>
    </li>
  );
}

function AiPanel({ state, onRequest, cooldown }: { state: AiState; onRequest: () => void; cooldown: number }) {
  const requestButton = (label: string, icon = <Sparkles className="size-4" aria-hidden />) => (
    <Button variant="primary" onClick={onRequest} disabled={cooldown > 0 && state.status !== "error"}>
      {icon} {cooldown > 0 && state.status !== "error" ? `${label} (${cooldown}s)` : label}
    </Button>
  );

  return (
    <div aria-live="polite">
      {state.status === "idle" && (
        <div className="flex flex-col items-start gap-4 rounded-lg border border-dashed border-bluegray bg-paper/70 p-5">
          <p className="text-sm text-ink">
            Get suggestions for using your space better, based on the room size, furniture footprints and the issues above.
          </p>
          {requestButton("Get recommendations")}
        </div>
      )}

      {state.status === "loading" && (
        <div className="flex flex-col gap-3" aria-busy="true">
          <p className="flex items-center gap-2 text-sm text-steel">
            <Spinner className="size-4" /> Analysing your layout…
          </p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="animate-pulse rounded-lg border border-line p-4">
              <div className="h-3 w-1/3 rounded bg-mist" />
              <div className="mt-2.5 h-2.5 w-full rounded bg-mist/70" />
              <div className="mt-1.5 h-2.5 w-4/5 rounded bg-mist/70" />
            </div>
          ))}
        </div>
      )}

      {state.status === "success" && (
        <>
          <ol className="flex flex-col gap-2.5">
            {state.recs.map((r, i) => (
              <li key={i} className="flex gap-3 rounded-lg border border-line p-3.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-mist text-[12px] font-semibold text-navy tnum">{i + 1}</span>
                <div>
                  {/* Rendered as plain text: AI output is untrusted (SPEC §8). */}
                  <p className="text-[13.5px] font-semibold text-navy">{r.title}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{r.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-[12px] text-muted">
              <Info className="size-3.5" aria-hidden /> Advisory only. Your layout and the metrics above are unchanged.
            </p>
            {requestButton("Refresh", <RefreshCw className="size-4" aria-hidden />)}
          </div>
        </>
      )}

      {state.status === "empty" && (
        <div className="flex flex-col items-start gap-3 rounded-lg bg-paper p-5">
          <p className="text-sm text-ink">No recommendations for this layout yet. Add some furniture in the editor and try again.</p>
          {requestButton("Try again", <RefreshCw className="size-4" aria-hidden />)}
        </div>
      )}

      {state.status === "error" && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-danger/25 bg-danger-soft p-5">
          <p className="flex items-start gap-2 text-sm text-danger">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <span className="font-semibold">Couldn't get recommendations.</span> {state.message} Your layout and the analysis above still work normally.
            </span>
          </p>
          <Button onClick={onRequest}>
            <RefreshCw className="size-4" aria-hidden /> Retry
          </Button>
        </div>
      )}

      <p className="mt-4 border-t border-line pt-3 text-[11.5px] text-muted">
        Prototype: these suggestions are simulated. The real AI service is connected in Phase 6.
      </p>
    </div>
  );
}
