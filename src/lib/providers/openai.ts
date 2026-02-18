import OpenAI from "openai";
import { z } from "zod";
import { env, hasOpenAiConfig } from "@/lib/env";
import { buildDialogueSystemPrompt } from "@/lib/conversation/prompts";
import type {
  DialogueProvider,
  DialogueReply,
  ImageProvider,
  ImageResult,
  STTProvider,
  TTSProvider,
  TTSResult,
} from "@/lib/providers/types";

const dialogueSchema = z.object({
  replyTextZh: z.string().min(1),
  intentMatch: z.boolean(),
  correctedPhrase: z.string().min(1),
  explanationEn: z.string().min(1),
});

function getClient(): OpenAI | null {
  if (!hasOpenAiConfig) {
    return null;
  }
  return new OpenAI({ apiKey: env.openAiApiKey() });
}

export class OpenAiSttProvider implements STTProvider {
  async transcribe(input: { audioBytes: Uint8Array; mimeType?: string }): Promise<string> {
    const client = getClient();
    if (!client) {
      return "";
    }

    const file = new File([Buffer.from(input.audioBytes)], "speech.webm", {
      type: input.mimeType || "audio/webm",
    });

    const result = await client.audio.transcriptions.create({
      model: env.openAiSttModel,
      file,
    });

    return result.text?.trim() ?? "";
  }
}

export class OpenAiTtsProvider implements TTSProvider {
  async synthesize(input: {
    text: string;
    voiceStyle?: string;
    speed?: number;
  }): Promise<TTSResult> {
    const client = getClient();
    if (!client) {
      return {
        contentType: "audio/mpeg",
        bytes: new Uint8Array(),
      };
    }

    const response = await client.audio.speech.create({
      model: env.openAiTtsModel,
      voice: input.voiceStyle || "alloy",
      input: input.text,
      speed: input.speed,
      format: "mp3",
    } as never);

    const buffer = Buffer.from(await response.arrayBuffer());

    return {
      contentType: "audio/mpeg",
      bytes: new Uint8Array(buffer),
    };
  }
}

export class OpenAiImageProvider implements ImageProvider {
  async generate(input: {
    prompt: string;
    styleTags?: string[];
  }): Promise<ImageResult> {
    const client = getClient();
    if (!client) {
      return {
        contentType: "image/png",
        bytes: new Uint8Array(),
      };
    }

    const styleSuffix =
      input.styleTags && input.styleTags.length > 0
        ? ` Style tags: ${input.styleTags.join(", ")}.`
        : "";

    const response = await client.images.generate({
      model: env.openAiImageModel,
      prompt: `${input.prompt}${styleSuffix}`,
      size: "1024x1024",
    } as never);

    const b64 = response.data?.[0]?.b64_json;
    if (!b64) {
      throw new Error("Image generation returned no payload");
    }

    return {
      contentType: "image/png",
      bytes: Uint8Array.from(Buffer.from(b64, "base64")),
    };
  }
}

export class OpenAiDialogueProvider implements DialogueProvider {
  async reply(input: {
    situation: string;
    customContext?: string;
    transcript: string;
    history: Array<{ speaker: "user" | "assistant"; text: string }>;
    targetWords?: string[];
  }): Promise<DialogueReply> {
    const client = getClient();

    if (!client) {
      return {
        replyTextZh: "好的，我们继续练习。",
        feedback: {
          intentMatch: true,
          correctedPhrase: input.transcript || "请再说一次。",
          explanationEn: "OpenAI key not configured; returning fallback feedback.",
        },
      };
    }

    const historyText = input.history
      .map((turn) => `${turn.speaker === "user" ? "User" : "Tutor"}: ${turn.text}`)
      .join("\n");

    const system = buildDialogueSystemPrompt({
      situation: input.situation,
      customContext: input.customContext,
      targetWords: input.targetWords,
    });

    const completion = await client.responses.create({
      model: env.openAiDialogueModel,
      input: [
        {
          role: "system",
          content: system,
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Conversation history:\n${historyText || "(none)"}\n\nLatest user message: ${
                input.transcript
              }`,
            },
          ],
        },
      ],
      text: {
        format: {
          type: "json_object",
        },
      },
    } as never);

    const text = completion.output_text || "";
    const parsed = dialogueSchema.safeParse(JSON.parse(text || "{}"));

    if (!parsed.success) {
      return {
        replyTextZh: "我明白了。你可以再说得更具体一点吗？",
        feedback: {
          intentMatch: false,
          correctedPhrase: input.transcript,
          explanationEn: "Response parse failed; fallback feedback provided.",
        },
      };
    }

    return {
      replyTextZh: parsed.data.replyTextZh,
      feedback: {
        intentMatch: parsed.data.intentMatch,
        correctedPhrase: parsed.data.correctedPhrase,
        explanationEn: parsed.data.explanationEn,
      },
    };
  }
}
