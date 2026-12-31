import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ChevronRight, CircleAlert, DoorOpen, Info, PencilRuler, RefreshCw, Sparkles, TriangleAlert } from "lucide-react";
import { useStore } from "../../store/AppStore";
import { AppShell } from "../../components/AppShell";
import { PlanThumbnail } from "../../components/PlanThumbnail";
import { NotFoundPage } from "../../components/NotFoundPage";
import { Button, Corners, Spinner, cx } from "../../components/ui";
import { analyzeLayout, footprint } from "../../lib/geometry";
import { fmtArea, fmtCmDims, fmtDims, fmtPercent, relativeTime } from "../../lib/format";
import { describeIssues, itemLabels, openingLabels, type Issue } from "../editor/issues";
import { mockRecommendations, type Recommendation } from "./mockRecommendations";

type AiState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; recs: Recommendation[]; at: string }
  | { status: "empty" }
  | { status: "error"; message: string };

/** Matches the server's limit (one request every 20 seconds) in live mode. */
const COOLDOWN = { mock: 10, live: 20 } as const;

export default function AnalysisPage() {
  const { projectId } = useParams();
  const { getProject, furnitureById, settings, mode, getRecommendations } = useStore();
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
    const analysis = analyzeLayout(room, project.items, project.openings);
    const labels = itemLabels(project.items, furnitureById);
    const doorLabels = openingLabels(project.openings);
    const issues = describeIssues(project.items, analysis, labels, room, doorLabels);
    return { room, analysis, labels, doorLabels, issues };
  }, [project, furnitureById]);

  if (!project || !data) return <NotFoundPage title="Project not found" message="This project doesn't exist or you don't have access to it." />;
  const { analysis: a, labels, doorLabels, issues, room } = data;
  const problems = issues.filter((i) => i.severity === "problem");
  const headsUps = issues.filter((i) => i.severity === "heads-up");
  const hasDoor = project.openings.some((o) => o.kind === "door");
  const editUrl = `/projects/${project.id}/edit`;

  const requestAi = async () => {
    setAi({ status: "loading" });
    setCooldown(COOLDOWN[mode]);
    // "Simulate AI failures" (test controls) shows the error state without calling the service.
    if (settings.failAi) {
      await new Promise((r) => setTimeout(r, 900));
      setAi({ status: "error", message: "The recommendation service didn't respond in time." });
      return;
    }
    let recs: Recommendation[];
    if (mode === "live") {
      try {
        recs = await getRecommendations(project.id);
      } catch (e) {
        setAi({ status: "error", message: (e as Error).message });
        return;
      }
    } else {
      await new Promise((r) => setTimeout(r, 1400));
      recs = mockRecommendations(room, project.items, a, issues, labels, furnitureById, project.openings, doorLabels);
    }
    setAi(project.items.length === 0 || recs.length === 0 ? { status: "empty" } : { status: "success", recs, at: new Date().toISOString() });
  };

  const { headline, sentence } = summarize(a, project.items.length, problems.length);

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to={editUrl} aria-label="Back to editor" className="grid size-9 place-items-center rounded-lg border border-line bg-white text-steel hover:border-bluegray hover:text-navy">
              <ArrowLeft className="size-4" />
            </Link>
            <div>
              <p className="label-caps text-steel">Space analysis</p>
              <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.02em] text-navy sm:text-[26px]">{project.name}</h1>
            </div>
          </div>
          <Link to={editUrl} className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-steel">
            <PencilRuler className="size-4" aria-hidden /> Back to editor
          </Link>
        </div>

        {/* Summary */}
        <section className="relative mt-6 overflow-hidden rounded-2xl border border-line bg-white p-5 shadow-panel sm:p-7" aria-labelledby="summary-h">
          <Corners size={8} className="opacity-60" />
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 md:max-w-[60%]">
              <h2 id="summary-h" className="text-[22px] leading-snug font-semibold tracking-[-0.015em] text-navy sm:text-[26px]">
                {headline}
              </h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{sentence}</p>
              <dl className="mt-5 grid grid-cols-3 gap-2 sm:max-w-md">
                <Metric label="Floor" value={fmtArea(a.totalArea)} />
                <Metric label="Furniture" value={a.occupiedArea === null ? null : fmtArea(a.occupiedArea)} />
                <Metric label="Free" value={a.freeArea === null ? null : fmtArea(a.freeArea)} />
              </dl>
              <p className="mt-3 text-[12.5px] text-muted tnum">
                {fmtDims(project.roomWidth, project.roomLength)} · {project.items.length} item{project.items.length === 1 ? "" : "s"} · saved {relativeTime(project.updatedAt)}
              </p>
            </div>
            <Donut percent={a.occupancyPercent} />
          </div>

          {(problems.length > 0 || headsUps.length > 0 || !hasDoor) && (
            <ul className="mt-6 flex flex-col gap-2 border-t border-line pt-5">
              {problems.map((i) => (
                <Note key={i.key} issue={i} to={`${editUrl}?select=${encodeURIComponent(i.itemIds[0]!)}`} />
              ))}
              {headsUps.map((i) => (
                <Note key={i.key} issue={i} to={`${editUrl}?select=${encodeURIComponent(i.itemIds[0]!)}`} />
              ))}
              {!hasDoor && (
                <li className="flex items-center gap-3 rounded-lg bg-paper px-3.5 py-2.5 text-[13.5px] text-ink ring-1 ring-line">
                  <DoorOpen className="size-4 shrink-0 text-steel" aria-hidden />
                  <span className="min-w-0 flex-1">No door marked yet, so door space can't be checked.</span>
                  <Link to={editUrl} className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-semibold text-steel hover:text-navy hover:underline">
                    Add one <ChevronRight className="size-3.5" aria-hidden />
                  </Link>
                </li>
              )}
            </ul>
          )}
        </section>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7" title={<span className="flex items-center gap-2"><Sparkles className="size-4 text-steel" aria-hidden /> Recommendations</span>}>
            <AiPanel state={ai} onRequest={requestAi} cooldown={cooldown} live={mode === "live"} />
          </Card>

          <Card className="lg:col-span-5" title="Your layout">
            <div className="relative flex h-72 items-center justify-center rounded-lg border border-line bg-paper p-4">
              <div className="bp-grid absolute inset-0 rounded-lg opacity-60" aria-hidden />
              <PlanThumbnail
                roomWidth={project.roomWidth}
                roomLength={project.roomLength}
                items={project.items}
                openings={project.openings}
                furnitureById={furnitureById}
                className="relative h-full w-full"
              />
            </div>

            <details className="group mt-4">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[13px] font-medium text-steel hover:text-navy">
                <ChevronRight className="size-4 transition group-open:rotate-90" aria-hidden /> Details: furniture sizes
              </summary>
              <div className="mt-3 overflow-hidden rounded-lg border border-line">
                <table className="w-full text-[13px]">
                  <thead className="bg-paper text-left text-[12px] text-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">Item</th>
                      <th className="px-3 py-2 font-medium">Size</th>
                      <th className="px-3 py-2 text-right font-medium">Floor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line tnum">
                    {project.items.map((it) => {
                      const r = footprint(it);
                      const rotated = it.rotation === 90 || it.rotation === 270;
                      return (
                        <tr key={it.id}>
                          <td className="px-3 py-1.5 text-ink">{labels.get(it.id)}</td>
                          <td className="px-3 py-1.5 text-muted">
                            {fmtCmDims(it.width, it.length)}
                            {rotated && <span className="ml-1.5 rounded bg-mist px-1 py-px text-[11px] text-steel">rotated</span>}
                          </td>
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
              <p className="mt-2 text-[12px] text-muted">Sizes are width × depth as in the catalog. Floor is the area each piece covers.</p>
            </details>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

function summarize(a: ReturnType<typeof analyzeLayout>, itemCount: number, problemCount: number) {
  if (problemCount > 0)
    return {
      headline: `Almost there: ${problemCount} thing${problemCount === 1 ? "" : "s"} to fix`,
      sentence: "Some furniture overlaps or sits outside the room. Fix it in the editor and the free-space numbers will appear here.",
    };
  if (itemCount === 0)
    return { headline: "An empty room, ready to plan", sentence: `You have ${fmtArea(a.totalArea)} of open floor. Add furniture in the editor to see how it fills up.` };
  const p = a.occupancyPercent ?? 0;
  const tail = `Furniture covers ${fmtPercent(p)} of the ${fmtArea(a.totalArea)} floor, leaving ${fmtArea(a.freeArea ?? 0)} open.`;
  if (p > 45) return { headline: "The room is getting full", sentence: tail };
  if (p < 18) return { headline: "Plenty of open floor", sentence: tail };
  return { headline: "A comfortable, balanced room", sentence: tail };
}

function Note({ issue, to }: { issue: Issue; to: string }) {
  const problem = issue.severity === "problem";
  return (
    <li className={cx("flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-[13.5px] text-ink", problem ? "bg-danger-soft/70" : "bg-amber-soft/80")}>
      {problem ? <TriangleAlert className="size-4 shrink-0 text-danger" aria-hidden /> : <Info className="size-4 shrink-0 text-amber" aria-hidden />}
      <span className="min-w-0 flex-1">{issue.text}</span>
      <Link to={to} className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-semibold text-steel hover:text-navy hover:underline">
        Show me <ChevronRight className="size-3.5" aria-hidden />
      </Link>
    </li>
  );
}

function Metric({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0 rounded-lg bg-paper px-2.5 py-2.5 ring-1 ring-line sm:px-3">
      <dt className="text-[11.5px] text-muted">{label}</dt>
      <dd
        className={cx(
          "mt-0.5 font-semibold whitespace-nowrap tnum",
          // Keep "20.00 m²" on one line in the narrow phone boxes; very large rooms step down once more.
          value && value.length > 9 ? "text-[13px] sm:text-[15px]" : "text-[15px] sm:text-[16px]",
          value === null ? "text-bluegray" : "text-navy",
        )} title={value === null ? "Shown once the placement is fixed" : undefined}>
        {value ?? (
          <>
            <span aria-hidden>—</span>
            <span className="sr-only">not available until the placement problems are fixed</span>
          </>
        )}
      </dd>
    </div>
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

function Donut({ percent }: { percent: number | null }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const p = percent === null ? 0 : Math.min(100, percent);
  return (
    <div className="relative mx-auto size-40 shrink-0 md:mx-0">
      <svg viewBox="0 0 140 140" className="size-full -rotate-90" role="img" aria-label={percent === null ? "Occupancy shown once the placement is fixed" : `${fmtPercent(percent)} of the floor is occupied`}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="#E8EFF4" strokeWidth="14" />
        {percent !== null && (
          <circle cx="70" cy="70" r={r} fill="none" stroke="#315A7A" strokeWidth="14" strokeDasharray={`${(p / 100) * c} ${c}`} strokeLinecap="round" className="transition-[stroke-dasharray] duration-700" />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={cx("text-[28px] font-semibold tracking-tight tnum", percent === null ? "text-bluegray" : "text-navy")}>{percent === null ? "—" : fmtPercent(percent)}</span>
        <span className="text-[12px] text-muted">{percent === null ? "after fixes" : "of floor used"}</span>
      </div>
    </div>
  );
}

function AiPanel({ state, onRequest, cooldown, live }: { state: AiState; onRequest: () => void; cooldown: number; live: boolean }) {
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
            Get a few practical suggestions for this room: walkways, doors and windows, and how full it feels.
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
        {live
          ? "Suggestions are written by Google Gemini from your room's measurements only (no names or account details) and can be wrong. They never change your layout."
          : "Prototype: these suggestions are simulated from your layout, without an AI service."}
      </p>
    </div>
  );
}
