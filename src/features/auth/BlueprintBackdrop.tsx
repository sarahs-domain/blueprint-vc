import { FurnitureSymbol } from "../../components/FurnitureSymbol";
import { Corners } from "../../components/ui";

/** Dimension line with end ticks and a centered label. */
function Dim({ x1, y1, x2, y2, label }: { x1: number; y1: number; x2: number; y2: number; label: string }) {
  const vertical = x1 === x2;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      {vertical ? (
        <>
          <line x1={x1 - 6} y1={y1} x2={x1 + 6} y2={y1} />
          <line x1={x2 - 6} y1={y2} x2={x2 + 6} y2={y2} />
        </>
      ) : (
        <>
          <line x1={x1} y1={y1 - 6} x2={x1} y2={y1 + 6} />
          <line x1={x2} y1={y2 - 6} x2={x2} y2={y2 + 6} />
        </>
      )}
      <text
        x={mx}
        y={my}
        dy={vertical ? 0 : -7}
        textAnchor="middle"
        transform={vertical ? `rotate(-90 ${mx} ${my}) translate(0 -7)` : undefined}
        className="fill-steel stroke-none text-[11px] tracking-wider"
      >
        {label}
      </text>
    </g>
  );
}

/**
 * Layered "architect's desk" background: paper grid, a sketched floor plan with
 * construction lines, and an inset drawing frame with corner handles.
 */
export function BlueprintBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Layer 1: paper grid */}
      <div className="bp-grid absolute inset-0" />

      {/* Layer 2: soft colour washes */}
      <div className="absolute -top-40 -left-32 h-[560px] w-[560px] rounded-full bg-mist/70 blur-3xl" />
      <div className="absolute -right-40 -bottom-48 h-[620px] w-[620px] rounded-full bg-mist/60 blur-3xl" />

      {/* Layer 3: construction lines (offset, lighter) */}
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1440 900">
        <g stroke="#A4BAC9" strokeWidth="1" strokeDasharray="2 6" fill="none" opacity="0.7">
          <line x1="0" y1="168" x2="1440" y2="168" />
          <line x1="0" y1="742" x2="1440" y2="742" />
          <line x1="132" y1="0" x2="132" y2="900" />
          <line x1="1300" y1="0" x2="1300" y2="900" />
          <circle cx="1120" cy="250" r="160" />
          <line x1="40" y1="860" x2="520" y2="380" />
        </g>
      </svg>

      {/* Layer 4: sketched floor plan */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.55] [mask-image:radial-gradient(ellipse_at_50%_50%,transparent_22%,black_70%)]"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 1440 900"
      >
        <g fill="none" stroke="#315A7A" strokeWidth="1.2" strokeLinecap="round">
          {/* exterior walls (double line) */}
          <path d="M180 200 H1260 V700 H180 Z" strokeWidth="2" />
          <path d="M192 212 H1248 V688 H192 Z" />
          {/* interior walls */}
          <path d="M560 212 V420 M560 480 V688" strokeWidth="1.6" />
          <path d="M900 212 V560 M900 620 V688" strokeWidth="1.6" />
          <path d="M900 430 H1248" strokeWidth="1.6" />
          <path d="M192 460 H470 M530 460 H560" strokeWidth="1.6" />
          {/* door swings */}
          <path d="M560 420 A60 60 0 0 1 620 480" strokeDasharray="3 4" />
          <line x1="560" y1="420" x2="620" y2="420" />
          <path d="M470 460 A60 60 0 0 0 530 400" strokeDasharray="3 4" />
          <path d="M900 560 A60 60 0 0 1 960 620" strokeDasharray="3 4" />
          {/* windows */}
          <path d="M300 200 H420 M300 206 H420 M300 212 H420" />
          <path d="M1000 700 H1140 M1000 694 H1140 M1000 688 H1140" />
          <path d="M1260 260 V380 M1254 260 V380 M1248 260 V380" />
        </g>

        <g color="#315A7A">
          <FurnitureSymbol kind="bed" x={300} y={232} width={160} height={200} />
          <FurnitureSymbol kind="nightstand" x={252} y={236} width={42} height={40} />
          <FurnitureSymbol kind="nightstand" x={466} y={236} width={42} height={40} />
          <FurnitureSymbol kind="wardrobe" x={212} y={560} width={120} height={60} />
          <FurnitureSymbol kind="desk" x={380} y={560} width={140} height={70} />
          <FurnitureSymbol kind="chair" x={420} y={636} width={56} height={52} />
          <FurnitureSymbol kind="sofa" x={620} y={590} width={210} height={90} />
          <FurnitureSymbol kind="coffee-table" x={670} y={470} width={110} height={60} />
          <FurnitureSymbol kind="tv" x={640} y={222} width={170} height={40} />
          <FurnitureSymbol kind="armchair" x={820} y={330} width={70} height={70} />
          <FurnitureSymbol kind="dining-table" x={1000} y={260} width={160} height={92} />
          <FurnitureSymbol kind="chair" x={1020} y={218} width={40} height={38} />
          <FurnitureSymbol kind="chair" x={1100} y={218} width={40} height={38} />
          <FurnitureSymbol kind="plant" x={1190} y={630} width={48} height={48} />
          <FurnitureSymbol kind="bookshelf" x={930} y={450} width={150} height={36} />
          <FurnitureSymbol kind="lamp" x={590} y={240} width={36} height={36} />
        </g>

        <g fill="none" stroke="#315A7A" strokeWidth="0.9" className="text-steel">
          <Dim x1={180} y1={160} x2={560} y2={160} label="3.80 M" />
          <Dim x1={560} y1={160} x2={900} y2={160} label="3.40 M" />
          <Dim x1={900} y1={160} x2={1260} y2={160} label="3.60 M" />
          <Dim x1={140} y1={200} x2={140} y2={700} label="5.00 M" />
          <Dim x1={1300} y1={200} x2={1300} y2={430} label="2.30 M" />
        </g>

        <g className="fill-steel text-[11px] font-semibold tracking-[0.18em]">
          <text x="250" y="520">BEDROOM · 12.8 M²</text>
          <text x="610" y="440">LIVING · 15.6 M²</text>
          <text x="960" y="400">DINING · 7.9 M²</text>
          <text x="960" y="520">STUDY</text>
        </g>
      </svg>

      {/* Layer 5: drawing frame with corner handles + title block */}
      <div className="absolute inset-3 border border-bluegray/60 sm:inset-6">
        <Corners size={9} />
        <div className="absolute right-0 bottom-0 hidden border-t border-l border-bluegray/60 bg-paper/80 px-4 py-2 text-[10px] font-semibold tracking-[0.18em] text-steel/80 md:block">
          SHEET A-01 · SCALE 1:50 · BLUEPRINT
        </div>
      </div>
    </div>
  );
}
