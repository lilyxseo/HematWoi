import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../layout/PageHeader';
import SettingsGroup from '../components/settings/SettingsGroup';
import Toggle from '../components/settings/Toggle';
import Select from '../components/settings/Select';
import NumberField from '../components/settings/NumberField';
import DangerZone from '../components/settings/DangerZone';
import { getPrefs, setPrefs, resetPrefs } from '../lib/preferences';
import { useDataMode, useRepo } from '../context/DataContext';
import { supabase } from '../lib/supabase';
import { usePrivacyMode } from '../context/PrivacyContext';

export default function SettingsPage() {
  const { mode, setMode } = useDataMode();
  const repo = useRepo();
  const { isPrivacyMode, setPrivacyMode } = usePrivacyMode();
  const [prefs, setLocalPrefs] = useState(() => {
    const initial = getPrefs();
    try {
      const current = JSON.parse(localStorage.getItem('hwTheme') || '{}').mode;
      if (current === 'dark' || current === 'light') return { ...initial, darkMode: current === 'dark' };
    } catch {
      // Use saved preferences when no explicit theme exists.
    }
    return initial;
  });
  const handleDarkModeChange = (enabled: boolean) => {
    setLocalPrefs((prev) => ({ ...prev, darkMode: enabled }));
    window.dispatchEvent(new CustomEvent('hw:theme-mode', { detail: { mode: enabled ? 'dark' : 'light' } }));
  };
  const [chatgptTesting, setChatgptTesting] = useState(false);
  const [backupResult, setBackupResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [settingsFeedback, setSettingsFeedback] = useState('');
  const [chatgptResult, setChatgptResult] = useState<{ ok: boolean; message: string } | null>(null);

  const testChatgptConnection = async () => {
    setChatgptTesting(true);
    setChatgptResult(null);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        setChatgptResult({ ok: false, message: 'Sesi login tidak ditemukan. Silakan login ulang.' });
        return;
      }
      const { data, error } = await supabase.functions.invoke('chatgpt-read', {
        body: { action: 'accounts' },
      });
      if (error) {
        const response = 'context' in error ? (error as { context?: Response }).context : undefined;
        let detail = '';
        if (response && typeof response.json === 'function') {
          try {
            const payload = await response.json();
            if (typeof payload?.error === 'string') detail = payload.error;
          } catch { /* No readable response body */ }
        }
        const status = response?.status ? `HTTP ${response.status}: ` : '';
        throw new Error(`${status}${detail || error.message || 'Permintaan gagal'}`);
      }
      if (!data || !Array.isArray(data.accounts)) throw new Error('Format respons tidak sesuai');
      setChatgptResult({ ok: true, message: `Koneksi berhasil. ${data.accounts.length} akun terbaca.` });
    } catch (error) {
      setChatgptResult({ ok: false, message: error instanceof Error ? error.message : 'Koneksi gagal' });
    } finally {
      setChatgptTesting(false);
    }
  };

  useEffect(() => {
    setPrefs(prefs);
  }, [prefs]);

  const handleReset = () => {
    const p = resetPrefs();
    setLocalPrefs(p);
    setPrivacyMode(false);
    window.dispatchEvent(new CustomEvent('hw:theme-mode', { detail: { mode: 'light' } }));
    setSettingsFeedback('Pengaturan berhasil dipulihkan ke nilai awal.');
  };

  const seed = () => {
    if (repo.seedDummy && window.confirm('Isi data contoh pada penyimpanan lokal? Cadangkan data penting terlebih dahulu.')) {
      repo.seedDummy();
    }
  };

  const handleExport = () => {
    const data = localStorage.getItem('hw:localRepo') || '{}';
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hematwoi-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupResult(null);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.keys(parsed).length === 0) {
        throw new Error('Berkas JSON kosong atau tidak sesuai.');
      }
      if (!window.confirm('Impor akan mengganti data penyimpanan lokal. Data Supabase tidak diubah. Lanjutkan?')) return;
      const previous = localStorage.getItem('hw:localRepo');
      if (previous) localStorage.setItem('hw:localRepo:before-import', previous);
      localStorage.setItem('hw:localRepo', text);
      setBackupResult({ ok: true, message: 'Data lokal berhasil diimpor. Muat ulang halaman agar perubahan terlihat.' });
    } catch (error) {
      setBackupResult({ ok: false, message: error instanceof Error ? error.message : 'Gagal membaca file JSON.' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="p-4 space-y-6">
      <PageHeader title="Pengaturan" description="Sesuaikan tampilan, privasi, dan cara kerja aplikasi." />
      <SettingsGroup title="Tampilan">
        <Toggle
          label="Mode gelap"
          checked={prefs.darkMode}
          onChange={handleDarkModeChange}
        />
        <Select
          label="Kepadatan tampilan"
          value={prefs.density}
          options={[
            { value: 'compact', label: 'Compact' },
            { value: 'comfortable', label: 'Comfortable' },
          ]}
          onChange={(v) => setLocalPrefs({ ...prefs, density: v })}
        />
        <Select
          label="Bahasa"
          value={prefs.language}
          options={[
            { value: 'id', label: 'Indonesia' },
            { value: 'en', label: 'English' },
          ]}
          onChange={(v) => setLocalPrefs({ ...prefs, language: v })}
        />
      </SettingsGroup>
      <SettingsGroup title="Gamifikasi">
        <Toggle
          label="Level avatar"
          checked={prefs.avatarLeveling}
          onChange={(v) => setLocalPrefs({ ...prefs, avatarLeveling: v })}
        />
        <Toggle
          label="Efek suara"
          checked={prefs.soundFx}
          onChange={(v) => setLocalPrefs({ ...prefs, soundFx: v })}
        />
      </SettingsGroup>
      <SettingsGroup title="Keuangan">
        <Select
          label="Mata uang"
          value={prefs.currency}
          options={[
            { value: 'IDR', label: 'IDR' },
            { value: 'USD', label: 'USD' },
          ]}
          onChange={(v) => setLocalPrefs({ ...prefs, currency: v })}
        />
        <Select
          label="Format angka"
          value={prefs.digitFormat}
          options={[
            { value: 'comma', label: '1,000' },
            { value: 'dot', label: '1.000' },
          ]}
          onChange={(v) => setLocalPrefs({ ...prefs, digitFormat: v })}
        />
        <NumberField
          label="Hari pertama dalam minggu"
          value={prefs.firstDay}
          min={0}
          max={6}
          onChange={(v) => setLocalPrefs({ ...prefs, firstDay: v })}
        />
      </SettingsGroup>
      <SettingsGroup title="Produktivitas">
        <div className="space-y-1">
          <Toggle
            label="Tetap di halaman tambah setelah simpan transaksi"
            checked={prefs.stayOnAddAfterSave}
            onChange={(v) => setLocalPrefs({ ...prefs, stayOnAddAfterSave: v })}
          />
          <p className="text-xs text-muted">Memudahkan input banyak transaksi sekaligus</p>
        </div>
      </SettingsGroup>
      <SettingsGroup title="Privasi">
        <p className="rounded-xl border border-border bg-surface-alt p-3 text-xs text-muted">Kunci PIN belum tersedia. Gunakan kunci layar perangkat untuk melindungi akses aplikasi.</p>
        <Toggle
          label="Sembunyikan nominal"
          checked={isPrivacyMode}
          onChange={(v) => {
            setPrivacyMode(v);
            setLocalPrefs({ ...prefs, incognito: v });
          }}
        />
      </SettingsGroup>
      <SettingsGroup title="Mode data">
        <Select
          label="Mode"
          value={mode}
          options={[
            { value: 'online', label: 'Online' },
            { value: 'local', label: 'Local' },
          ]}
          onChange={(v) => setMode(v as 'online' | 'local')}
        />
        {mode === 'local' && (
          <DangerZone>
            <button className="btn" onClick={seed} aria-label="Isi Data Contoh">
              Isi Data Contoh
            </button>
          </DangerZone>
        )}
      </SettingsGroup>
      <SettingsGroup title="Integrasi ChatGPT">
        <div className="space-y-2">
          <p className="text-sm text-muted">Uji akses baca akun melalui Edge Function tanpa menyalin token login.</p>
          <button type="button" className="btn" onClick={testChatgptConnection} disabled={chatgptTesting}>
            {chatgptTesting ? "Menguji koneksi..." : "Test Koneksi ChatGPT"}
          </button>
          {chatgptResult && (
            <p role="status" className={`text-sm ${chatgptResult.ok ? "text-green-600" : "text-red-600"}`}>
              {chatgptResult.message}
            </p>
          )}
        </div>
      </SettingsGroup>
      {mode === 'online' ? (
        <SettingsGroup title="Cadangan Data Cloud">
          <p className="mb-3 text-sm text-muted">Cadangan transaksi dan data Supabase dikelola melalui halaman Data, bukan ekspor penyimpanan lokal.</p>
          <Link to="/data" className="btn btn-primary inline-flex items-center">Buka halaman Data</Link>
        </SettingsGroup>
      ) : (
        <SettingsGroup title="Cadangan Data Lokal">
          <p className="mb-3 text-sm text-muted">Berkas ini hanya mencakup penyimpanan lokal di perangkat ini, bukan transaksi di Supabase.</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <button className="btn" onClick={handleExport} aria-label="Export JSON">
            Export JSON
          </button>
          <label className="btn">
            <span>Import JSON</span>
            <input
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="sr-only"
            />
          </label>
        </div>
          {backupResult && (
            <div role={backupResult.ok ? 'status' : 'alert'} className={`mt-3 rounded-xl border p-3 text-sm ${backupResult.ok ? 'border-emerald-500/30 text-emerald-700 dark:text-emerald-300' : 'border-rose-500/30 text-rose-700 dark:text-rose-300'}`}>
              {backupResult.message}
              {backupResult.ok && (
                <button type="button" className="btn btn-secondary ml-2" onClick={() => window.location.reload()}>Muat Ulang</button>
              )}
            </div>
          )}
        </SettingsGroup>
      )}
      <button type="button" className="btn" onClick={handleReset} aria-label="Reset preferences">
        Pulihkan Pengaturan Awal
      </button>
      {settingsFeedback && <p role="status" className="text-sm text-muted">{settingsFeedback}</p>}
    </div>
  );
}
