/**
 * Spreadsheet parsing and value conversion, shared by every import screen.
 * Runs in the browser: files never leave the user's computer until rows are submitted.
 */
export type Cell = string | number | boolean | Date | null;
export type Sheet = Cell[][];

export type ImportFieldType = "text" | "number" | "date";
export type ImportField = {
  key: string;
  label: string;
  type: ImportFieldType;
  required?: boolean;
  /** Other column names that should map to this field automatically (case and spacing ignored). */
  aliases?: string[];
  hint?: string;
};

export type ImportRow = Record<string, string | number | null>;

export const MAX_FILE_MB = 15;

export async function readFile(file: File): Promise<Sheet> {
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`Files up to ${MAX_FILE_MB} MB are supported.`);
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    return (await readSheet(file)) as Sheet;
  }
  if (name.endsWith(".xls")) throw new Error("Old .xls files aren't supported. Save the file as .xlsx or .csv and try again.");
  const Papa = (await import("papaparse")).default;
  const text = await file.text();
  const parsed = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
  if (parsed.errors.length && !parsed.data.length) throw new Error(parsed.errors[0].message);
  return parsed.data;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** First row with at least two filled cells, within the first 20 rows. */
export function findHeaderRow(sheet: Sheet) {
  const idx = sheet.slice(0, 20).findIndex((r) => r.filter((c) => c !== null && String(c).trim() !== "").length >= 2);
  return Math.max(0, idx);
}

/** Field key -> column index (or -1), matched by label, key and aliases. */
export function autoMap(headers: string[], fields: ImportField[]) {
  const map: Record<string, number> = {};
  const used = new Set<number>();
  for (const f of fields) {
    const names = [f.key, f.label, ...(f.aliases ?? [])].map(norm);
    const exact = headers.findIndex((h, i) => !used.has(i) && names.includes(norm(h)));
    const partial = exact >= 0 ? exact : headers.findIndex((h, i) => !used.has(i) && names.some((n) => n && norm(h).includes(n)));
    map[f.key] = partial;
    if (partial >= 0) used.add(partial);
  }
  return map;
}

function toNumber(c: Cell): number | null {
  if (typeof c === "number") return Number.isFinite(c) ? c : null;
  if (c === null || c === undefined || typeof c === "boolean" || c instanceof Date) return null;
  let s = String(c).trim();
  if (!s) return null;
  const negative = /^\(.*\)$/.test(s);
  s = s.replace(/[()$€£¥\s]/g, "").replace(/,(?=\d{3}(\D|$))/g, "");
  if (/^-?\d+,\d+$/.test(s)) s = s.replace(",", ".");
  const n = Number(s.replace(/%$/, ""));
  return Number.isFinite(n) ? (negative ? -n : n) : null;
}

const plausible = (d: Date) => !Number.isNaN(d.getTime()) && d.getUTCFullYear() >= 1900 && d.getUTCFullYear() <= 2200;

function fromExcelSerial(n: number) {
  // Excel serial date: days since 1899-12-30.
  return n > 20000 && n < 80000 ? new Date(Math.round((n - 25569) * 86_400_000)) : null;
}

function toDate(c: Cell): string | null {
  if (c instanceof Date) return plausible(c) ? c.toISOString() : null;
  if (typeof c === "number") {
    const d = fromExcelSerial(c);
    return d && plausible(d) ? d.toISOString() : null;
  }
  if (c === null || typeof c === "boolean") return null;
  const s = String(c).trim();
  if (!s) return null;
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = fromExcelSerial(Number(s));
    return d && plausible(d) ? d.toISOString() : null;
  }
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(.*)$/);
  const d = us ? new Date(`${us[3].length === 2 ? "20" + us[3] : us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}${us[4] || "T12:00:00"}`) : new Date(s);
  return plausible(d) ? d.toISOString() : null;
}

export type ConvertedRow = { line: number; values: ImportRow; errors: string[] };

/** Convert sheet rows into typed values using the column mapping. Line numbers match the spreadsheet. */
export function convertRows(sheet: Sheet, headerRow: number, mapping: Record<string, number>, fields: ImportField[]): ConvertedRow[] {
  const out: ConvertedRow[] = [];
  sheet.slice(headerRow + 1).forEach((row, i) => {
    if (row.every((c) => c === null || String(c).trim() === "")) return;
    const values: ImportRow = {};
    const errors: string[] = [];
    for (const f of fields) {
      const col = mapping[f.key];
      const raw = col >= 0 ? row[col] ?? null : null;
      const empty = raw === null || String(raw).trim() === "";
      let v: string | number | null = null;
      if (!empty) {
        if (f.type === "number") v = toNumber(raw);
        else if (f.type === "date") v = toDate(raw);
        else v = raw instanceof Date ? raw.toISOString() : String(raw).trim();
        if (v === null) errors.push(`${f.label}: “${String(raw)}” isn't a valid ${f.type}`);
      } else if (f.required) {
        errors.push(`${f.label} is empty`);
      }
      values[f.key] = v;
    }
    out.push({ line: headerRow + i + 2, values, errors });
  });
  return out;
}
