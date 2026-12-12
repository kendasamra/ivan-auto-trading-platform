import { Suspense } from "react";
import type { Metadata } from "next";
import { SignupForm } from "@/core/auth/components/signup-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">Set up a workspace for your team in a minute.</p>
      <Suspense>
        <SignupForm />
      </Suspense>
    </>
  );
}
