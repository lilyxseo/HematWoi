import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { resetPassword } from '../lib/auth';
import { isPasswordValid, validatePassword } from '../lib/password';

export default function PasswordRecovery({ update = false }: { update?: boolean }) {
  const navigate = useNavigate();
  const started = useRef(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ready, setReady] = useState(!update);
  const [busy, setBusy] = useState(update);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!update || started.current) return;
    started.current = true;
    const verifyRecovery = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        if (params.get('error') || hash.get('error')) throw new Error('Tautan sudah tidak valid. Minta tautan baru.');
        const code = params.get('code');
        const tokenHash = params.get('token_hash');
        let response;
        if (code) response = await supabase.auth.exchangeCodeForSession(code);
        else if (tokenHash && params.get('type') === 'recovery') {
          response = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
        } else if (hash.get('type') === 'recovery' && hash.get('access_token') && hash.get('refresh_token')) {
          response = await supabase.auth.setSession({ access_token: hash.get('access_token')!, refresh_token: hash.get('refresh_token')! });
        } else throw new Error('Tautan pemulihan tidak ditemukan. Minta tautan baru.');
        if (response.error || !response.data?.session) throw new Error('Tautan tidak valid atau kedaluwarsa. Buka dari perangkat yang meminta reset, atau minta tautan baru.');
        setReady(true);
        window.history.replaceState(window.history.state, '', window.location.pathname);
      } catch (err) { setError(err instanceof Error ? err.message : 'Gagal memverifikasi tautan.'); }
      finally { setBusy(false); }
    };
    void verifyRecovery();
  }, [update]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !ready) return;
    setError(''); setMessage('');
    if (update && (!isPasswordValid(validatePassword(password)) || password !== confirmPassword)) {
      setError('Gunakan minimal 8 karakter, huruf dan angka. Pastikan konfirmasi sama.');
      return;
    }
    setBusy(true);
    try {
      if (update) {
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setPassword(''); setConfirmPassword(''); setReady(false);
        setMessage('Kata sandi berhasil diperbarui.');
      } else {
        await resetPassword(email.trim().toLowerCase());
        setMessage('Jika akun terdaftar, tautan reset akan dikirim ke email tersebut. Periksa kotak masuk dan spam.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Permintaan gagal. Silakan coba lagi.');
    } finally { setBusy(false); }
  };

  return (
    <main className="grid min-h-[100dvh] place-items-center bg-bg px-4 py-8 text-text">
      <section className="card w-full max-w-md space-y-5">
        <header className="space-y-2">
          <h1 className="text-2xl font-bold">{update ? 'Buat Kata Sandi Baru' : 'Lupa Kata Sandi'}</h1>
          <p className="text-sm leading-relaxed text-muted">{update ? 'Atur kata sandi baru menggunakan tautan pemulihan.' : 'Masukkan email akun untuk menerima tautan pemulihan.'}</p>
        </header>
        {ready && <form className="space-y-4" onSubmit={submit}>
          {update ? <>
            <label className="block space-y-1"><span className="form-label">Kata sandi baru</span><input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></label>
            <label className="block space-y-1"><span className="form-label">Konfirmasi kata sandi</span><input required type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} disabled={busy} /></label>
          </> : <label className="block space-y-1"><span className="form-label">Email</span><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} /></label>}
          <button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? 'Memproses…' : update ? 'Simpan Kata Sandi' : 'Kirim Tautan Pemulihan'}</button>
        </form>}
        {busy && !ready && <p role="status" className="text-sm text-muted">Memverifikasi tautan…</p>}
        {message && <p role="status" className="rounded-xl bg-success/10 p-3 text-sm text-text">{message}</p>}
        {error && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
        {update && error && !ready && <Link to="/forgot-password" className="btn btn-secondary w-full">Minta Tautan Baru</Link>}
        {update && message ? <button type="button" className="btn btn-primary w-full" onClick={() => navigate('/', { replace: true })}>Lanjut ke Dashboard</button> : <Link to="/auth" className="block text-center text-sm font-semibold text-primary">Kembali ke halaman masuk</Link>}
      </section>
    </main>
  );
}
