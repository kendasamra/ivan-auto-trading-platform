import { Suspense } from "react";
import type { Metadata } from "next";
import { Brand } from "@/core/components/brand";
import { SubmitButton } from "@/core/components/submit-button";
import { acceptInvite } from "@/core/orgs/actions";
import { requireUser } from "@/core/auth/session";

export const metadata: Metadata = { title: "Join organization" };

async function InviteCard({ params, searchParams }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const { error } = await searchParams;
  const user = await requireUser();

  return (
    <>
      <h1 className="text-lg font-semibold">You&apos;ve been invited</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Accept to join the organization as <span className="font-medium text-foreground">{user.email}</span>. The
        invite must have been sent to this email.
      </p>
      {typeof error === "string" && (
        <p role="alert" className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <form action={acceptInvite}>
        <input type="hidden" name="token" value={token} />
        <SubmitButton className="w-full">Accept invite</SubmitButton>
      </form>
    </>
  );
}

export default function InvitePage(props: PageProps<"/invite/[token]">) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-12">
      <Brand className="mb-8" />
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-xs">
        <Suspense>
          <InviteCard {...props} />
        </Suspense>
      </div>
    </div>
  );
}
