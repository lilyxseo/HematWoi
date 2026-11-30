/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import ChallengeCreatorModal from "../components/ChallengeCreatorModal";
import { parseCSV, normalizeRows } from "../lib/statement";
import { evaluateChallenge } from "../lib/challenges";

afterEach(cleanup);

describe("UI functional audit regressions", () => {
  it("edits existing challenge without creating a new identifier", async () => {
    const onSave = vi.fn();
    const initial = { id: "existing", title: "Before", type: "avoid", durationDays: 7, startDate: "2026-11-01T00:00:00Z", endDate: "2026-11-08T00:00:00Z", rules: {category: "Makan"}, status: "active", progress: 0 };
    render(<ChallengeCreatorModal open initial={initial} onSave={onSave} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "After" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan Tantangan" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: "existing", title: "After", startDate: new Date(initial.startDate).toISOString() }));
  });
  it("preserves quoted CSV cells and rejects invalid amounts", () => {
    const { rows } = parseCSV('date,amount,note\n2026-11-01,-1234,"Makan, minum"\n2026-11-02,100xyz,invalid');
    expect(rows[0].note).toBe("Makan, minum");
    const normalized = normalizeRows(rows, { date: "date", amount: "amount", note: "note" });
    expect(normalized[0].amount).toBe(-1234);
    expect(Number.isNaN(normalized[1].amount)).toBe(true);
  });
  it("ignores deleted and future transactions in challenge progress", () => {
    const start = "2026-11-01T00:00:00Z", end = "2026-11-10T00:00:00Z";
    const challenge = { type: "avoid", rules: { category: "Makan" }, startDate: start, endDate: end, durationDays: 10 };
    const transactions = [
      { date: "2026-11-02", type: "expense", category: "Makan", amount: 1000, deleted_at: "2026-11-03" },
      { date: "2026-11-09", type: "expense", category: "Makan", amount: 1000 },
      { date: "2026-11-02", type: "income", category: "Makan", amount: 1000 },
    ];
    expect(evaluateChallenge(challenge, transactions, new Date("2026-11-04T00:00:00Z")).status).toBe("active");
  });
});
