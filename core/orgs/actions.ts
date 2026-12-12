"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/core/supabase/server";
import { ACTIVE_ORG_COOKIE, requireOrg, requireUser } from "@/core/auth/session";
import type { FormState } from "@/core/auth/actions";
import { product } from "@/product.config";

const COOKIE_OPTS = { path: "/", httpOnly: true, sameSite: "lax" as const, maxAge: 60 * 60 * 24 * 365 };

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "org"}-${suffix}`;
}

export async function createOrganization(_: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Enter your company name." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_organization", { p_name: name, p_slug: slugify(name) });
  if (error || !data) return { error: error?.message ?? "Could not create the organization." };

  (await cookies()).set(ACTIVE_ORG_COOKIE, data.id, COOKIE_OPTS);
  redirect(product.homePath);
}

export async function switchOrganization(formData: FormData) {
  const orgId = String(formData.get("org_id") ?? "");
  if (orgId) (await cookies()).set(ACTIVE_ORG_COOKIE, orgId, COOKIE_OPTS);
  redirect(product.homePath);
}

export async function renameOrganization(_: FormState, formData: FormData): Promise<FormState> {
  const { org } = await requireOrg();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Enter a name." };

  const supabase = await createClient();
  const { error } = await supabase.from("organizations").update({ name }).eq("id", org.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function createInvite(_: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireOrg();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = formData.get("role") === "admin" ? "admin" : "member";
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid email address." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("invites")
    .insert({ org_id: org.id, email, role, invited_by: user.id });
  if (error) {
    return {
      error: error.code === "23505" ? "That person already has an open invite." : error.message,
    };
  }
  revalidatePath("/settings");
  return { message: `Invite created for ${email}. Copy the link below and send it to them.` };
}

export async function revokeInvite(formData: FormData) {
  await requireOrg();
  const id = String(formData.get("invite_id") ?? "");
  const supabase = await createClient();
  await supabase.from("invites").delete().eq("id", id);
  revalidatePath("/settings");
}

export async function acceptInvite(formData: FormData) {
  await requireUser();
  const token = String(formData.get("token") ?? "");
  const supabase = await createClient();
  const { data: orgId, error } = await supabase.rpc("accept_invite", { p_token: token });
  if (error || !orgId) redirect(`/invite/${token}?error=${encodeURIComponent(error?.message ?? "failed")}`);

  (await cookies()).set(ACTIVE_ORG_COOKIE, orgId, COOKIE_OPTS);
  redirect(product.homePath);
}
