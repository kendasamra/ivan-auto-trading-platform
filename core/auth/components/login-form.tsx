"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "@/core/auth/actions";
import { Input } from "@/core/ui/input";
import { Label } from "@/core/ui/label";
import { SubmitButton } from "@/core/components/submit-button";
import { FormMessage } from "@/core/components/form-message";
import { product } from "@/product.config";

export function LoginForm() {
  const next = useSearchParams().get("next") ?? product.homePath;
  const [state, action] = useActionState(signIn, undefined);

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next} />
      <div className="grid gap-2">
        <Label htmlFor="email">Work email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@company.com" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-full">Sign in</SubmitButton>
      {product.access.publicSignup || next.startsWith("/invite/") ? (
        <p className="text-center text-sm text-muted-foreground">
          New here?{" "}
          <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-medium text-foreground underline-offset-4 hover:underline">
            Create an account
          </Link>
        </p>
      ) : (
        <p className="text-center text-sm text-muted-foreground">Access is by invitation. Ask your administrator for an invite.</p>
      )}
    </form>
  );
}
