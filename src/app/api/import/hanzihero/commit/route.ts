import { NextRequest } from "next/server";
import { addDays } from "date-fns";
import { randomUUID } from "node:crypto";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api/http";
import {
  dueDaysFromMastery,
  normalizeImportedRows,
  parseFileRows,
  type ImportMapping,
} from "@/lib/import/hanzihero";
import { requireUser } from "@/lib/auth";
import { adminDb } from "@/lib/db";
import { logAppEvent } from "@/lib/api/events";

function parseMapping(value: FormDataEntryValue | null): ImportMapping {
  if (!value || typeof value !== "string") {
    throw new Error("mapping is required as JSON string");
  }

  const parsed = JSON.parse(value) as ImportMapping;

  if (!parsed.meaningField) {
    throw new Error("mapping.meaningField is required");
  }

  if (!parsed.tradField && !parsed.simpField) {
    throw new Error("mapping.tradField or mapping.simpField is required");
  }

  return parsed;
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return badRequest("file is required");
    }

    let mapping: ImportMapping;
    try {
      mapping = parseMapping(formData.get("mapping"));
    } catch (error) {
      return badRequest("Invalid mapping", {
        message: error instanceof Error ? error.message : "Invalid mapping",
      });
    }

    const formatEntry = formData.get("format");
    const format =
      typeof formatEntry === "string" && (formatEntry === "csv" || formatEntry === "json")
        ? formatEntry
        : undefined;

    const { rows } = await parseFileRows(file, format);
    const normalized = normalizeImportedRows(rows, mapping);

    const db = adminDb();
    let importedCount = 0;
    let skippedCount = 0;
    const warnings: string[] = [];

    for (const row of normalized) {
      const trad = row.trad || row.simp;
      const simp = row.simp || row.trad || null;

      if (!trad || !row.meaning) {
        skippedCount += 1;
        continue;
      }

      const termLookup = await db
        .from("hsk_terms")
        .select("id")
        .or(`trad.eq.${trad},simp.eq.${simp}`)
        .limit(1)
        .maybeSingle();

      const { data: card, error: cardError } = await db
        .from("cards")
        .upsert(
          {
            user_id: user.id,
            hsk_term_id: termLookup.data?.id ?? null,
            front_trad: trad,
            front_simp: simp,
            pinyin: row.pinyin,
            meaning_en: row.meaning,
            status: "new",
          },
          {
            onConflict: "user_id,front_trad,meaning_en",
          },
        )
        .select("id")
        .single();

      if (cardError || !card) {
        skippedCount += 1;
        warnings.push(`Failed to import ${trad}: ${cardError?.message ?? "unknown error"}`);
        continue;
      }

      await db.from("card_mnemonics").upsert(
        {
          card_id: card.id,
          keyword: trad,
        },
        { onConflict: "card_id" },
      );

      const dueDays = dueDaysFromMastery(row.mastery);
      const dueAt = addDays(new Date(), dueDays);
      const isReview = dueDays > 0;

      const { error: fsrsError } = await db.from("fsrs_states").upsert(
        {
          card_id: card.id,
          stability: isReview ? 1.2 : 0,
          difficulty: isReview ? 5 : 0,
          elapsed_days: 0,
          scheduled_days: dueDays,
          learning_steps: 0,
          reps: 0,
          lapses: 0,
          state: isReview ? 2 : 0,
          due_at: dueAt.toISOString(),
          last_review: null,
        },
        { onConflict: "card_id" },
      );

      if (fsrsError) {
        warnings.push(`FSRS init failed for ${trad}: ${fsrsError.message}`);
      }

      await db
        .from("cards")
        .update({ status: isReview ? "review" : "new" })
        .eq("id", card.id)
        .eq("user_id", user.id);

      importedCount += 1;
    }

    await logAppEvent({
      userId: user.id,
      eventName: "import_completed",
      payload: {
        importedCount,
        skippedCount,
        source: "hanzihero",
        importId: randomUUID(),
      },
    });

    return ok({ importedCount, skippedCount, warnings });
  } catch (error) {
    return serverError("Failed to commit import", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
