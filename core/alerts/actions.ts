"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/core/supabase/server";
import { requireOrg } from "@/core/auth/session";
import type { FormState } from "@/core/auth/actions";
import type { Enums } from "@/db/database.types";

const CONDITIONS = ["below", "above", "drops_by_pct", "rises_by_pct"] as const;
const RECIPIENTS = ["me", "admins", "everyone"] as const;

export async function createAlertRule(_: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireOrg();
  const metricId = String(formData.get("metric_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const condition = String(formData.get("condition") ?? "") as Enums<"alert_condition">;
  const threshold = Number(formData.get("threshold"));
  const windowDays = Number(formData.get("window_days") || 1);
  const cooldown = Number(formData.get("cooldown_minutes") || 60);
  const recipients = String(formData.get("recipients") || "me") as Enums<"alert_recipients">;
  const channels = ["in_app", ...formData.getAll("channels").map(String).filter((c) => c === "email" || c === "sms")];

  if (!metricId) return { error: "Choose what to watch." };
  if (!name) return { error: "Give the alert a name." };
  if (!CONDITIONS.includes(condition as (typeof CONDITIONS)[number])) return { error: "Choose a condition." };
  if (!Number.isFinite(threshold)) return { error: "Enter a number for the threshold." };
  if (!RECIPIENTS.includes(recipients as (typeof RECIPIENTS)[number])) return { error: "Choose who gets notified." };
  if (recipients !== "me" && org.role === "member") return { error: "Only admins can notify other people." };

  const supabase = await createClient();
  const { error } = await supabase.from("alert_rules").insert({
    org_id: org.id,
    metric_id: metricId,
    name,
    condition,
    threshold,
    window_days: Math.min(365, Math.max(1, Math.round(windowDays))),
    cooldown_minutes: Math.min(43200, Math.max(0, Math.round(cooldown))),
    recipients,
    channels,
    created_by: user.id,
  });
  if (error) return { error: error.message };

  revalidatePath(`/metrics/${metricId}`);
  revalidatePath("/alerts");
  return { message: "Alert created. You'll be notified the next time it's triggered." };
}

export async function setAlertRuleEnabled(formData: FormData) {
  await requireOrg();
  const id = String(formData.get("rule_id") ?? "");
  const enabled = formData.get("enabled") === "true";
  const supabase = await createClient();
  // Re-arm on resume so the next crossing fires.
  await supabase.from("alert_rules").update({ enabled, ...(enabled ? { last_state: false } : {}) }).eq("id", id);
  revalidatePath("/alerts");
  revalidatePath("/metrics", "layout");
}

export async function deleteAlertRule(formData: FormData) {
  await requireOrg();
  const id = String(formData.get("rule_id") ?? "");
  const supabase = await createClient();
  await supabase.from("alert_rules").delete().eq("id", id);
  revalidatePath("/alerts");
  revalidatePath("/metrics", "layout");
}

/** Manually record a value (owners and admins). Products normally record values from server jobs. */
export async function recordValue(_: FormState, formData: FormData): Promise<FormState> {
  const { org } = await requireOrg();
  if (org.role === "member") return { error: "Only admins can record values." };
  const metricId = String(formData.get("metric_id") ?? "");
  const value = Number(formData.get("value"));
  if (!Number.isFinite(value)) return { error: "Enter a number." };

  const supabase = await createClient();
  const { error } = await supabase.from("metric_points").insert({ metric_id: metricId, org_id: org.id, value, source: "manual" });
  if (error) return { error: error.message };
  revalidatePath(`/metrics/${metricId}`);
  revalidatePath("/metrics");
  return { message: "Value recorded. Any matching alerts were checked." };
}

export async function markAllNotificationsRead() {
  const { user } = await requireOrg();
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
}
