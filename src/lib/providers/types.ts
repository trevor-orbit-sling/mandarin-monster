import type { ConversationFeedback } from "@/lib/types/domain";

export interface TTSResult {
  contentType: string;
  bytes: Uint8Array;
}

export interface ImageResult {
  contentType: string;
  bytes: Uint8Array;
}

export interface DialogueReply {
  replyTextZh: string;
  feedback: ConversationFeedback;
}

export interface STTProvider {
  transcribe(input: {
    audioBytes: Uint8Array;
    mimeType?: string;
  }): Promise<string>;
}

export interface TTSProvider {
  synthesize(input: {
    text: string;
    voiceStyle?: string;
    speed?: number;
  }): Promise<TTSResult>;
}

export interface ImageProvider {
  generate(input: {
    prompt: string;
    styleTags?: string[];
  }): Promise<ImageResult>;
}

export interface DialogueProvider {
  reply(input: {
    situation: string;
    customContext?: string;
    transcript: string;
    history: Array<{ speaker: "user" | "assistant"; text: string }>;
    targetWords?: string[];
  }): Promise<DialogueReply>;
}

export interface ProviderRegistry {
  stt: STTProvider;
  tts: TTSProvider;
  image: ImageProvider;
  dialogue: DialogueProvider;
}
