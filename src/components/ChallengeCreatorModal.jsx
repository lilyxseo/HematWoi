import { useEffect, useState } from "react";
import Modal from "./Modal.jsx";
import { CHALLENGE_TEMPLATES } from "../lib/challenges.js";

const uid = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const emptyForm = { title: "", type: "avoid", category: "", amount: "", durationDays: 7, reminder: false };

export default function ChallengeCreatorModal({ open, initial = null, onClose, onSave }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(initial ? {
      title: initial.title || "",
      type: initial.type || "avoid",
      category: initial.rules?.category || "",
      amount: initial.rules?.limit ?? initial.rules?.target ?? "",
      durationDays: initial.durationDays || 7,
      reminder: Boolean(initial.reminder),
    } : { ...emptyForm });
  }, [open, initial]);

  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    const title = form.title.trim();
    const category = form.category.trim();
    const days = Number(form.durationDays);
    const amount = Number(form.amount);
    if (!title || !category || !Number.isInteger(days) || days < 1 || days > 365 ||
      (form.type !== "avoid" && (!Number.isFinite(amount) || amount <= 0))) {
      setError("Isi judul, kategori, durasi 1–365 hari, dan nominal yang valid.");
      return;
    }
    setSaving(true);
    setError("");
    const start = initial?.startDate ? new Date(initial.startDate) : new Date();
    const end = new Date(start);
    end.setDate(end.getDate() + days);
    const rules = form.type === "avoid" ? { category } : form.type === "limit"
      ? { category, limit: amount, period: initial?.rules?.period || "day" }
      : { category, target: amount };
    try {
      await onSave({
        ...(initial || {}), id: initial?.id || uid(), title, type: form.type,
        durationDays: days, startDate: start.toISOString(), endDate: end.toISOString(),
        rules, rewardXP: initial?.rewardXP ?? 50,
        status: initial?.status || "active", progress: initial?.progress ?? 0,
        reminder: form.reminder,
      });
      onClose();
    } catch (err) {
      setError(err?.message || "Gagal menyimpan tantangan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} busy={saving} title={initial ? "Edit Tantangan" : "Buat Tantangan"}>
      <div className="space-y-4">
        {!initial && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Pilih template (opsional)</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CHALLENGE_TEMPLATES.map(t => (
                <button key={t.title} type="button" className="btn btn-secondary whitespace-normal"
                  onClick={() => setForm({ title: t.title, type: t.type, category: t.rules?.category || "", amount: t.rules?.limit ?? t.rules?.target ?? "", durationDays: t.durationDays, reminder: false })}>
                  {t.title}
                </button>
              ))}
            </div>
          </div>
        )}
        <form onSubmit={save} className="space-y-3">
          <label className="block space-y-1"><span className="form-label">Judul</span><input required type="text" value={form.title} onChange={e => set("title", e.target.value)} /></label>
          <label className="block space-y-1"><span className="form-label">Jenis</span><select value={form.type} onChange={e => set("type", e.target.value)}>
            <option value="avoid">Hindari</option><option value="limit">Batasi</option><option value="target">Target</option>
          </select></label>
          <label className="block space-y-1"><span className="form-label">Kategori</span><input required value={form.category} onChange={e => set("category", e.target.value)} /></label>
          {form.type !== "avoid" && <label className="block space-y-1"><span className="form-label">Nominal (Rp)</span><input required type="number" min="1" inputMode="numeric" value={form.amount} onChange={e => set("amount", e.target.value)} /></label>}
          <label className="block space-y-1"><span className="form-label">Durasi (hari)</span><input required type="number" min="1" max="365" value={form.durationDays} onChange={e => set("durationDays", e.target.value)} /></label>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.reminder} onChange={e => set("reminder", e.target.checked)} /> Pengingat harian saat aplikasi dibuka</label>
          {error && <p role="alert" className="form-error">{error}</p>}
          <button type="submit" disabled={saving} className="btn btn-primary w-full">{saving ? "Menyimpan…" : "Simpan Tantangan"}</button>
        </form>
      </div>
    </Modal>
  );
}
