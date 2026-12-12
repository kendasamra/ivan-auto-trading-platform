"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/core/supabase/server";
import { requireOrg } from "@/core/auth/session";
import type { FormState } from "@/core/auth/actions";
import type { ImportRow } from "@/core/import/parse";

/** Import past values into a metric. Bind the metric id: importMetricHistory.bind(null, metricId). */
export async function importMetricHistory(metricId: string, rows: ImportRow[]): Promise<FormState> {
  const { org } = await requireOrg();
  if (org.role === "member") return { error: "Only owners and admins can import values." };
  if (!Array.isArray(rows) || rows.length === 0) return { error: "There are no rows to import." };
  if (rows.length > 5000) return { error: "Up to 5,000 rows per import." };

  const points = rows
    .map((r) => ({ at: typeof r.date === "string" ? new Date(r.date) : null, value: typeof r.value === "number" ? r.value : NaN }))
    .filter((p) => p.at && !Number.isNaN(p.at.getTime()) && Number.isFinite(p.value))
    .sort((a, b) => a.at!.getTime() - b.at!.getTime());
  if (points.length === 0) return { error: "None of the rows had both a valid date and a number." };

  const supabase = await createClient();
  for (let i = 0; i < points.length; i += 1000) {
    const { error } = await supabase.from("metric_points").insert(
      points.slice(i, i + 1000).map((p) => ({ metric_id: metricId, org_id: org.id, value: p.value, recorded_at: p.at!.toISOString(), source: "import" })),
    );
    if (error) return { error: `Imported ${i.toLocaleString("en-US")} rows, then stopped: ${error.message}` };
  }
  revalidatePath(`/metrics/${metricId}`);
  revalidatePath("/metrics");
  return { message: `Imported ${points.length.toLocaleString("en-US")} values. The chart now includes them.` };
}
