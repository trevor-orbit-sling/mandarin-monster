import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { assertCardOwnership, adminDb } from "@/lib/db";
import { getProviders } from "@/lib/providers";
import { mediaPath, uploadMediaBytes } from "@/lib/storage";
import { logAppEvent } from "@/lib/api/events";

const schema = z.object({
  text: z.string().min(1).max(4000),
  voiceStyle: z.string().max(40).optional(),
  speed: z.number().min(0.5).max(2).optional(),
  cardId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return badRequest("Invalid TTS payload", parsed.error.flatten());
    }

    if (parsed.data.cardId) {
      await assertCardOwnership(user.id, parsed.data.cardId);
    }

    const providers = getProviders();
    const speech = await providers.tts.synthesize({
      text: parsed.data.text,
      voiceStyle: parsed.data.voiceStyle,
      speed: parsed.data.speed,
    });

    if (speech.bytes.length === 0) {
      return badRequest("TTS unavailable. Configure OPENAI_API_KEY and retry.");
    }

    const cardId = parsed.data.cardId ?? randomUUID();
    const path = mediaPath(user.id, cardId, "mp3");
    const uploaded = await uploadMediaBytes({
      path,
      bytes: speech.bytes,
      contentType: speech.contentType,
    });

    const db = adminDb();
    let mediaId: string | null = null;

    if (parsed.data.cardId) {
      const { data: media, error: mediaError } = await db
        .from("card_media")
        .insert({
          card_id: parsed.data.cardId,
          media_type: "audio",
          source_type: "ai_generated",
          storage_path: uploaded.path,
          provider: "openai",
          metadata: {
            text: parsed.data.text,
            voiceStyle: parsed.data.voiceStyle ?? "alloy",
            speed: parsed.data.speed ?? 1,
          },
        })
        .select("id")
        .single();

      if (mediaError) {
        throw new Error(mediaError.message);
      }
      mediaId = media?.id ?? null;
    }

    await logAppEvent({
      userId: user.id,
      eventName: "tts_generated",
      payload: {
        cardId: parsed.data.cardId ?? null,
        mediaId,
      },
    });

    return ok({
      mediaId,
      audioUrl: uploaded.signedUrl,
      storagePath: uploaded.path,
      contentType: speech.contentType,
    });
  } catch (error) {
    return serverError("Failed to generate TTS", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
