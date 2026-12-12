import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/core/auth/components/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">Welcome back. Sign in to your workspace.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
