import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export function adminDb() {
  return createSupabaseAdminClient();
}

export async function assertCardOwnership(userId: string, cardId: string) {
  const db = adminDb();
  const { data, error } = await db
    .from("cards")
    .select("id")
    .eq("id", cardId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Card not found");
  }
}

export function startOfTodayUtc(now = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0),
  );
}

export function todayDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}
