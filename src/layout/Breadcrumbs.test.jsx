/* @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import Breadcrumbs from "./Breadcrumbs";

function renderAt(route) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Breadcrumbs />
    </MemoryRouter>
  );
}

afterEach(() => cleanup());

describe("Breadcrumbs", () => {
  it("links to an existing parent for nested reports", () => {
    renderAt("/reports/pro");
    expect(screen.getByRole("link", { name: "Laporan" })).toHaveAttribute("href", "/reports");
    expect(screen.getByText("Laporan Pro")).toHaveAttribute("aria-current", "page");
  });

  it("does not link to nonexistent intermediate salary simulation routes", () => {
    renderAt("/budgets/simulation/salary");
    expect(screen.getByRole("link", { name: "Anggaran" })).toHaveAttribute("href", "/budgets");
    expect(screen.queryByRole("link", { name: /simulation/i })).not.toBeInTheDocument();
  });

  it("does not show a breadcrumb on the dashboard", () => {
    renderAt("/");
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).not.toBeInTheDocument();
  });
});
