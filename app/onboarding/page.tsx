import type { Metadata } from "next";
import { Brand } from "@/core/components/brand";
import { OnboardingForm } from "@/core/orgs/onboarding-form";
import { product } from "@/product.config";

export const metadata: Metadata = { title: "Create your organization" };

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-12">
      <Brand className="mb-8" href={product.homePath} />
      <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-xs">
        <h1 className="text-lg font-semibold">Create your organization</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Your organization is your team&apos;s private workspace. You can invite colleagues next.
        </p>
        <OnboardingForm />
      </div>
    </div>
  );
}
