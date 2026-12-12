"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/core/supabase/server";
import { product } from "@/product.config";

export type FormState = { error?: string; message?: string } | undefined;

/** Only allow redirects back into this app. */
function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : product.homePath;
}

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };

  redirect(safeNext(formData.get("next")));
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!fullName || !email) return { error: "Enter your name and email." };
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };

  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext(formData.get("next")))}`,
    },
  });
  if (error) {
    const blocked = /signup_not_allowed|database error saving new user/i.test(error.message);
    return {
      error: blocked
        ? "This email isn't invited. Use the address your invite was sent to, or ask your administrator for an invite."
        : error.message,
    };
  }

  // With email confirmation on (Supabase's default) there is no session yet.
  if (!data.session) {
    return { message: `We sent a confirmation link to ${email}. Open it to finish creating your account.` };
  }
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
