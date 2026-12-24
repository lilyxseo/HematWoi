// Jalur AI untuk pesan WhatsApp yang TIDAK dikenali daftar perintah bot.
// Perintah yang dikenal tidak pernah lewat sini. AI hanya membaca konteks
// ringkas yang disiapkan webhook; tidak ada mutasi data dari jalur ini.
// Model Groq dipanggil lewat workflow n8n "HematWoi AI" yang memakai
// credential Groq existing di n8n, jadi tidak ada API key Groq di Supabase.

export type AiAnswer = { ok: true; answer: string } | { ok: false; reason: string };

const QUESTION_WORDS = /\b(berapa|kenapa|mengapa|gimana|bagaimana|apa|apakah|kapan|mana|siapa|saran|tips|menurutmu|jelaskan|tolong|bisakah|bolehkah|haruskah|boros|hemat|aman|rekomendasi|paling|terbesar|terboros|terbanyak|tersering)\b/;

export function looksLikeQuestion(text: string): boolean {
  const q = text.toLowerCase().trim();
  return q.includes("?") || QUESTION_WORDS.test(q);
}

// Frasa pertanyaan/analisis, mis. nilai perintah "kategori paling boros
// minggu ini". Bentuk seperti ini bukan nama kategori/akun, jadi harus
// dijawab AI, bukan dicari sebagai nama kategori.
const ANALYSIS_PHRASES = /\b(paling|terbesar|terboros|terbanyak|tersering|boros|berapa|kenapa|mengapa|gimana|bagaimana|apa|apakah|mana|kapan)\b|\b(minggu|bulan|hari|tahun) (ini|lalu|kemarin)\b/;

export function looksLikeAnalysisQuestion(text: string): boolean {
  const q = text.toLowerCase().trim();
  return q.includes("?") || ANALYSIS_PHRASES.test(q);
}

// Pesan mirip perintah pencatatan tapi tidak lengkap (mis. menyebut kategori
// atau akun tanpa nominal, atau diawali kata perintah) harus tetap masuk
// klarifikasi existing, bukan dilempar ke AI sebagai pertanyaan.
const COMMAND_STARTERS = /^(catat|tambah|edit|hapus|budget|saldo|history|riwayat|koreksi|nominal|ganti|kategori|akun|transfer|tf|adjust|undo|cancel|batal|menu|preferensi|belajar|reset|wishlist|hutang|piutang|bayar|harian|info|minggu ini|bulan ini|top kategori|cashflow)\b/;

export function looksLikeIncompleteCommand(
  text: string,
  knownNames: string[],
): boolean {
  const q = text.toLowerCase().trim();
  if (!q || looksLikeQuestion(q)) return false;
  if (COMMAND_STARTERS.test(q)) return true;
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 5) return false;
  return knownNames.some((name) => {
    const n = name.toLowerCase().trim();
    return n.length >= 3 && new RegExp(`(^|\\s)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`).test(q);
  });
}

export async function askHematWoiAi(
  question: string,
  context: string,
  fetchFn: typeof fetch = fetch,
): Promise<AiAnswer> {
  const url = Deno.env.get("HEMATWOI_AI_WEBHOOK_URL") ?? "";
  const secret = Deno.env.get("HEMATWOI_AI_SHARED_SECRET") ?? "";
  if (!url || !secret) return { ok: false, reason: "not_configured" };
  try {
    const res = await fetchFn(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-hematwoi-secret": secret,
      },
      body: JSON.stringify({ question: question.slice(0, 1000), context: context.slice(0, 12000) }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) return { ok: false, reason: `http_${res.status}` };
    const data = await res.json().catch(() => null) as { answer?: unknown } | null;
    const rawAnswer = typeof data?.answer === "string" ? data.answer.trim() : "";
    // User tidak mau header/branding "AI HematWoi" di balasan; strip bila
    // model tetap menuliskannya di awal jawaban.
    const answer = rawAnswer.replace(/^\s*(?:🤖\s*)?\*?\s*AI\s+HematWoi\s*\*?\s*(?:\n+|$)/i, "").trim();
    if (!answer) return { ok: false, reason: "empty_answer" };
    return { ok: true, answer: answer.slice(0, 3500) };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.name : "fetch_failed" };
  }
}
