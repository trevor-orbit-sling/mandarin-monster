import Papa from "papaparse";

export interface ImportPreview {
  fileType: "csv" | "json";
  columns: string[];
  sampleRows: Record<string, unknown>[];
  suggestedMapping: Record<string, string | null>;
  requiredFieldsStatus: {
    script: boolean;
    meaning: boolean;
  };
  totalRows: number;
}

export interface ImportMapping {
  tradField?: string;
  simpField?: string;
  meaningField: string;
  pinyinField?: string;
  masteryField?: string;
}

const SYNONYMS: Record<string, string[]> = {
  tradField: ["trad", "traditional", "traditional_character", "character_trad"],
  simpField: ["simp", "simplified", "character", "hanzi"],
  meaningField: ["meaning", "definition", "english", "translation"],
  pinyinField: ["pinyin", "pronunciation"],
  masteryField: ["mastery", "score", "progress", "known"],
};

function normalizeKey(key: string) {
  return key.trim().toLowerCase().replace(/\s+/g, "_");
}

function suggest(columns: string[]): Record<string, string | null> {
  const normalized = new Map(columns.map((c) => [normalizeKey(c), c]));
  const result: Record<string, string | null> = {
    tradField: null,
    simpField: null,
    meaningField: null,
    pinyinField: null,
    masteryField: null,
  };

  Object.entries(SYNONYMS).forEach(([target, aliases]) => {
    for (const alias of aliases) {
      const hit = normalized.get(alias);
      if (hit) {
        result[target] = hit;
        break;
      }
    }
  });

  return result;
}

function parseCsv(content: string): Record<string, unknown>[] {
  const result = Papa.parse<Record<string, unknown>>(content, {
    header: true,
    skipEmptyLines: true,
  });

  if (result.errors.length > 0) {
    throw new Error(result.errors[0]?.message ?? "Failed to parse CSV file");
  }

  return result.data;
}

function parseJson(content: string): Record<string, unknown>[] {
  const parsed = JSON.parse(content);

  if (Array.isArray(parsed)) {
    return parsed as Record<string, unknown>[];
  }

  if (parsed && typeof parsed === "object" && Array.isArray(parsed.items)) {
    return parsed.items as Record<string, unknown>[];
  }

  throw new Error("JSON import must be an array of objects or { items: [] }");
}

export async function buildImportPreview(
  file: File,
  formatHint?: "csv" | "json",
): Promise<ImportPreview> {
  const { fileType, rows } = await parseFileRows(file, formatHint);
  const columns = rows.length > 0 ? Object.keys(rows[0] ?? {}) : [];
  const suggested = suggest(columns);

  return {
    fileType,
    columns,
    sampleRows: rows.slice(0, 5),
    suggestedMapping: suggested,
    requiredFieldsStatus: {
      script: Boolean(suggested.tradField || suggested.simpField),
      meaning: Boolean(suggested.meaningField),
    },
    totalRows: rows.length,
  };
}

export async function parseFileRows(
  file: File,
  formatHint?: "csv" | "json",
): Promise<{
  fileType: "csv" | "json";
  rows: Record<string, unknown>[];
}> {
  const content = await file.text();
  const extension = file.name.split(".").pop()?.toLowerCase();
  const fileType: "csv" | "json" =
    formatHint ?? (extension === "json" ? "json" : "csv");

  const rows = fileType === "json" ? parseJson(content) : parseCsv(content);

  return { fileType, rows };
}

export function normalizeImportedRows(
  rows: Record<string, unknown>[],
  mapping: ImportMapping,
) {
  return rows
    .map((row) => {
      const trad = mapping.tradField ? String(row[mapping.tradField] ?? "").trim() : "";
      const simp = mapping.simpField ? String(row[mapping.simpField] ?? "").trim() : "";
      const meaning = String(row[mapping.meaningField] ?? "").trim();
      const pinyin = mapping.pinyinField
        ? String(row[mapping.pinyinField] ?? "").trim()
        : "";
      const masteryRaw = mapping.masteryField
        ? String(row[mapping.masteryField] ?? "").trim()
        : "";
      const mastery = masteryRaw === "" ? null : Number(masteryRaw);

      return {
        trad,
        simp,
        meaning,
        pinyin: pinyin || null,
        mastery: Number.isFinite(mastery ?? NaN) ? mastery : null,
      };
    })
    .filter((row) => (row.trad || row.simp) && row.meaning);
}

export function dueDaysFromMastery(mastery: number | null): number {
  if (mastery === null) {
    return 0;
  }
  if (mastery >= 90) {
    return 30;
  }
  if (mastery >= 70) {
    return 14;
  }
  if (mastery >= 40) {
    return 3;
  }
  return 0;
}
