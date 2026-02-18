import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function logAppEvent(input: {
  userId: string | null;
  eventName: string;
  payload?: Record<string, unknown>;
}) {
  if (!input.userId) {
    return;
  }

  try {
    const admin = createSupabaseAdminClient();
    await admin.from("app_events").insert({
      user_id: input.userId,
      event_name: input.eventName,
      event_payload: input.payload ?? {},
    });
  } catch {
    // logging should not break API responses
  }
}
