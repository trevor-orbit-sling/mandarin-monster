import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { env } from "@/lib/env";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { assertCardOwnership, adminDb } from "@/lib/db";
import { logAppEvent } from "@/lib/api/events";

const schema = z.object({
  cardId: z.string().uuid(),
  fileName: z.string().min(1).max(255),
  contentType: z.string().min(1).max(120),
});

function extensionFromName(fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (!ext || ext.length > 8) {
    return "bin";
  }
  return ext;
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return badRequest("Invalid upload payload", parsed.error.flatten());
    }

    await assertCardOwnership(user.id, parsed.data.cardId);

    const db = adminDb();
    const ext = extensionFromName(parsed.data.fileName);
    const path = `${user.id}/${parsed.data.cardId}/${randomUUID()}.${ext}`;

    const { data: signed, error: signedError } = await db.storage
      .from(env.mediaBucket)
      .createSignedUploadUrl(path);

    if (signedError || !signed) {
      throw new Error(signedError?.message ?? "Failed to create signed upload URL");
    }

    const { data: media, error: mediaError } = await db
      .from("card_media")
      .insert({
        card_id: parsed.data.cardId,
        media_type: "image",
        source_type: "user_upload",
        storage_path: path,
        provider: "user",
        metadata: {
          fileName: parsed.data.fileName,
          contentType: parsed.data.contentType,
        },
      })
      .select("id")
      .single();

    if (mediaError || !media) {
      throw new Error(mediaError?.message ?? "Failed to create media record");
    }

    await logAppEvent({
      userId: user.id,
      eventName: "image_upload_registered",
      payload: {
        cardId: parsed.data.cardId,
        mediaId: media.id,
      },
    });

    return ok({
      assetId: media.id,
      storagePath: path,
      signedUploadUrl: signed.signedUrl,
      token: signed.token,
      path: signed.path,
    });
  } catch (error) {
    return serverError("Failed to create image upload URL", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
