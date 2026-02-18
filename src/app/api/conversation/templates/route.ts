import { ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { adminDb } from "@/lib/db";

export async function GET() {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const db = adminDb();
    const { data, error } = await db
      .from("conversation_templates")
      .select("id,name,situation,target_functions,difficulty_band")
      .order("created_at", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return ok({ templates: data ?? [] });
  } catch (error) {
    return serverError("Failed to fetch conversation templates", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
