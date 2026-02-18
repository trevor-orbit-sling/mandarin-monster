import { NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { assertCardOwnership, adminDb } from "@/lib/db";
import { getProviders } from "@/lib/providers";
import { mediaPath, uploadMediaBytes } from "@/lib/storage";
import { logAppEvent } from "@/lib/api/events";

const schema = z.object({
  prompt: z.string().min(1).max(2000),
  styleTags: z.array(z.string().min(1).max(80)).max(10).optional(),
  cardId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return badRequest("Invalid image generation payload", parsed.error.flatten());
    }

    await assertCardOwnership(user.id, parsed.data.cardId);

    const providers = getProviders();
    const image = await providers.image.generate({
      prompt: parsed.data.prompt,
      styleTags: parsed.data.styleTags,
    });

    if (image.bytes.length === 0) {
      return badRequest(
        "Image generation unavailable. Configure OPENAI_API_KEY and retry.",
      );
    }

    const ext = image.contentType.includes("png") ? "png" : "jpg";
    const path = mediaPath(user.id, parsed.data.cardId, ext);
    const uploaded = await uploadMediaBytes({
      path,
      bytes: image.bytes,
      contentType: image.contentType,
    });

    const db = adminDb();
    const { data: media, error } = await db
      .from("card_media")
      .insert({
        card_id: parsed.data.cardId,
        media_type: "image",
        source_type: "ai_generated",
        storage_path: uploaded.path,
        provider: "openai",
        metadata: {
          prompt: parsed.data.prompt,
          styleTags: parsed.data.styleTags ?? [],
        },
      })
      .select("id")
      .single();

    if (error || !media) {
      throw new Error(error?.message ?? "Failed to save media metadata");
    }

    await logAppEvent({
      userId: user.id,
      eventName: "image_generated",
      payload: {
        cardId: parsed.data.cardId,
        mediaId: media.id,
      },
    });

    return ok({
      id: media.id,
      cardId: parsed.data.cardId,
      mediaType: "image",
      sourceType: "ai_generated",
      provider: "openai",
      storagePath: uploaded.path,
      imageUrl: uploaded.signedUrl,
    });
  } catch (error) {
    return serverError("Failed to generate image", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
