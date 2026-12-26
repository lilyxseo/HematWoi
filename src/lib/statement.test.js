import { describe, expect, it } from "vitest";
import { normalizeRows, parseImportDate } from "./statement";

describe("parseImportDate", () => {
  it("menerima ISO dan format Indonesia DD/MM/YYYY tanpa tertukar bulan", () => {
    expect(parseImportDate("2026-12-26")).toBe("2026-12-26");
    expect(parseImportDate("26/12/2026")).toBe("2026-12-26");
    // Bukan 2026-05-12 (MM/DD ala AS): transaksi tidak boleh pindah bulan.
    expect(parseImportDate("05/12/2026")).toBe("2026-12-05");
    expect(parseImportDate("5-12-2026")).toBe("2026-12-05");
    expect(parseImportDate("20261226")).toBe("2026-12-26");
  });

  it("mengembalikan null untuk tanggal tidak valid, bukan melempar error", () => {
    expect(parseImportDate("bukan-tanggal")).toBeNull();
    expect(parseImportDate("2026-13-01")).toBeNull();
    expect(parseImportDate("31/02/2026")).toBeNull();
    expect(parseImportDate("")).toBeNull();
    expect(parseImportDate(null)).toBeNull();
  });

  it("normalizeRows menandai baris tanggal rusak tanpa menggagalkan baris lain", () => {
    const rows = [
      { date: "26/12/2026", amount: "-50000", note: "Bensin" },
      { date: "rusak", amount: "-1000", note: "X" },
    ];
    const normalized = normalizeRows(rows, { date: "date", amount: "amount", note: "note" });
    expect(normalized[0]).toEqual({ date: "2026-12-26", amount: -50000, note: "Bensin" });
    expect(normalized[1].date).toBe("");
  });
});
