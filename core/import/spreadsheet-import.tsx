"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { Button } from "@/core/ui/button";
import { Label } from "@/core/ui/label";
import { FormMessage } from "@/core/components/form-message";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/core/ui/table";
import { cn } from "@/core/lib/utils";
import type { FormState } from "@/core/auth/actions";
import {
  autoMap,
  convertRows,
  findHeaderRow,
  readFile,
  type ImportField,
  type ImportRow,
  type Sheet,
} from "@/core/import/parse";

const SELECT =
  "h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * Upload a CSV or Excel file, match its columns to `fields`, preview, then send the valid rows
 * to `onImport` (a server action). Rows with problems are listed and left out.
 */
export function SpreadsheetImport({
  fields,
  onImport,
  maxRows = 5000,
  importLabel = "Import",
}: {
  fields: ImportField[];
  onImport: (rows: ImportRow[]) => Promise<FormState>;
  maxRows?: number;
  importLabel?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [headerRow, setHeaderRow] = useState(0);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [state, setState] = useState<FormState>(undefined);
  const [reading, setReading] = useState(false);
  const [pending, startTransition] = useTransition();

  const headers = useMemo(() => (sheet ? (sheet[headerRow] ?? []).map((h, i) => (h === null || String(h).trim() === "" ? `Column ${i + 1}` : String(h))) : []), [sheet, headerRow]);
  const rows = useMemo(() => (sheet ? convertRows(sheet, headerRow, mapping, fields) : []), [sheet, headerRow, mapping, fields]);
  const valid = rows.filter((r) => r.errors.length === 0);
  const problems = rows.filter((r) => r.errors.length > 0);
  const missingRequired = fields.filter((f) => f.required && (mapping[f.key] ?? -1) < 0);
  const tooMany = valid.length > maxRows;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setState(undefined);
    setReading(true);
    try {
      const data = await readFile(file);
      const h = findHeaderRow(data);
      setSheet(data);
      setHeaderRow(h);
      setMapping(autoMap((data[h] ?? []).map((c) => String(c ?? "")), fields));
      setFileName(file.name);
    } catch (e) {
      setSheet(null);
      setFileName(null);
      setState({ error: e instanceof Error ? e.message : "Couldn't read that file." });
    } finally {
      setReading(false);
    }
  }

  function reset() {
    setSheet(null);
    setFileName(null);
    setState(undefined);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="grid gap-5">
      {!sheet ? (
        <label
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/40 px-6 py-8 text-center transition-colors hover:bg-muted"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void onFile(e.dataTransfer.files[0]);
          }}
        >
          {reading ? <Loader2 className="size-5 animate-spin text-muted-foreground" /> : <Upload className="size-5 text-muted-foreground" />}
          <span className="text-sm font-medium">{reading ? "Reading file…" : "Choose a CSV or Excel file, or drop it here"}</span>
          <span className="text-xs text-muted-foreground">.csv or .xlsx, up to 15 MB. The file is read in your browser.</span>
          <input ref={inputRef} type="file" accept=".csv,.tsv,.txt,.xlsx" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
        </label>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <FileSpreadsheet className="size-4 text-primary" />
            <span className="font-medium">{fileName}</span>
            <span className="text-muted-foreground tabular">{rows.length.toLocaleString("en-US")} rows</span>
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={reset}>
              Choose another file
            </Button>
          </div>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-medium">Match columns</legend>
            {fields.map((f) => (
              <div key={f.key} className="grid gap-1.5">
                <Label htmlFor={`map-${f.key}`}>
                  {f.label}
                  {f.required && <span className="text-muted-foreground"> (required)</span>}
                </Label>
                <select
                  id={`map-${f.key}`}
                  className={SELECT}
                  value={mapping[f.key] ?? -1}
                  onChange={(e) => setMapping((m) => ({ ...m, [f.key]: Number(e.target.value) }))}
                >
                  <option value={-1}>Not in this file</option>
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
                {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
              </div>
            ))}
          </fieldset>

          <div className="grid gap-2">
            <p className="text-sm">
              <span className="font-medium tabular">{valid.length.toLocaleString("en-US")}</span> rows ready
              {problems.length > 0 && (
                <>
                  , <span className="font-medium text-down tabular">{problems.length.toLocaleString("en-US")}</span> with problems will be skipped
                </>
              )}
              .
            </p>
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-14 pl-3">Row</TableHead>
                    {fields.map((f) => (
                      <TableHead key={f.key}>{f.label}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...problems.slice(0, 5), ...valid.slice(0, 8 - Math.min(5, problems.length))].map((r) => (
                    <TableRow key={r.line} className={cn(r.errors.length > 0 && "bg-down/5")}>
                      <TableCell className="pl-3 text-muted-foreground">{r.line}</TableCell>
                      {fields.map((f) => (
                        <TableCell key={f.key} className="max-w-56 truncate">
                          {r.values[f.key] === null ? <span className="text-muted-foreground">—</span> : f.type === "date" ? String(r.values[f.key]).slice(0, 10) : String(r.values[f.key])}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {problems.length > 0 && (
              <ul className="grid gap-0.5 text-xs text-down">
                {problems.slice(0, 5).map((r) => (
                  <li key={r.line}>
                    Row {r.line}: {r.errors.join("; ")}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {missingRequired.length > 0 && (
            <FormMessage state={{ error: `Match a column for ${missingRequired.map((f) => f.label).join(" and ")}.` }} />
          )}
          {tooMany && <FormMessage state={{ error: `Up to ${maxRows.toLocaleString("en-US")} rows per import. Split the file and import it in parts.` }} />}
          <FormMessage state={state} />

          <Button
            type="button"
            className="justify-self-start"
            disabled={pending || valid.length === 0 || missingRequired.length > 0 || tooMany}
            onClick={() =>
              startTransition(async () => {
                const result = await onImport(valid.map((r) => r.values));
                setState(result);
              })
            }
          >
            {pending && <Loader2 className="animate-spin" />}
            {importLabel} {valid.length.toLocaleString("en-US")} rows
          </Button>
        </>
      )}
      {!sheet && <FormMessage state={state} />}
    </div>
  );
}
