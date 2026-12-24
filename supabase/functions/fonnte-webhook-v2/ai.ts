// Jalur AI untuk pesan WhatsApp yang TIDAK dikenali daftar perintah bot.
// Perintah yang dikenal tidak pernah lewat sini. AI hanya membaca konteks
// ringkas yang disiapkan webhook; tidak ada mutasi data dari jalur ini.
// Model Groq dipanggil lewat workflow n8n "HematWoi AI" yang memakai
// credential Groq existing di n8n, jadi tidak ada API key Groq di Supabase.

export type AiAnswer = { ok: true; answer: string } | { ok: false; reason: string };

const QUESTION_WORDS = /\b(berapa|kenapa|mengapa|gimana|bagaimana|apa|apakah|kapan|mana|siapa|saran|tips|menurutmu|jelaskan|tolong|bisakah|bolehkah|haruskah|boros|hemat|aman|rekomendasi|paling|terbesar|terboros|terbanyak|tersering|terakhir|total|rata-rata)\b/;

export function looksLikeQuestion(text: string): boolean {
  const q = text.toLowerCase().trim();
  return q.includes("?") || QUESTION_WORDS.test(q);
}

// Frasa pertanyaan/analisis, mis. nilai perintah "kategori paling boros
// minggu ini". Bentuk seperti ini bukan nama kategori/akun, jadi harus
// dijawab AI, bukan dicari sebagai nama kategori.
const ANALYSIS_PHRASES = /\b(paling|terbesar|terboros|terbanyak|tersering|boros|berapa|kenapa|mengapa|gimana|bagaimana|apa|apakah|mana|kapan|terakhir|total|rata-rata)\b|\b(minggu|bulan|hari|tahun) (ini|lalu|kemarin)\b/;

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
  // Pertanyaan temporal/analitis ("terakhir beli bensin", "total makan
  // bulan lalu") bukan perintah catat tidak lengkap walau menyebut nama
  // kategori/akun — harus dijawab AI, bukan klarifikasi/Smart Search.
  if (!q || looksLikeQuestion(q) || looksLikeAnalysisQuestion(q)) return false;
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
      body: JSON.stringify({ question: question.slice(0, 1000), context: context.slice(0, 16000) }),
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

// ---- Query data dinamis dua tahap ----
// Tahap 1: AI mengeluarkan JSON query spec saja. Backend memvalidasi spec
// terhadap allowlist ketat di bawah, mengeksekusi query read-only untuk user
// itu sendiri, lalu tahap 2 AI menjawab memakai hasil query. AI tidak pernah
// menulis SQL bebas dan tidak bisa mengakses data user lain.

export type AiQuerySource = "transactions" | "goals" | "debts" | "subscriptions" | "budgets" | "accounts" | "none";
export type AiQuerySpec = {
  source: AiQuerySource;
  dateFrom?: string;
  dateTo?: string;
  category?: string;
  account?: string;
  titleContains?: string;
  type?: "expense" | "income";
  weekday?: number; // 0=Minggu ... 6=Sabtu
  groupBy: "none" | "day" | "category" | "title" | "account" | "month" | "weekday";
  metric: "sum" | "count" | "avg" | "max" | "min";
  order: "desc" | "asc";
  sort?: "date" | "amount"; // date = terbaru dulu (pertanyaan "terakhir ...")
  limit: number;
};

