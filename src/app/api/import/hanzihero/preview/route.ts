import { NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, ok, serverError } from "@/lib/api/http";
import { buildImportPreview } from "@/lib/import/hanzihero";

const formatSchema = z.enum(["csv", "json"]);

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const formatValue = formData.get("format");

    if (!(file instanceof File)) {
      return badRequest("file is required");
    }

    const format =
      typeof formatValue === "string" && formatSchema.safeParse(formatValue).success
        ? (formatValue as "csv" | "json")
        : undefined;

    const preview = await buildImportPreview(file, format);

    return ok(preview);
  } catch (error) {
    return serverError("Failed to preview import file", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
