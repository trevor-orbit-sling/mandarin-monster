import { randomUUID } from "node:crypto";
import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export function mediaPath(userId: string, cardId: string, ext: string) {
  return `${userId}/${cardId}/${randomUUID()}.${ext}`;
}

export async function uploadMediaBytes(input: {
  path: string;
  bytes: Uint8Array;
  contentType: string;
}) {
  const admin = createSupabaseAdminClient();
  const bucket = env.mediaBucket;

  const { error } = await admin.storage
    .from(bucket)
    .upload(input.path, input.bytes, {
      contentType: input.contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(error.message);
  }

  const { data, error: signedError } = await admin.storage
    .from(bucket)
    .createSignedUrl(input.path, 60 * 60 * 24 * 7);

  if (signedError) {
    throw new Error(signedError.message);
  }

  return {
    bucket,
    path: input.path,
    signedUrl: data.signedUrl,
  };
}
