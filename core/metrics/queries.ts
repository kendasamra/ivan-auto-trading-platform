import { createClient } from "@/core/supabase/server";
import { percentChange, type SeriesPoint } from "@/core/metrics/format";

export type { SeriesPoint };

/** Daily (or hourly) series for one metric, oldest first. */
export async function getSeries(metricId: string, days = 90): Promise<SeriesPoint[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("metric_series", {
    p_metric: metricId,
    p_days: days,
    p_bucket: days <= 2 ? "hour" : "day",
  });
  if (error) throw error;
  return (data ?? []).map((r) => ({ t: r.bucket, v: Number(r.last_value), min: Number(r.min_value), max: Number(r.max_value) }));
}

export type MetricSummary = {
  id: string;
  key: string;
  label: string;
  unit: string | null;
  latest: number | null;
  latestAt: string | null;
  change30: number | null;
  spark: SeriesPoint[];
};

/** Every metric in the organization with its latest value, 30-day change and a sparkline. */
export async function listMetrics(orgId: string, limit = 60): Promise<MetricSummary[]> {
  const supabase = await createClient();
  const { data: metrics, error } = await supabase
    .from("metrics")
    .select("id, key, label, unit")
    .eq("org_id", orgId)
    .order("label")
    .limit(limit);
  if (error) throw error;

  return Promise.all(
    (metrics ?? []).map(async (m) => {
      const spark = await getSeries(m.id, 30);
      const { data: last } = await supabase
        .from("metric_points")
        .select("value, recorded_at")
        .eq("metric_id", m.id)
        .order("recorded_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const latest = last ? Number(last.value) : null;
      return {
        ...m,
        latest,
        latestAt: last?.recorded_at ?? null,
        change30: percentChange(spark[0]?.v, latest),
        spark,
      };
    }),
  );
}

export async function getMetric(metricId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("metrics").select("id, org_id, key, label, unit").eq("id", metricId).maybeSingle();
  return data;
}
