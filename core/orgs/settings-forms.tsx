"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { createInvite, renameOrganization } from "@/core/orgs/actions";
import { Button } from "@/core/ui/button";
import { Input } from "@/core/ui/input";
import { Label } from "@/core/ui/label";
import { SubmitButton } from "@/core/components/submit-button";
import { FormMessage } from "@/core/components/form-message";

export function OrgNameForm({ name, disabled }: { name: string; disabled: boolean }) {
  const [state, action] = useActionState(renameOrganization, undefined);
  return (
    <form action={action} className="grid gap-3">
      <Label htmlFor="org-name">Name</Label>
      <div className="flex gap-2">
        <Input id="org-name" name="name" defaultValue={name} disabled={disabled} required />
        <SubmitButton variant="outline" disabled={disabled}>Save</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function InviteForm() {
  const [state, action] = useActionState(createInvite, undefined);
  return (
    <form action={action} className="grid gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input name="email" type="email" placeholder="teammate@company.com" aria-label="Email" required />
        <select
          name="role"
          aria-label="Role"
          defaultValue="member"
          className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>
        <SubmitButton>Create invite</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function CopyInviteLink({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(`${window.location.origin}/invite/${token}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
}
