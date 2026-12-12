import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/core/supabase/server";
import { product } from "@/product.config";

/** Finishes email confirmation and magic-link sign-in by exchanging the code for a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? product.homePath;
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : product.homePath;

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  return NextResponse.redirect(`${origin}/login?error=link_expired`);
}
