/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import Modal from "./Modal";

afterEach(() => cleanup());

describe("Modal", () => {
  it("provides a labelled dialog and supports Escape", () => {
    const onClose = vi.fn();
    render(
      <Modal open title="Konfirmasi" onClose={onClose}>
        <button type="button">Lanjutkan</button>
      </Modal>
    );
    expect(screen.getByRole("dialog", { name: "Konfirmasi" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tutup dialog" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("submits from a fixed footer outside the scrollable form", () => {
    const submit = vi.fn(event => event.preventDefault());
    render(<Modal open title="Edit" onClose={() => {}} footer={<button type="submit" form="test-form">Simpan</button>}>
      <form id="test-form" onSubmit={submit}><input aria-label="Nama" /></form>
    </Modal>);
    fireEvent.click(screen.getByRole("button", {name:"Simpan"}));
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("is absent when closed", () => {
    render(<Modal open={false} title="Tertutup" onClose={() => {}}>Isi</Modal>);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
