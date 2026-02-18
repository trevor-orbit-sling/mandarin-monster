function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  supabaseUrl: () =>
    requireEnv("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: () =>
    requireEnv(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
  supabaseServiceRole: () =>
    requireEnv("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY),
  openAiApiKey: () => requireEnv("OPENAI_API_KEY", process.env.OPENAI_API_KEY),
  openAiDialogueModel:
    process.env.OPENAI_MODEL_DIALOGUE?.trim() || "gpt-4o-mini",
  openAiSttModel:
    process.env.OPENAI_MODEL_STT?.trim() || "gpt-4o-transcribe",
  openAiTtsModel:
    process.env.OPENAI_MODEL_TTS?.trim() || "gpt-4o-mini-tts",
  openAiImageModel:
    process.env.OPENAI_MODEL_IMAGE?.trim() || "gpt-image-1",
  mediaBucket: process.env.SUPABASE_STORAGE_MEDIA_BUCKET?.trim() || "card-media",
};

export const hasSupabaseConfig =
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const hasOpenAiConfig = Boolean(process.env.OPENAI_API_KEY);
