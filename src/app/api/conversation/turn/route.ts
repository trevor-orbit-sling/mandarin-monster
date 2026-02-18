/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { adminDb } from "@/lib/db";
import { getProviders } from "@/lib/providers";
import { mediaPath, uploadMediaBytes } from "@/lib/storage";
import { addXp, awardDailyCompletionIfEligible } from "@/lib/gamification/service";
import { xpForConversationTurn } from "@/lib/gamification/rules";
import { logAppEvent } from "@/lib/api/events";

const turnSchema = z.object({
  sessionId: z.string().uuid(),
  text: z.string().max(2000).optional(),
  audioBase64: z.string().optional(),
  audioMimeType: z.string().optional(),
  userLanguageHints: z.string().max(200).optional(),
});

function findUsedPriorityWords(text: string, words: string[]) {
  const lower = text.toLowerCase();
  return words.filter((word) => word && lower.includes(word.toLowerCase()));
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const payload = turnSchema.safeParse(await request.json());
    if (!payload.success) {
      return badRequest("Invalid turn payload", payload.error.flatten());
    }

    const db = adminDb();
    const providers = getProviders();

    const { data: session, error: sessionError } = await db
      .from("conversation_sessions")
      .select("id,user_id,template_id,custom_context,target_words")
      .eq("id", payload.data.sessionId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (sessionError) {
      throw new Error(sessionError.message);
    }

    if (!session) {
      return badRequest("Session not found");
    }

    const { data: template } = await db
      .from("conversation_templates")
      .select("id,name,situation")
      .eq("id", session.template_id)
      .maybeSingle();

    let transcript = payload.data.text?.trim() ?? "";

    if (!transcript && payload.data.audioBase64) {
      const audioBytes = Buffer.from(payload.data.audioBase64, "base64");
      transcript = await providers.stt.transcribe({
        audioBytes: new Uint8Array(audioBytes),
        mimeType: payload.data.audioMimeType,
      });
    }

    if (!transcript) {
      return badRequest("Provide either text or audioBase64");
    }

    const { data: historyRows, error: historyError } = await db
      .from("conversation_turns")
      .select("speaker,text")
      .eq("session_id", session.id)
      .order("created_at", { ascending: true })
      .limit(30);

    if (historyError) {
      throw new Error(historyError.message);
    }

    const history = (historyRows ?? []).map((row: { speaker: string; text: string }) => ({
      speaker: row.speaker as "user" | "assistant",
      text: row.text,
    }));

    await db.from("conversation_turns").insert({
      session_id: session.id,
      speaker: "user",
      text: transcript,
    });

    const reply = await providers.dialogue.reply({
      situation:
        template?.situation ||
        session.custom_context ||
        "Practical Mandarin conversation practice",
      customContext: session.custom_context ?? undefined,
      transcript,
      history,
      targetWords: (session.target_words as string[] | null) ?? [],
    });

    const tts = await providers.tts.synthesize({
      text: reply.replyTextZh,
      voiceStyle: "alloy",
      speed: 1,
    });

    let audioUrl: string | null = null;
    let audioPath: string | null = null;

    if (tts.bytes.length > 0) {
      const path = mediaPath(user.id, session.id, "mp3");
      const uploaded = await uploadMediaBytes({
        path,
        bytes: tts.bytes,
        contentType: tts.contentType,
      });
      audioUrl = uploaded.signedUrl;
      audioPath = uploaded.path;
    }

    await db.from("conversation_turns").insert({
      session_id: session.id,
      speaker: "assistant",
      text: reply.replyTextZh,
      audio_path: audioPath,
      feedback_json: reply.feedback,
    });

    const { data: priorityCards } = await db
      .from("priority_intake")
      .select("cards!inner(front_trad,front_simp)")
      .eq("boost_active", true)
      .gt("boost_until", new Date().toISOString())
      .limit(200);

    const priorityWords = (priorityCards ?? [])
      .flatMap((row: any) => {
        const card = Array.isArray(row.cards) ? row.cards[0] : row.cards;
        return [card?.front_trad, card?.front_simp].filter(Boolean) as string[];
      })
      .filter(Boolean);

    const usedPriorityWords = Array.from(
      new Set(findUsedPriorityWords(`${transcript} ${reply.replyTextZh}`, priorityWords)),
    );

    await logAppEvent({
      userId: user.id,
      eventName: "conversation_turn",
      payload: {
        sessionId: session.id,
        usedPriorityWords,
      },
    });

    const xpDelta = xpForConversationTurn();
    await addXp({
      userId: user.id,
      xpDelta,
      reason: "conversation_turn",
      payload: { sessionId: session.id },
    });

    const bonus = await awardDailyCompletionIfEligible(user.id);

    return ok({
      transcript,
      aiReply: reply.replyTextZh,
      audioUrl,
      feedback: reply.feedback,
      xpDelta: xpDelta + bonus.bonusXp,
      bonusAwarded: bonus.awarded,
      usedPriorityWords,
    });
  } catch (error) {
    return serverError("Failed to process conversation turn", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
