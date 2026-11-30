/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import BottomNav from "./BottomNav";

vi.mock("../hooks/useTransactionFormPrefetch", () => ({
  useTransactionFormPrefetch: () => ({ prefetchAddForm: vi.fn() }),
}));

afterEach(() => cleanup());

describe("BottomNav", () => {
  it("provides the five primary finance destinations on mobile", () => {
    render(
      <MemoryRouter initialEntries={["/transactions"]}>
        <BottomNav />
      </MemoryRouter>
    );
    expect(screen.getByRole("navigation", { name: "Navigasi utama seluler" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Beranda" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Transaksi" })).toHaveAttribute("href", "/transactions");
    expect(screen.getByRole("link", { name: "Tambah transaksi" })).toHaveAttribute("href", "/transaction/add");
    expect(screen.getByRole("link", { name: "Anggaran" })).toHaveAttribute("href", "/budgets");
    expect(screen.getByRole("link", { name: "Laporan" })).toHaveAttribute("href", "/reports");
  });
});
