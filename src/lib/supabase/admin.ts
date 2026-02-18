/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

let adminClient: any = null;

export function createSupabaseAdminClient() {
  if (!adminClient) {
    adminClient = createClient(env.supabaseUrl(), env.supabaseServiceRole(), {
      auth: {
        persistSession: false,
      },
    });
  }

  return adminClient;
}
