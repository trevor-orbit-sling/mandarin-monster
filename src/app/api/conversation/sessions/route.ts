import { NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { adminDb } from "@/lib/db";
import { logAppEvent } from "@/lib/api/events";

const sessionSchema = z.object({
  templateId: z.string().uuid().optional(),
  customContext: z.string().max(1000).optional(),
  targetHSK: z.number().int().min(1).max(9).optional(),
  targetWords: z.array(z.string().min(1)).max(30).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const parsed = sessionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return badRequest("Invalid session payload", parsed.error.flatten());
    }

    const db = adminDb();
    let template: {
      id: string;
      name: string;
      situation: string;
      target_functions: unknown;
      difficulty_band: string;
    } | null = null;

    if (parsed.data.templateId) {
      const { data, error } = await db
        .from("conversation_templates")
        .select("id,name,situation,target_functions,difficulty_band")
        .eq("id", parsed.data.templateId)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }
      template = data;
    }

    const fallbackSituation =
      parsed.data.customContext ||
      "A practical everyday Mandarin conversation with natural phrasing.";

    const { data: session, error: sessionError } = await db
      .from("conversation_sessions")
      .insert({
        user_id: user.id,
        template_id: template?.id ?? null,
        custom_context: parsed.data.customContext ?? null,
        target_words: parsed.data.targetWords ?? [],
      })
      .select("id,started_at")
      .single();

    if (sessionError || !session) {
      throw new Error(sessionError?.message ?? "Failed to create session");
    }

    const openingLine = `我们开始吧。情境是：${template?.situation ?? fallbackSituation}`;

    await db.from("conversation_turns").insert({
      session_id: session.id,
      speaker: "assistant",
      text: openingLine,
      feedback_json: {
        intentMatch: true,
        correctedPhrase: openingLine,
        explanationEn: "Opening guidance turn.",
      },
    });

    await logAppEvent({
      userId: user.id,
      eventName: "conversation_session_started",
      payload: {
        sessionId: session.id,
        templateId: template?.id ?? null,
      },
    });

    return ok({
      sessionId: session.id,
      openingLine,
      goals: {
        situation: template?.situation ?? fallbackSituation,
        targetFunctions: (template?.target_functions as string[] | null) ?? [],
        difficultyBand:
          template?.difficulty_band ||
          (parsed.data.targetHSK ? `hsk${parsed.data.targetHSK}` : "mixed"),
        targetWords: parsed.data.targetWords ?? [],
      },
    });
  } catch (error) {
    return serverError("Failed to start conversation session", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
