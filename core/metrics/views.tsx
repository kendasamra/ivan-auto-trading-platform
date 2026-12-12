import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LineChart } from "lucide-react";
import { requireOrg } from "@/core/auth/session";
import { createClient } from "@/core/supabase/server";
import { getMetric, getSeries, listMetrics } from "@/core/metrics/queries";
import { formatPercent, formatValue, percentChange, dateTime } from "@/core/metrics/format";
import { Sparkline, TrendChart } from "@/core/metrics/trend-chart";
import { AlertRuleForm } from "@/core/alerts/rule-form";
import { RecordValueForm } from "@/core/alerts/record-value-form";
import { AlertRuleList } from "@/core/alerts/views";
import { SpreadsheetImport } from "@/core/import/spreadsheet-import";
import { importMetricHistory } from "@/core/metrics/import-actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/core/ui/card";
import { Skeleton } from "@/core/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/core/ui/table";
import { cn } from "@/core/lib/utils";

const RANGES = [7, 30, 90] as const;

function tone(pct: number | null) {
  if (pct === null || Math.abs(pct) < 0.5) return "neutral" as const;
  return pct > 0 ? ("up" as const) : ("down" as const);
}

async function MetricsTable() {
  const { org } = await requireOrg();
  const metrics = await listMetrics(org.id);
  if (metrics.length === 0) {
    return (
      <Card>
        <CardContent className="grid justify-items-center gap-2 py-12 text-center">
          <LineChart className="size-6 text-muted-foreground" />
          <p className="font-medium">Nothing tracked yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Values appear here as your product records them, each with its history and alerts.
          </p>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5">Metric</TableHead>
            <TableHead className="text-right">Latest</TableHead>
            <TableHead className="text-right">30 days</TableHead>
            <TableHead className="hidden sm:table-cell">Trend</TableHead>
            <TableHead className="hidden pr-5 text-right md:table-cell">Updated</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {metrics.map((m) => (
            <TableRow key={m.id} className="relative">
              <TableCell className="pl-5 font-medium">
                <Link href={`/metrics/${m.id}`} className="after:absolute after:inset-0">
                  {m.label}
                </Link>
              </TableCell>
              <TableCell className="text-right">{formatValue(m.latest, m.unit)}</TableCell>
              <TableCell className={cn("text-right", tone(m.change30) === "up" && "text-up", tone(m.change30) === "down" && "text-down")}>
                {formatPercent(m.change30)}
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                <Sparkline points={m.spark} tone={tone(m.change30)} />
              </TableCell>
              <TableCell className="hidden pr-5 text-right text-muted-foreground md:table-cell">
                {m.latestAt ? dateTime(m.latestAt) : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

export function MetricsListView() {
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Metrics</h1>
        <p className="text-sm text-muted-foreground">Everything your workspace tracks over time.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <MetricsTable />
      </Suspense>
    </div>
  );
}

async function MetricDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { org } = await requireOrg();
  const metric = await getMetric(id);
  if (!metric || metric.org_id !== org.id) notFound();

  const days = RANGES.includes(Number(sp.days) as (typeof RANGES)[number]) ? Number(sp.days) : 90;
  const points = await getSeries(metric.id, days);
  const latest = points.at(-1)?.v ?? null;
  const change = percentChange(points[0]?.v, latest);
  const canManage = org.role !== "member";

  const supabase = await createClient();
  const { data: events } = await supabase
    .from("alert_events")
    .select("id, message, created_at")
    .eq("metric_id", metric.id)
    .order("created_at", { ascending: false })
    .limit(8);

  return (
    <>
      <div className="grid gap-1">
        <Link href="/metrics" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Metrics
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{metric.label}</h1>
      </div>

      <Card>
        <CardHeader className="sm:grid-cols-[1fr_auto]">
          <div>
            <CardDescription>Latest</CardDescription>
            <p className="mt-1 text-3xl font-semibold tracking-tight tabular">{formatValue(latest, metric.unit)}</p>
            <p className={cn("mt-1 text-sm tabular", tone(change) === "up" && "text-up", tone(change) === "down" && "text-down")}>
              {formatPercent(change)} over {days} days
            </p>
          </div>
          <nav className="flex gap-1 self-start rounded-lg bg-muted p-1" aria-label="Time range">
            {RANGES.map((r) => (
              <Link
                key={r}
                href={`?days=${r}`}
                scroll={false}
                className={cn(
                  "rounded-md px-2.5 py-1 text-sm tabular",
                  r === days ? "bg-card font-medium shadow-xs" : "text-muted-foreground hover:text-foreground",
                )}
                aria-current={r === days ? "true" : undefined}
              >
                {r}d
              </Link>
            ))}
          </nav>
        </CardHeader>
        <CardContent>
          <TrendChart points={points} unit={metric.unit} tone={tone(change)} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>New alert</CardTitle>
            <CardDescription>Get notified when {metric.label.toLowerCase()} crosses a line you set.</CardDescription>
          </CardHeader>
          <CardContent>
            <AlertRuleForm metricId={metric.id} metricLabel={metric.label} unit={metric.unit} canNotifyOthers={canManage} />
          </CardContent>
        </Card>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Alerts on this metric</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <AlertRuleList orgId={org.id} metricId={metric.id} compact />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent triggers</CardTitle>
            </CardHeader>
            <CardContent>
              {(events ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No alerts have fired yet.</p>
              ) : (
                <ul className="grid gap-3">
                  {(events ?? []).map((e) => (
                    <li key={e.id} className="grid gap-0.5 border-l-2 border-warn pl-3 text-sm">
                      <span>{e.message}</span>
                      <span className="text-xs text-muted-foreground tabular">{dateTime(e.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {canManage && (
            <Card>
              <CardHeader>
                <CardTitle>Import history</CardTitle>
                <CardDescription>Add past values from a spreadsheet with a date and a value column.</CardDescription>
              </CardHeader>
              <CardContent>
                <SpreadsheetImport
                  fields={[
                    { key: "date", label: "Date", type: "date", required: true, aliases: ["day", "time", "timestamp", "recorded at"] },
                    { key: "value", label: "Value", type: "number", required: true, aliases: ["amount", "price", "qty", "quantity", "stock", "count"] },
                  ]}
                  onImport={importMetricHistory.bind(null, metric.id)}
                  importLabel="Import"
                />
              </CardContent>
            </Card>
          )}

          {canManage && (
            <Card>
              <CardHeader>
                <CardTitle>Record a value</CardTitle>
                <CardDescription>For testing alerts, or for numbers you track by hand.</CardDescription>
              </CardHeader>
              <CardContent>
                <RecordValueForm metricId={metric.id} unit={metric.unit} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

export function MetricDetailView(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <MetricDetail {...props} />
      </Suspense>
    </div>
  );
}
