import { useState } from "react";
import PageHeader from "../layout/PageHeader";
import Stepper from "../components/ui/Stepper";
import ImportMappingForm from "../components/ImportMappingForm";
import ImportPreview from "../components/ImportPreview";
import { parseCSV, parseOFX, normalizeRows } from "../lib/statement";

export default function ImportWizard({ txs, onAdd, categories, rules, setRules, onCancel }) {
  const steps = ["Unggah", "Mapping", "Pratinjau", "Hasil"];
  const [step, setStep] = useState(0);
  const [rawRows, setRawRows] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [mapping, setMapping] = useState({ date: "", amount: "", note: "" });
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [processed, setProcessed] = useState(0);

  const handleUpload = async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file || busy) return;
    setBusy(true); setError("");
    try {
      const text = await file.text();
      const parsed = file.name.toLowerCase().endsWith(".ofx") ? parseOFX(text) : parseCSV(text);
      if (!parsed.rows.length || parsed.headers.length < 2) throw new Error("File tidak memiliki data yang dapat diimpor.");
      setRawRows(parsed.rows); setHeaders(parsed.headers);
      setMapping({ date: parsed.headers[0] || "", amount: parsed.headers[1] || "", note: parsed.headers[2] || "" });
      setStep(1);
    } catch (err) { setError(err?.message || "Gagal membaca file."); }
    finally { setBusy(false); input.value = ""; }
  };

  const handleMappingNext = () => {
    setError("");
    const normalized = normalizeRows(rawRows, mapping);
    const valid = normalized.filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && Number.isFinite(r.amount) && r.amount !== 0);
    if (!valid.length) { setError("Tidak ada tanggal dan nominal yang valid. Periksa mapping."); return; }
    if (valid.length !== normalized.length) setError(`${normalized.length - valid.length} baris tidak valid dilewati.`);
    setRows(valid); setStep(2);
  };

  const handleImport = async (items, newRules) => {
    if (busy || !items.length) return;
    setBusy(true); setError(""); setProcessed(0);
    let inserted = 0, failed = 0;
    try {
      for (const item of items) {
        try {
          const saved = await onAdd(item);
          if (saved === false) failed++;
          else inserted++;
        } catch { failed++; }
        setProcessed(inserted + failed);
      }
      if (!failed && newRules && Object.keys(newRules).length) setRules(prev => ({ ...prev, ...newRules }));
      setResult({ inserted, failed });
      setStep(3);
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4 p-2 sm:p-4">
      <PageHeader title="Impor mutasi" description="Periksa pratinjau sebelum menyimpan data dari CSV atau OFX." />
      <Stepper current={step} steps={steps} />
      {error && <p role="alert" className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-text">{error}</p>}
      {step === 0 && <div className="card space-y-4">
        <label className="block space-y-2"><span className="form-label">File CSV atau OFX</span>
          <input type="file" accept=".csv,.ofx,text/csv,application/x-ofx,application/vnd.ms-ofx" disabled={busy} onChange={handleUpload} className="block w-full text-sm" />
        </label>
        {busy && <p role="status">Membaca file…</p>}
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>Batal</button>
      </div>}
      {step === 1 && <ImportMappingForm headers={headers} mapping={mapping} setMapping={setMapping} onNext={handleMappingNext} onBack={() => setStep(0)} />}
      {step === 2 && <>
        <ImportPreview rows={rows} txs={txs} categories={categories} rules={rules} onBack={() => setStep(1)} onImport={handleImport} busy={busy} />
        {busy && <p role="status" className="text-sm text-muted">Memproses {processed} transaksi. Jangan tutup halaman.</p>}
      </>}
      {step === 3 && result && <section className="card space-y-3" role="status">
        <h2 className="text-lg font-semibold">Hasil impor</h2>
        <p>Berhasil: {result.inserted} • Gagal: {result.failed}</p>
        {result.failed > 0 && <p className="text-sm text-muted">Periksa transaksi yang sudah tersimpan sebelum mencoba impor ulang agar tidak ada duplikat.</p>}
        <button type="button" className="btn btn-primary" onClick={onCancel}>Kembali ke Data</button>
      </section>}
    </div>
  );
}
