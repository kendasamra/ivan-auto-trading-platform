import { Suspense } from "react";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { requireOrg } from "@/core/auth/session";
import { createClient } from "@/core/supabase/server";
import { deleteAlertRule, setAlertRuleEnabled } from "@/core/alerts/actions";
import { formatValue, dateTime } from "@/core/metrics/format";
import { Badge } from "@/core/ui/badge";
import { Button } from "@/core/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/core/ui/card";
import { Skeleton } from "@/core/ui/skeleton";

const RECIPIENT_LABEL = { me: "Only me", admins: "Owners and admins", everyone: "Everyone" } as const;

function describe(r: { condition: string; threshold: number; window_days: number }, unit: string | null) {
  switch (r.condition) {
    case "below":
      return `Falls below ${formatValue(r.threshold, unit)}`;
    case "above":
      return `Rises above ${formatValue(r.threshold, unit)}`;
    case "drops_by_pct":
      return `Drops ${r.threshold}% within ${r.window_days} day${r.window_days === 1 ? "" : "s"}`;
    default:
      return `Rises ${r.threshold}% within ${r.window_days} day${r.window_days === 1 ? "" : "s"}`;
  }
}

/** Alert rules, optionally for one metric. Server component. */
export async function AlertRuleList({
  orgId,
  metricId,
  compact = false,
  emptyText = "No alerts yet.",
}: {
  orgId: string;
  metricId?: string | string[];
  compact?: boolean;
  emptyText?: string;
}) {
  const supabase = await createClient();
  let query = supabase
    .from("alert_rules")
    .select("id, name, condition, threshold, window_days, recipients, channels, enabled, last_triggered_at, metric_id, metrics(label, unit)")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });
  if (Array.isArray(metricId)) query = query.in("metric_id", metricId.length ? metricId : ["00000000-0000-0000-0000-000000000000"]);
  else if (metricId) query = query.eq("metric_id", metricId);
  const { data: rules } = await query;

  if (!rules?.length) {
    return <p className="px-5 text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <ul className="divide-y">
      {rules.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3">
          <div className="grid min-w-0 flex-1 gap-0.5">
            <span className="flex items-center gap-2 font-medium">
              {r.name}
              {!r.enabled && <Badge variant="secondary">Paused</Badge>}
            </span>
            <span className="text-sm text-muted-foreground">
              {!compact && r.metrics && (
                <>
                  <Link href={`/metrics/${r.metric_id}`} className="text-foreground hover:underline">
                    {r.metrics.label}
                  </Link>
                  {": "}
                </>
              )}
              {describe(r, r.metrics?.unit ?? null)}. {RECIPIENT_LABEL[r.recipients]}
              {r.channels.length > 1 && `, plus ${r.channels.filter((c) => c !== "in_app").map((c) => (c === "sms" ? "text" : c)).join(" and ")}`}.
            </span>
            {r.last_triggered_at && <span className="text-xs text-muted-foreground tabular">Last fired {dateTime(r.last_triggered_at)}</span>}
          </div>
          <div className="flex items-center gap-1">
            <form action={setAlertRuleEnabled}>
              <input type="hidden" name="rule_id" value={r.id} />
              <input type="hidden" name="enabled" value={String(!r.enabled)} />
              <Button type="submit" variant="ghost" size="sm">
                {r.enabled ? "Pause" : "Resume"}
              </Button>
            </form>
            <form action={deleteAlertRule}>
              <input type="hidden" name="rule_id" value={r.id} />
              <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                Delete
              </Button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}

async function AlertsContent() {
  const { org } = await requireOrg();
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("alert_events")
    .select("id, message, created_at, metric_id")
    .eq("org_id", org.id)
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Alert rules</CardTitle>
          <CardDescription>Create alerts from any metric&apos;s page.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <AlertRuleList orgId={org.id} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Recent triggers</CardTitle>
        </CardHeader>
        <CardContent>
          {(events ?? []).length === 0 ? (
            <div className="grid justify-items-center gap-2 py-6 text-center">
              <BellRing className="size-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Nothing has triggered yet.</p>
            </div>
          ) : (
            <ul className="grid gap-3">
              {(events ?? []).map((e) => (
                <li key={e.id} className="grid gap-0.5 border-l-2 border-warn pl-3 text-sm">
                  <Link href={`/metrics/${e.metric_id}`} className="hover:underline">
                    {e.message}
                  </Link>
                  <span className="text-xs text-muted-foreground tabular">{dateTime(e.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function AlertsView() {
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Alerts</h1>
        <p className="text-sm text-muted-foreground">Rules that watch your numbers and notify the right people.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <AlertsContent />
      </Suspense>
    </div>
  );
}
