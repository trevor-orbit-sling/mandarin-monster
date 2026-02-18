import { NextRequest } from "next/server";
import { z } from "zod";
import { addDays } from "date-fns";
import { PRIORITY_BOOST_DAYS } from "@/lib/constants";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { adminDb } from "@/lib/db";
import { logAppEvent } from "@/lib/api/events";

const intakeSchema = z.object({
  words: z.array(z.string().min(1)).min(1).max(100),
  context: z.string().max(500).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const parsed = intakeSchema.safeParse(await request.json());
    if (!parsed.success) {
      return badRequest("Invalid intake payload", parsed.error.flatten());
    }

    const db = adminDb();
    const now = new Date();
    const boostUntil = addDays(now, PRIORITY_BOOST_DAYS).toISOString();

    const rawWords = parsed.data.words.map((w) => w.trim()).filter(Boolean);
    const words = Array.from(new Set(rawWords));

    const [termsTradRes, termsSimpRes, existingTradRes, existingSimpRes] =
      await Promise.all([
        db.from("hsk_terms").select("id,trad,simp,meaning_en,pinyin").in("trad", words),
        db.from("hsk_terms").select("id,trad,simp,meaning_en,pinyin").in("simp", words),
        db.from("cards").select("id,front_trad,front_simp").eq("user_id", user.id).in("front_trad", words),
        db.from("cards").select("id,front_trad,front_simp").eq("user_id", user.id).in("front_simp", words),
      ]);

    const termMap = new Map<string, { id: string; trad: string; simp: string; meaning_en: string; pinyin: string | null }>();
    [...(termsTradRes.data ?? []), ...(termsSimpRes.data ?? [])].forEach((term) => {
      termMap.set(term.trad, term);
      termMap.set(term.simp, term);
    });

    const existingCardMap = new Map<string, string>();
    [...(existingTradRes.data ?? []), ...(existingSimpRes.data ?? [])].forEach((card) => {
      if (card.front_trad) {
        existingCardMap.set(card.front_trad, card.id);
      }
      if (card.front_simp) {
        existingCardMap.set(card.front_simp, card.id);
      }
    });

    const results: Array<{
      word: string;
      cardId: string;
      action: "created" | "updated";
      boostUntil: string;
    }> = [];

    for (const word of words) {
      const existingCardId = existingCardMap.get(word);
      let cardId = existingCardId ?? "";
      const action: "created" | "updated" = existingCardId ? "updated" : "created";

      if (!existingCardId) {
        const term = termMap.get(word);
        const trad = term?.trad || word;
        const simp = term?.simp || word;
        const meaning = term?.meaning_en || parsed.data.context || "Added from priority intake";

        const { data: inserted, error: insertError } = await db
          .from("cards")
          .insert({
            user_id: user.id,
            hsk_term_id: term?.id ?? null,
            front_trad: trad,
            front_simp: simp,
            pinyin: term?.pinyin ?? null,
            meaning_en: meaning,
            status: "new",
          })
          .select("id")
          .single();

        if (insertError || !inserted) {
          continue;
        }

        cardId = inserted.id;

        await db.from("card_mnemonics").upsert(
          {
            card_id: cardId,
            keyword: trad,
          },
          { onConflict: "card_id" },
        );
      }

      await db.from("priority_intake").upsert(
        {
          card_id: cardId,
          boost_until: boostUntil,
          boost_reason: parsed.data.context ?? "Quick intake",
          boost_active: true,
          non_again_streak: 0,
          last_reviewed_on: null,
        },
        {
          onConflict: "card_id",
        },
      );

      results.push({
        word,
        cardId,
        action,
        boostUntil,
      });
    }

    await logAppEvent({
      userId: user.id,
      eventName: "intake_added",
      payload: {
        count: results.length,
        words,
      },
    });

    return ok({
      items: results,
      boostDays: PRIORITY_BOOST_DAYS,
      boostUntil,
    });
  } catch (error) {
    return serverError("Failed to add intake words", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
