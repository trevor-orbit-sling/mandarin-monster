"use client";

import { createBrowserClient } from "@supabase/ssr";
import { hasSupabaseConfig } from "@/lib/env";

export function createBrowserSupabaseClient() {
  if (!hasSupabaseConfig) {
    throw new Error(
      "Supabase env vars are missing. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
