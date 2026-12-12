import { cn } from "@/core/lib/utils";
import { formatValue, shortDate, type SeriesPoint } from "@/core/metrics/format";

type Tone = "neutral" | "up" | "down";

const STROKE: Record<Tone, string> = { neutral: "stroke-primary", up: "stroke-up", down: "stroke-down" };
const FILL: Record<Tone, string> = { neutral: "fill-primary/10", up: "fill-up/10", down: "fill-down/10" };
const DOT: Record<Tone, string> = { neutral: "fill-primary", up: "fill-up", down: "fill-down" };

function path(points: SeriesPoint[], w: number, h: number, pad: number) {
  const vals = points.map((p) => p.v);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || Math.abs(max) || 1;
  return points.map((p, i) => {
    const x = points.length === 1 ? w / 2 : (i / (points.length - 1)) * w;
    const y = h - pad - ((p.v - min) / span) * (h - pad * 2);
    return [x, y] as const;
  });
}

/** Small inline trend line for tables and cards. */
export function Sparkline({ points, tone = "neutral", className }: { points: SeriesPoint[]; tone?: Tone; className?: string }) {
  if (points.length < 2) return <div className={cn("h-8 w-24", className)} aria-hidden />;
  const xy = path(points, 96, 32, 3);
  return (
    <svg viewBox="0 0 96 32" className={cn("h-8 w-24 overflow-visible", className)} aria-hidden>
      <polyline points={xy.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" className={STROKE[tone]} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** Full trend chart with min/max and date labels. Renders on the server; no client JS. */
export function TrendChart({
  points,
  unit,
  tone = "neutral",
  className,
}: {
  points: SeriesPoint[];
  unit?: string | null;
  tone?: Tone;
  className?: string;
}) {
  if (points.length === 0) {
    return (
      <div className={cn("flex h-56 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground", className)}>
        No values recorded in this period yet.
      </div>
    );
  }
  const w = 720;
  const h = 220;
  const pad = 12;
  const xy = path(points, w, h, pad);
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `0,${h} ${line} ${w},${h}`;
  const vals = points.map((p) => p.v);
  const [lx, ly] = xy[xy.length - 1];

  return (
    <figure className={cn("grid gap-2", className)}>
      <div className="relative">
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-56 w-full overflow-visible" role="img" aria-label="Trend chart">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2={w} y1={h * f} y2={h * f} className="stroke-border" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
          ))}
          <polygon points={area} className={FILL[tone]} />
          <polyline points={line} fill="none" className={STROKE[tone]} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span
          className={cn("absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-card", DOT[tone].replace("fill-", "bg-"))}
          style={{ left: `${(lx / w) * 100}%`, top: `${(ly / h) * 100}%` }}
          aria-hidden
        />
        <div className="pointer-events-none absolute inset-y-0 right-0 flex flex-col justify-between py-1 text-right text-xs text-muted-foreground tabular">
          <span>{formatValue(Math.max(...vals), unit)}</span>
          <span>{formatValue(Math.min(...vals), unit)}</span>
        </div>
      </div>
      <figcaption className="flex justify-between text-xs text-muted-foreground tabular">
        <span>{shortDate(points[0].t)}</span>
        <span>{shortDate(points[points.length - 1].t)}</span>
      </figcaption>
    </figure>
  );
}
