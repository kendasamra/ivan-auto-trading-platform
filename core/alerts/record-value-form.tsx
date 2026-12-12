"use client";

import { useActionState } from "react";
import { recordValue } from "@/core/alerts/actions";
import { Input } from "@/core/ui/input";
import { SubmitButton } from "@/core/components/submit-button";
import { FormMessage } from "@/core/components/form-message";

export function RecordValueForm({ metricId, unit }: { metricId: string; unit?: string | null }) {
  const [state, action] = useActionState(recordValue, undefined);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="metric_id" value={metricId} />
      <div className="flex gap-2">
        <Input name="value" type="number" step="any" required placeholder={unit ? `Value in ${unit}` : "Value"} aria-label="New value" />
        <SubmitButton variant="outline">Record</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
