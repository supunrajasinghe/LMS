/**
 * CSV for Excel (plan 0001 D-33). Pure. Quotes every cell that needs it and
 * defuses spreadsheet formulas: a cell starting with = + - @ (or a tab/CR)
 * gets a leading apostrophe, so a student named "=HYPERLINK(...)" stays text.
 */
export type Cell = string | number | null | undefined;

export function csvCell(value: Cell): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Cell[][]): string {
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Byte-order mark: without it Excel reads UTF-8 as ANSI and Sinhala names break. */
export const CSV_BOM = "﻿";
