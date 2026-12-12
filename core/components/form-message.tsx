import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { FormState } from "@/core/auth/actions";

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.error && !state?.message) return null;
  const isError = Boolean(state.error);
  return (
    <p
      role={isError ? "alert" : "status"}
      className={
        isError
          ? "flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          : "flex items-start gap-2 rounded-md bg-up/10 px-3 py-2 text-sm text-foreground"
      }
    >
      {isError ? <AlertCircle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-up" />}
      {state.error ?? state.message}
    </p>
  );
}
