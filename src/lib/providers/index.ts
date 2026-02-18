import {
  OpenAiDialogueProvider,
  OpenAiImageProvider,
  OpenAiSttProvider,
  OpenAiTtsProvider,
} from "@/lib/providers/openai";
import type { ProviderRegistry } from "@/lib/providers/types";

let registry: ProviderRegistry | null = null;

export function getProviders(): ProviderRegistry {
  if (!registry) {
    registry = {
      stt: new OpenAiSttProvider(),
      tts: new OpenAiTtsProvider(),
      image: new OpenAiImageProvider(),
      dialogue: new OpenAiDialogueProvider(),
    };
  }

  return registry;
}
