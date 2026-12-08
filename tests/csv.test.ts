import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";

describe("CSV export (D-33)", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell('Perera, "Kamala"')).toBe('"Perera, ""Kamala"""');
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
    expect(csvCell(2500)).toBe("2500");
    expect(csvCell(null)).toBe("");
  });

  it("defuses spreadsheet formulas in text cells", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+94771234567")).toBe("'+94771234567");
    expect(csvCell("@sum")).toBe("'@sum");
    expect(csvCell(-5)).toBe("-5"); // numbers stay numbers
  });

  it("keeps Sinhala text and ends rows with CRLF", () => {
    expect(toCsv([["නම", "කමලා"]])).toBe("නම,කමලා\r\n");
  });
});
