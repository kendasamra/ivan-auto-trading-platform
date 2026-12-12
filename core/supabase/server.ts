import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";
import type { Database } from "@/db/database.types";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * Create one per request; never store it in a module-level variable.
 */
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase checks token expiry with the current time. With Partial Prefetching, cookies can resolve
  // during a prefetch, where reading the time is not allowed, so wait for the real request first.
  await io();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component, where cookies can't be set.
            // Safe to ignore: proxy.ts refreshes the session on every request.
          }
        },
      },
    },
  );
}
