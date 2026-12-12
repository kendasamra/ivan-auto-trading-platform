"use client";

import { useActionState } from "react";
import { createOrganization } from "@/core/orgs/actions";
import { product } from "@/product.config";
import { Input } from "@/core/ui/input";
import { Label } from "@/core/ui/label";
import { SubmitButton } from "@/core/components/submit-button";
import { FormMessage } from "@/core/components/form-message";

export function OnboardingForm() {
  const [state, action] = useActionState(createOrganization, undefined);
  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="name">{product.onboarding.orgNameLabel}</Label>
        <Input id="name" name="name" placeholder={product.onboarding.orgNamePlaceholder} autoComplete="organization" required />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-full">Create organization</SubmitButton>
    </form>
  );
}
