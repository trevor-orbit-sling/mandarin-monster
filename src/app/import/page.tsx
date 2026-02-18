"use client";

import { FormEvent, useMemo, useState } from "react";

type Preview = {
  columns: string[];
  sampleRows: Record<string, unknown>[];
  suggestedMapping: Record<string, string | null>;
  requiredFieldsStatus: {
    script: boolean;
    meaning: boolean;
  };
  totalRows: number;
};

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const canCommit = useMemo(
    () => Boolean(file && mapping.meaningField && (mapping.tradField || mapping.simpField)),
    [file, mapping],
  );

  async function previewImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;

    setLoading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.set("file", file);

      const response = await fetch("/api/import/hanzihero/preview", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Preview failed");
      }

      setPreview(data as Preview);
      setMapping((data as Preview).suggestedMapping ?? {});
      setResult(`Preview loaded for ${(data as Preview).totalRows} rows.`);
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  async function commitImport() {
    if (!file) return;
    setLoading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("mapping", JSON.stringify(mapping));

      const response = await fetch("/api/import/hanzihero/commit", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Import commit failed");
      }

      setResult(`Imported ${data.importedCount}, skipped ${data.skippedCount}.`);
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mm-grid cols-2">
      <section className="mm-card">
        <h2>HanziHero Import</h2>
        <form className="mm-form" onSubmit={previewImport}>
          <label>
            CSV or JSON file
            <input
              type="file"
              accept=".csv,.json"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <button className="mm-button" type="submit" disabled={!file || loading}>
            {loading ? "Processing..." : "Preview Import"}
          </button>
        </form>

        {preview ? (
          <>
            <div className="mm-divider" />
            <h3>Column Mapping</h3>
            {[
              ["tradField", "Traditional field"],
              ["simpField", "Simplified field"],
              ["meaningField", "Meaning field"],
              ["pinyinField", "Pinyin field"],
              ["masteryField", "Mastery field"],
            ].map(([key, label]) => (
              <label key={key} style={{ display: "block", marginBottom: "0.5rem" }}>
                {label}
                <select
                  value={mapping[key] ?? ""}
                  onChange={(e) =>
                    setMapping((current) => ({
                      ...current,
                      [key]: e.target.value || null,
                    }))
                  }
                >
                  <option value="">-- not mapped --</option>
                  {preview.columns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </label>
            ))}

            <button
              className="mm-button secondary"
              type="button"
              disabled={!canCommit || loading}
              onClick={commitImport}
            >
              Commit Import
            </button>
          </>
        ) : null}

        {result ? <p className="mm-muted">{result}</p> : null}
      </section>

      <section className="mm-card">
        <h3>Sample Rows</h3>
        {preview?.sampleRows?.length ? (
          <pre style={{ whiteSpace: "pre-wrap", fontSize: "0.8rem" }}>
            {JSON.stringify(preview.sampleRows, null, 2)}
          </pre>
        ) : (
          <p className="mm-muted">No preview yet.</p>
        )}
      </section>
    </div>
  );
}
