"use client";

import { useActionState, useState } from "react";
import { createAlertRule } from "@/core/alerts/actions";
import { Input } from "@/core/ui/input";
import { Label } from "@/core/ui/label";
import { SubmitButton } from "@/core/components/submit-button";
import { FormMessage } from "@/core/components/form-message";

const SELECT =
  "h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Create an alert on one metric. */
export function AlertRuleForm({
  metricId,
  metricLabel,
  unit,
  canNotifyOthers,
}: {
  metricId: string;
  metricLabel: string;
  unit?: string | null;
  canNotifyOthers: boolean;
}) {
  const [state, action] = useActionState(createAlertRule, undefined);
  const [condition, setCondition] = useState("below");
  const pct = condition === "drops_by_pct" || condition === "rises_by_pct";

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="metric_id" value={metricId} />
      <div className="grid gap-2">
        <Label htmlFor="alert-name">Alert name</Label>
        <Input id="alert-name" name="name" defaultValue={`${metricLabel} alert`} required maxLength={120} />
      </div>

      <div className="grid gap-4 sm:grid-cols-[1.2fr_1fr]">
        <div className="grid gap-2">
          <Label htmlFor="alert-condition">Notify me when the value</Label>
          <select id="alert-condition" name="condition" className={SELECT} value={condition} onChange={(e) => setCondition(e.target.value)}>
            <option value="below">falls below</option>
            <option value="above">rises above</option>
            <option value="drops_by_pct">drops by a percentage</option>
            <option value="rises_by_pct">rises by a percentage</option>
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="alert-threshold">{pct ? "Percent" : `Threshold${unit ? ` (${unit})` : ""}`}</Label>
          <Input id="alert-threshold" name="threshold" type="number" step="any" required placeholder={pct ? "20" : "0"} />
        </div>
      </div>

      {pct && (
        <div className="grid gap-2">
          <Label htmlFor="alert-window">Compared with the value this many days earlier</Label>
          <Input id="alert-window" name="window_days" type="number" min={1} max={365} defaultValue={7} />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="alert-recipients">Who gets notified</Label>
          <select id="alert-recipients" name="recipients" className={SELECT} defaultValue="me">
            <option value="me">Only me</option>
            {canNotifyOthers && <option value="admins">Owners and admins</option>}
            {canNotifyOthers && <option value="everyone">Everyone in the organization</option>}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="alert-cooldown">Quiet period after an alert</Label>
          <select id="alert-cooldown" name="cooldown_minutes" className={SELECT} defaultValue="60">
            <option value="0">None</option>
            <option value="15">15 minutes</option>
            <option value="60">1 hour</option>
            <option value="360">6 hours</option>
            <option value="1440">1 day</option>
          </select>
        </div>
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">Also send by</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="channels" value="email" className="size-4 accent-[var(--primary)]" /> Email
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="channels" value="sms" className="size-4 accent-[var(--primary)]" /> Text message
        </label>
        <p className="text-xs text-muted-foreground">
          In-app notifications are always on. Email and text messages are queued and start sending once a provider is connected.
        </p>
      </fieldset>

      <FormMessage state={state} />
      <SubmitButton className="justify-self-start">Create alert</SubmitButton>
    </form>
  );
}