const QUERY_SOURCES = new Set(["transactions", "goals", "debts", "subscriptions", "budgets", "accounts", "none"]);
const QUERY_GROUP_BY = new Set(["none", "day", "category", "title", "account", "month", "weekday"]);
const QUERY_METRICS = new Set(["sum", "count", "avg", "max", "min"]);
const QUERY_KEYS = new Set(["source", "dateFrom", "dateTo", "category", "account", "titleContains", "type", "weekday", "groupBy", "metric", "order", "sort", "limit"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function cleanShortString(value: unknown): string | undefined | null {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") return null;
  const cleaned = value.trim().slice(0, 60);
  // Tolak karakter yang bisa dipakai menyusupkan operator/SQL.
  if (!cleaned || /[;'"\\%_=<>(){}[\]]|--|\/\*/.test(cleaned)) return null;
  return cleaned;
}

// Validasi ketat: field/operator di luar allowlist => null (ditolak, jatuh
// ke jawaban konteks biasa). Rentang tanggal maks 366 hari.
export function validateAiQuerySpec(raw: unknown): AiQuerySpec | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(obj)) if (!QUERY_KEYS.has(key)) return null;
  const source = String(obj.source ?? "");
  if (!QUERY_SOURCES.has(source)) return null;
  if (source === "none") {
    return { source: "none", groupBy: "none", metric: "sum", order: "desc", limit: 10 };
  }
  const groupBy = String(obj.groupBy ?? "none");
  const metric = String(obj.metric ?? "sum");
  const order = String(obj.order ?? "desc");
  if (!QUERY_GROUP_BY.has(groupBy) || !QUERY_METRICS.has(metric)) return null;
  if (order !== "desc" && order !== "asc") return null;
  const sort = obj.sort === undefined || obj.sort === null || obj.sort === "" ? undefined : String(obj.sort);
  if (sort !== undefined && sort !== "date" && sort !== "amount") return null;
  const dateFrom = obj.dateFrom === undefined || obj.dateFrom === null || obj.dateFrom === "" ? undefined : String(obj.dateFrom);
  const dateTo = obj.dateTo === undefined || obj.dateTo === null || obj.dateTo === "" ? undefined : String(obj.dateTo);
  if ((dateFrom && !DATE_RE.test(dateFrom)) || (dateTo && !DATE_RE.test(dateTo))) return null;
  if (dateFrom && dateTo) {
    const spanDays = (Date.parse(dateTo) - Date.parse(dateFrom)) / 86400000;
    if (!Number.isFinite(spanDays) || spanDays < 0 || spanDays > 366) return null;
  }
  const category = cleanShortString(obj.category);
  const account = cleanShortString(obj.account);
  const titleContains = cleanShortString(obj.titleContains);
  if (category === null || account === null || titleContains === null) return null;
  const type = obj.type === undefined || obj.type === null || obj.type === "" ? undefined : String(obj.type);
  if (type !== undefined && type !== "expense" && type !== "income") return null;
  let weekday: number | undefined;
  if (obj.weekday !== undefined && obj.weekday !== null && obj.weekday !== "") {
    weekday = Number(obj.weekday);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return null;
  }
  let limit = Number(obj.limit ?? 10);
  if (!Number.isFinite(limit)) return null;
  limit = Math.min(20, Math.max(1, Math.round(limit)));
  return {
    source: source as AiQuerySource,
    dateFrom, dateTo, category, account, titleContains,
    type: type as AiQuerySpec["type"], weekday,
    groupBy: groupBy as AiQuerySpec["groupBy"],
    metric: metric as AiQuerySpec["metric"],
    order, sort: sort as AiQuerySpec["sort"], limit,
  };
}

export function parseAiQuerySpec(answer: string): AiQuerySpec | null {
  const start = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return validateAiQuerySpec(JSON.parse(answer.slice(start, end + 1)));
  } catch {
    return null;
  }
}

// Sapaan/pertanyaan umum tanpa data cukup satu tahap seperti biasa.
export function needsDataQuery(text: string): boolean {
  const q = text.toLowerCase().trim();
  if (/^(halo|hai|hi|hello|hei|pagi|siang|sore|malam|makasih|terima kasih|oke|ok|sip|mantap)[\s!.]*$/.test(q)) return false;
  return looksLikeQuestion(q) || looksLikeAnalysisQuestion(q) ||
    /\b(transaksi|pengeluaran|pemasukan|saldo|budget|anggaran|goal|target|hutang|piutang|subscription|langganan|kategori|akun|jajan|belanja|habis|total|rata-rata|terakhir)\b/.test(q);
}

export function buildAiQuerySpecPrompt(
  question: string,
  today: string,
  categoryNames: string[],
  accountNames: string[],
): { question: string; context: string } {
  return {
    question: `[QUERY_SPEC] Pertanyaan user: ${question.slice(0, 500)}\nKeluarkan HANYA satu objek JSON query spec, tanpa teks lain, tanpa markdown.`,
    context: [
      `Tanggal hari ini: ${today} (Asia/Jakarta).`,
      "Skema query yang diizinkan (JSON):",
      '{"source":"transactions|goals|debts|subscriptions|budgets|accounts|none","dateFrom":"YYYY-MM-DD","dateTo":"YYYY-MM-DD","category":"nama kategori","account":"nama akun","titleContains":"kata pada judul","type":"expense|income","weekday":0,"groupBy":"none|day|category|title|account|month|weekday","metric":"sum|count|avg|max|min","order":"desc|asc","sort":"date|amount","limit":10}',
      "Aturan: weekday 0=Minggu,1=Senin,2=Selasa,3=Rabu,4=Kamis,5=Jumat,6=Sabtu. dateFrom/dateTo inklusif, maks rentang 366 hari; untuk 'bulan lalu' pakai tanggal 1 sampai akhir bulan lalu, 'sebulan terakhir/30 hari' pakai 30 hari terakhir, 'minggu ini' Senin minggu ini sampai hari ini, tanpa keterangan waktu pakai 30 hari terakhir, KECUALI pertanyaan 'terakhir/kapan terakhir ...' yang harus memakai 366 hari terakhir (dateFrom = hari ini dikurangi 365 hari), sort=date, order=desc, groupBy=none, limit=5, titleContains=item yang ditanya, supaya transaksi terakhir ketemu walau sudah lama. Untuk bensin/BBM cukup titleContains=bensin, backend memperluas sinonimnya (pertalite/pertamax/solar/dll). category/account hanya bila user menyebut kategori/akun tertentu. titleContains untuk item tertentu mis. kopi. groupBy day untuk 'hari apa paling banyak', category untuk per kategori, title untuk per item, weekday untuk per hari dalam seminggu. metric max untuk transaksi/hari terbesar. Bila pertanyaan tidak butuh data (sapaan/umum), source=none. Field yang tidak perlu boleh dihilangkan.",
      `Kategori yang ada: ${categoryNames.slice(0, 40).join(", ") || "-"}`,
      `Akun yang ada: ${accountNames.slice(0, 20).join(", ") || "-"}`,
    ].join("\n"),
  };
}
