import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/core/supabase/server";
import type { Enums } from "@/db/database.types";

export const ACTIVE_ORG_COOKIE = "dh_active_org";

export type OrgRole = Enums<"org_role">;
export type OrgSummary = { id: string; name: string; slug: string; role: OrgRole };
export type CurrentUser = { id: string; email: string; fullName: string | null; avatarUrl: string | null };

/** The signed-in user, or a redirect to /login. Request-time only: wrap callers in <Suspense>. */
export async function requireUser(): Promise<CurrentUser> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, avatar_url")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? "",
    fullName: profile?.full_name ?? null,
    avatarUrl: profile?.avatar_url ?? null,
  };
}

/** Every organization the user belongs to, with their role in it. */
export async function getMyOrgs(userId: string): Promise<OrgSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("memberships")
    .select("role, organizations(id, name, slug)")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw error;

  return (data ?? []).flatMap((m) =>
    m.organizations ? [{ ...m.organizations, role: m.role }] : [],
  );
}

/** The organization the user is working in (from a cookie), falling back to their first one. */
export async function getActiveOrg(userId: string) {
  const orgs = await getMyOrgs(userId);
  const wanted = (await cookies()).get(ACTIVE_ORG_COOKIE)?.value;
  const active = orgs.find((o) => o.id === wanted) ?? orgs[0] ?? null;
  return { orgs, active };
}

/** User + active org, or a redirect to onboarding when they have no organization yet. */
export async function requireOrg() {
  const user = await requireUser();
  const { orgs, active } = await getActiveOrg(user.id);
  if (!active) redirect("/onboarding");
  return { user, orgs, org: active };
}

export function initials(nameOrEmail: string) {
  const base = nameOrEmail.includes("@") ? nameOrEmail.split("@")[0] : nameOrEmail;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}
