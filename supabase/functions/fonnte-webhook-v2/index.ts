import { detailedReceipt, parseHistoryDeleteCommand, parseAdjustCommand, quickEditAlias, selectPendingChoice, splitRecordingLines, correctCommandTypo, matchUniqueName } from "./recording.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { AI_BASE_KNOWLEDGE, AI_ENGINE_CONTRACT_VERSION, AI_PROMPT_VERSION, askHematWoiAi, breakdownFollowUpKind, buildAiQuerySpecPrompt, dateBreakdownRequest, daysBetweenIso, deriveFilterFromQuestion, describeFilter, describeState, explicitPeriodFromQuestion, extractAnswerDates, filterFromSpec, filterLabel, formatWhatsAppText, isCorrectionMessage, isDateListFollowUp, isDaysAgoFollowUp, isSmallTalkOrCapability, isSurvivalAdviceQuestion, looksLikeAnalysisQuestion, looksLikeFollowUp, looksLikeIncompleteCommand, mergeCarriedFilter, needsDataQuery, parseAiQueryPlan, reconstructCorrectedQuestion, requestedSubRequests, stateFollowUpKind, stateToFilter, summarizeAiCalls, type AiCallMeta, type AiConversationFilter, type AiConversationState, type AiQueryPlan, type AiQuerySpec } from "./ai.ts";

type JsonValue = string | number | boolean | null | { [key: string]: JsonValue } | JsonValue[];

type WebhookBody = {
  id?: string | number;
  message_id?: string | number;
  msg_id?: string | number;
  sender?: string;
  participant?: string;
  author?: string;
  from?: string;
  group?: string;
  group_id?: string;
  groupId?: string;
  chat?: string;
  chat_id?: string;
  chatId?: string;
  member?: string;
  memberlid?: string;
  senderlid?: string;
  memberNumber?: string;
  pushNameNumber?: string;
  phone?: string;
  number?: string;
  device?: string;
  message?: string;
  text?: string;
  msg?: string;
  name?: string;
  gateway?: string;
  timestamp?: string | number;
  raw?: {
    id?: string | number;
    remoteJid?: string;
    [key: string]: unknown;
  };
  from_me?: boolean;
  fromMe?: boolean;
  isMe?: boolean;
  status?: boolean | string;
  key?: { fromMe?: boolean };
  data?: {
    id?: string | number;
    message_id?: string | number;
    sender?: string;
    participant?: string;
    author?: string;
    from?: string;
    group?: string;
    group_id?: string;
    groupId?: string;
    chat?: string;
    chat_id?: string;
    chatId?: string;
    member?: string;
    memberlid?: string;
    senderlid?: string;
    memberNumber?: string;
    pushNameNumber?: string;
    phone?: string;
    number?: string;
    device?: string;
    message?: string;
    text?: string;
    msg?: string;
    from_me?: boolean;
    fromMe?: boolean;
    isMe?: boolean;
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

type ParsedTransaction = {
  categoryName: string;
  accountName: string | null;
  explicitAccountName: string | null;
  amount: number;
  title: string;
  date: string;
};
type ParsedTransactionError = { error: "INVALID_DATE" };


type ParsedSmartTransaction = {
  accountName: string | null;
  amount: number;
  title: string;
  originalTitle: string;
  date: string;
};
type NaturalTransactionType = "income" | "expense" | "transfer";
type ParsedNaturalTransaction = {
  type: NaturalTransactionType;
  accountName: string | null;
  amount: number;
  title: string;
  originalTitle: string;
  date: string;
};

type ParsedTransfer = {
  amount: number;
  fromAccountName: string;
  toAccountName: string;
};
type DebtType = "debt" | "receivable";
type DebtAction = "tambah" | "bayar";
type ParsedDebtCommand = {
  action: DebtAction;
  debtType: DebtType;
  partyName: string;
  amount: number;
  accountName: string | null;
  date: string;
  dueDate: string | null;
};
type ParsedDebtPaymentCommand = {
  debtType: DebtType;
  selector: string;
  selectorNumber: number | null;
  amount: number;
  accountName: string | null;
  date: string;
  paymentSource: "number" | "name";
};
type EditField = "amount" | "title" | "category" | "account" | "date";
type ParsedEditTransactionCommand = {
  number: number;
  field: EditField;
  value: string | number;
};

type BalanceSummary = {
  cash: number;
  nonCash: number;
  total: number;
  accounts: Array<{
    id: string;
    name: string;
    type: string;
    balance: number;
  }>;
};

type BudgetInfo = {
  categoryNames: string[];
  planned: number;
  used: number;
  remaining: number;
  percentage: number;
};
type WeeklyBudgetUsageFresh = BudgetInfo & {
  weekStart: string;
  weekEnd: string;
};
type BudgetPeriodType = "monthly";
type BudgetPeriodKey = "current" | "previous" | "next";
type BudgetPeriodCommand = { type: BudgetPeriodKey; label: string; monthStart: string };
type BudgetPeriodRange = {
  start: string;
  end: string;
  periodMonth: string;
  periodType: BudgetPeriodType;
  period: BudgetPeriodKey;
};
type BudgetPeriodItem = {
  id: string;
  categoryId: string | null;
  categoryNames: string[];
  planned: number;
  used: number;
  remaining: number;
  percentage: number;
  periodMonth: string;
  createdAt: string;
};
type BudgetSchema = {
  keys: string[];
  amountField: string | null;
  periodField: string | null;
  nameField: string | null;
  categoryField: string | null;
};

type DailyExpenseReport = {
  startDate: string;
  endDate: string;
  days: Array<{ date: string; total: number }>;
  total: number;
  average: number;
  max: { date: string; total: number };
  min: { date: string; total: number };
};

type CategoryDailyReportDay = { date: string; total: number; transactionCount: number };
type CategoryDailyReportQuery = {
  categoryId: string;
  categoryName: string;
  startDate: string;
  endDate: string;
  periodLabel: string;
  pageSize: number;
};
type CategoryDailyReport = CategoryDailyReportQuery & {
  days: CategoryDailyReportDay[];
  totalExpense: number;
  averagePerDay: number;
  activeDays: number;
  totalDays: number;
  totalTransactions: number;
  topDays: CategoryDailyReportDay[];
};

type HistoryQuery = {
  filterType: string;
  filterValue?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  periodLabel?: string | null;
  page?: number | null;
  pageSize?: number | null;
  entityType?: "category" | "account" | null;
  entityName?: string | null;
  categoryId?: string | null;
  accountId?: string | null;
};

type HistoryPageResult = {
  transactions: Array<Record<string, JsonValue>>;
  totalCount: number;
  totalPages: number;
  page: number;
  pageSize: number;
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const FONNTE_TOKEN = Deno.env.get("FONNTE_TOKEN") ?? "";
const FONNTE_DEVICE = Deno.env.get("FONNTE_DEVICE") ?? "";

function isGroupPrivateDebugEnabled(): boolean {
  return String(Deno.env.get("GROUP_REPLY_DEBUG_PRIVATE") ?? "false").toLowerCase() === "true";
}

const BOT_PREFIXES = ["🤖", "✅", "❌", "⚠️", "💰", "ℹ️", "📊", "📚", "🏦", "📌", "🗑️", "🧾", "🎯", "🔁", "🏓", "📋", "📆", "🗓️", "📘", "📝"];
const MENU_COMMANDS = new Set(["menu", "help", "bantuan", ".menu"]);
const DAILY_EXPENSE_COMMANDS = new Set(["pengeluaran harian", "pengeluaran per hari", "harian", "daily expense", "expense harian"]);
const LOW_BALANCE_WARNING = 100000;
const MAX_SMART_WARNINGS = 3;
const warningCache = new Map<string, number>();

const SMART_TRANSACTION_BLOCKED_COMMANDS = new Set([
  "preferensi", "belajar", "reset", "adjust", "batal", "cancel", "undo", "koreksi", "nominal", "ganti", "ubah",
  "menu",
  "help",
  "bantuan",
  ".menu",
  "contoh",
  "saldo",
  "summary",
  "pengeluaran",
  "harian",
  "daily",
  "expense",
  "history",
  "budget",
  "tambah",
  "edit",
  "hutang",
  "piutang",
  "tf",
  "ai",
  "minggu",
  "bulan",
  "top",
  "cashflow",
  "hapus",
  "beli",
  "arsip",
  "wishlist",
  "akun",
  "kategori",
  "info",
  "ping",
  "note",
  "nb",
]);
const NATURAL_RESERVED_COMMANDS = new Set([
  "menu", "help", "bantuan", ".menu", "contoh", "saldo", "summary", "pengeluaran harian", "pengeluaran per hari", "harian", "daily expense", "expense harian", "history", "riwayat", "budget", "tambah budget", "edit budget", "hapus budget", "hutang",
  "tambah hutang", "tambah piutang", "bayar hutang", "bayar piutang", "tf", "ai", "minggu ini", "bulan ini",
  "top kategori", "cashflow", "kategori", "tambah kategori", "edit kategori", "hapus kategori", "akun", "info", "ping", "adjust", "hapus", "undo", "cancel",
  "wishlist", "tambah wishlist", "edit wishlist", "hapus wishlist", "beli wishlist", "arsip wishlist", "note", "nb",
]);


const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type SmartWarningContext = {
  userId: string;
  date: string;
  amount: number;
  categoryName: string;
};

async function getAverageExpense30Days(userId: string, date: string): Promise<number> {
  const end = new Date(`${date}T00:00:00Z`);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 29);
  let q = supabase.from("transactions").select("amount").eq("user_id", userId).eq("type", "expense").gte("date", start.toISOString().slice(0, 10)).lte("date", date);
  q = (await applyTransactionNotDeleted(q)).query;
  const { data } = await q;
  const vals = (data ?? []).map((r: Record<string, JsonValue>) => Number(r.amount ?? 0)).filter((v) => v > 0);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}
async function getTodayExpense(userId: string, date: string): Promise<number> {
  let q = supabase.from("transactions").select("amount").eq("user_id", userId).eq("type", "expense").eq("date", date);
  q = (await applyTransactionNotDeleted(q)).query;
  const { data } = await q;
  return (data ?? []).reduce((s: number, r: Record<string, JsonValue>) => s + Number(r.amount ?? 0), 0);
}
async function getTodayCategoryExpense(userId: string, categoryName: string, date: string): Promise<number> {
  const category = await findCategory(userId, categoryName);
  if (!category) return 0;
  let q = supabase.from("transactions").select("amount").eq("user_id", userId).eq("type", "expense").eq("date", date).eq("category_id", category.id);
  q = (await applyTransactionNotDeleted(q)).query;
  const { data } = await q;
  return (data ?? []).reduce((s: number, r: Record<string, JsonValue>) => s + Number(r.amount ?? 0), 0);
}
async function getWeeklyAverageExpense(userId: string, date: string): Promise<number> {
  const end = new Date(`${date}T00:00:00Z`);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 6);
  let q = supabase.from("transactions").select("amount,date").eq("user_id", userId).eq("type", "expense").gte("date", start.toISOString().slice(0, 10)).lte("date", date);
  q = (await applyTransactionNotDeleted(q)).query;
  const { data } = await q;
  const dayMap = new Map<string, number>();
  for (const r of (data ?? []) as Array<Record<string, JsonValue>>) {
    const d = String(r.date ?? "");
    dayMap.set(d, (dayMap.get(d) ?? 0) + Number(r.amount ?? 0));
  }
  const total = [...dayMap.values()].reduce((a, b) => a + b, 0);
  return dayMap.size > 0 ? total / dayMap.size : 0;
}
async function getCurrentBudgetUsage(userId: string, categoryName: string, date: string): Promise<BudgetInfo | null> {
  return await getMonthlyBudgetInfo(userId, categoryName, date);
}
async function getCurrentBalance(userId: string): Promise<number> {
  const b = await getRealtimeBalanceSummary(userId);
  return b.total;
}
function isRecentWarning(userId: string, date: string, key: string): boolean {
  const cacheKey = `${userId}|${date}|${key}`;
  const now = Date.now();
  const last = warningCache.get(cacheKey) ?? 0;
  if (now - last < 24 * 60 * 60 * 1000) return true;
  warningCache.set(cacheKey, now);
  return false;
}
async function buildSmartWarnings(input: SmartWarningContext): Promise<string[]> {
  const [avg30, todayExpense, todayCategory, weeklyAvg, budget, balance] = await Promise.all([
    getAverageExpense30Days(input.userId, input.date),
    getTodayExpense(input.userId, input.date),
    getTodayCategoryExpense(input.userId, input.categoryName, input.date),
    getWeeklyAverageExpense(input.userId, input.date),
    getCurrentBudgetUsage(input.userId, input.categoryName, input.date),
    getCurrentBalance(input.userId),
  ]);
  let txCountQuery = supabase.from("transactions").select("id", { count: "exact", head: true }).eq("user_id", input.userId).eq("type", "expense").eq("date", input.date);
  txCountQuery = (await applyTransactionNotDeleted(txCountQuery)).query;
  const { count: txCount } = await txCountQuery;

  const prioritized: Array<{ key: string; priority: number; message: string }> = [];
  if (budget && budget.percentage > 100) prioritized.push({ key: `budget-over-${input.categoryName}`, priority: 1, message: `🚨 Budget ${input.categoryName} sudah melewati limit.` });
  else if (budget && budget.percentage >= 80) prioritized.push({ key: `budget-near-${input.categoryName}`, priority: 1, message: `⚠️ Budget ${input.categoryName} sudah terpakai ${Math.round(budget.percentage)}%.` });
  if (balance < LOW_BALANCE_WARNING) prioritized.push({ key: "low-balance", priority: 2, message: "⚠️ Saldo mulai menipis." });
  if (weeklyAvg > 0 && todayExpense > weeklyAvg * 2) prioritized.push({ key: "spending-spike", priority: 3, message: "⚠️ Pengeluaran hari ini jauh di atas rata-rata mingguan." });
  if (todayExpense > 0 && todayCategory > todayExpense * 0.5) prioritized.push({ key: `category-dominant-${input.categoryName}`, priority: 4, message: `⚠️ Pengeluaran hari ini didominasi kategori ${input.categoryName}.` });
  if (avg30 > 0 && input.amount > avg30 * 2) prioritized.push({ key: "large-transaction", priority: 5, message: "⚠️ Pengeluaran ini jauh lebih besar dari rata-rata transaksi kamu." });
  if ((txCount ?? 0) > 15) prioritized.push({ key: "high-frequency", priority: 6, message: "📌 Aktivitas transaksi hari ini cukup tinggi." });

  return prioritized
    .sort((a, b) => a.priority - b.priority)
    .filter((w) => !isRecentWarning(input.userId, input.date, w.key))
    .slice(0, MAX_SMART_WARNINGS)
    .map((w) => w.message);
}

function secretsEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

function getMessageContextKey(input: { isGroup: boolean; sender: string; chatTarget: string }): string {
  return input.isGroup ? `${input.sender}|${input.chatTarget}` : input.sender;
}

function isAISuggestionNumber(text: string): boolean {
  return /^(10|[1-9])$/.test(text.trim());
}

function normalizePhoneForLookup(phone: string): string {
  const digits = String(phone ?? "").replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  if (digits.startsWith("62")) return digits;
  return digits;
}

function normalizePhone(raw: string): string {
  return normalizePhoneForLookup(raw);
}

function buildFonnteTargets(target: string): string[] {
  const value = String(target || "").trim();
  const targets: string[] = [];

  if (!value) return targets;

  const noGus = value.replace("@g.us", "");
  const noWhatsappNet = value.replace("@s.whatsapp.net", "").replace("@c.us", "");

  if (value.includes("@g.us")) {
    targets.push(value);
    targets.push(noGus);
    targets.push(`${noGus}@g.us`);
  } else {
    targets.push(value);
    targets.push(noWhatsappNet.replace(/[^\d]/g, ""));
  }

  return [...new Set(targets.filter(Boolean))];
}


const groupIdCache = new Map<string, string>();

function buildPossibleGroupTargets(groupId: string): string[] {
  const raw = String(groupId || "").trim();

  const clean = raw
    .replace("@g.us", "")
    .replace(/[^\d-]/g, "");

  const candidates = [
    raw,
    clean,
    `${clean}@g.us`,
  ];

  return [...new Set(candidates.filter(Boolean))];
}

function extractLid(body: any): string | null {
  const lid =
    body?.memberlid ||
    body?.senderlid ||
    body?.data?.memberlid ||
    body?.data?.senderlid ||
    null;

  if (!lid) return null;

  return String(lid).trim();
}

function isGroupJid(raw: string): boolean {
  return /@g\.us$/i.test(raw.trim());
}

function normalizeSenderLikeValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (isGroupJid(trimmed)) {
    const beforeAt = trimmed.split("@")[0] ?? "";
    const participantInGroup = beforeAt.split("-")[0] ?? "";
    return normalizePhone(participantInGroup);
  }

  if (/@s\.whatsapp\.net$/i.test(trimmed) || /@c\.us$/i.test(trimmed)) {
    return normalizePhone(trimmed.split("@")[0] ?? "");
  }

  return normalizePhone(trimmed);
}

function extractRawGroupId(body: WebhookBody): string {
  const candidates = [
    body.group,
    body.group_id,
    body.groupId,
    body.chat,
    body.chat_id,
    body.chatId,
    body.from,
    isGroupJid(String(body.sender ?? "")) ? body.sender : "",
    body.data?.group,
    body.data?.group_id,
    body.data?.groupId,
    body.data?.chat,
    body.data?.chat_id,
    body.data?.chatId,
    body.data?.from,
    isGroupJid(String(body.data?.sender ?? "")) ? body.data?.sender : "",
  ].map((v) => String(v ?? "").trim()).filter(Boolean);

  return candidates.find((raw) => isGroupJid(raw)) ?? "";
}

function extractRawParticipant(body: WebhookBody): string {
  const candidates = [
    body.member,
    body.memberlid,
    body.participant,
    body.author,
    body.memberNumber,
    body.phone,
    body.number,
    body.pushNameNumber,
    !isGroupJid(String(body.sender ?? "")) ? body.sender : "",
    body.data?.member,
    body.data?.memberlid,
    body.data?.participant,
    body.data?.author,
    body.data?.memberNumber,
    body.data?.phone,
    body.data?.number,
    body.data?.pushNameNumber,
    !isGroupJid(String(body.data?.sender ?? "")) ? body.data?.sender : "",
  ].map((v) => String(v ?? "").trim()).filter(Boolean);

  return candidates[0] ?? "";
}

function extractParticipant(body: WebhookBody): string {
  return normalizeSenderLikeValue(extractRawParticipant(body));
}

function extractSenderForLookup(body: WebhookBody): string {
  const participant = extractParticipant(body);
  if (participant) return participant;

  const candidates = [
    body.sender,
    body.from,
    body.phone,
    body.number,
    body.data?.sender,
    body.data?.phone,
    body.data?.number,
  ].map((v) => String(v ?? "").trim()).filter(Boolean);

  for (const raw of candidates) {
    if (!isGroupJid(raw)) return normalizeSenderLikeValue(raw);
  }
  return "";
}

function extractSender(body: WebhookBody): string {
  return extractSenderForLookup(body);
}

function isGroupMessage(body: WebhookBody): boolean {
  const candidates = [
    body.sender,
    body.from,
    body.chat,
    body.group,
    body.group_id,
    body.chat_id,
    body.data?.sender,
    body.data?.from,
    body.data?.chat,
    body.data?.group,
    body.data?.group_id,
    body.data?.chat_id,
  ].map((v) => String(v ?? "").trim()).filter(Boolean);

  return candidates.some((raw) => isGroupJid(raw));
}

function extractChatTarget(body: WebhookBody): string {
  const groupId = extractRawGroupId(body);
  if (groupId) return groupId;

  return extractSenderForLookup(body);
}

function extractMessage(body: WebhookBody): string {
  return String(body.message ?? body.text ?? body.msg ?? body.data?.message ?? body.data?.text ?? body.data?.msg ?? "").trim();
}

function extractDevice(body: WebhookBody): string {
  const raw = String(body.device ?? body.data?.device ?? "");
  return normalizePhone(raw);
}

async function extractWaMessageId(body: WebhookBody, sender: string, message: string): Promise<string> {
  const explicitId = [body.id, body.message_id, body.msg_id, body.data?.id, body.data?.message_id, body.raw?.id]
    .find(value => (typeof value === "string" || typeof value === "number") && String(value).trim() !== "");
  if (explicitId !== undefined) return String(explicitId).trim();

  // Fonnte's LID payloads have no message ID. Use the provider's original event
  // timestamp, never the time this worker receives a retry, to derive a stable key.
  const rawTimestamp = body.timestamp ?? body.data?.timestamp;
  const timestamp = typeof rawTimestamp === "string" || typeof rawTimestamp === "number" ? Number(rawTimestamp) : NaN;
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) return "";
  const event = JSON.stringify([
    "fonnte-v1", sender, extractChatTarget(body), extractDevice(body), timestamp,
    message, body.type ?? body.data?.type ?? "", body.url ?? body.data?.url ?? "",
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(event));
  return `fonnte:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`;
}

function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}
function bold(text: string): string { return `*${text}*`; }
function italic(text: string): string { return `_${text}_`; }
function line(): string { return "━━━━━━━━━━━━━━"; }
function money(value: number): string { return bold(formatIDR(value)); }
function section(title: string): string { return `${title}\n${line()}`; }
function item(label: string, value: string): string { return `• ${label}: ${bold(value)}`; }
function successTitle(text: string): string { return `✅ ${bold(text)}`; }
function errorTitle(text: string): string { return `❌ ${bold(text)}`; }
function warningTitle(text: string): string { return `⚠️ ${bold(text)}`; }
function infoTitle(text: string): string { return `ℹ️ ${bold(text)}`; }

function formatSignedIDR(amount: number): string {
  if (amount < 0) return `Minus ${formatIDR(Math.abs(amount))}`;
  return formatIDR(amount);
}

function findBestCategoryMatch(question: string, categories: Array<Record<string, JsonValue>>): Record<string, JsonValue> | null {
  const q = normalizeText(question);
  if (!q) return null;
  const normalized = categories
    .map((c) => ({ row: c, name: normalizeText(String(c.name ?? "")) }))
    .filter((c) => c.name.length > 0);
  const exact = normalized.find((c) => c.name === q);
  if (exact) return exact.row;
  const contains = normalized.find((c) => q.includes(c.name));
  if (contains) return contains.row;
  const partial = normalized.find((c) => c.name.includes(q) || q.split(" ").some((w) => w.length >= 3 && c.name.includes(w)));
  return partial?.row ?? null;
}

function findBestAccountMatch(question: string, accounts: Array<Record<string, JsonValue>>): Record<string, JsonValue> | null {
  const q = normalizeText(question);
  if (!q) return null;
  const normalized = accounts
    .map((a) => ({ row: a, name: normalizeText(String(a.name ?? "")) }))
    .filter((a) => a.name.length > 0);
  const exact = normalized.find((a) => a.name === q);
  if (exact) return exact.row;
  const contains = normalized.find((a) => q.includes(a.name));
  if (contains) return contains.row;
  return normalized.find((a) => a.name.includes(q))?.row ?? null;
}

function formatHistoryDate(date: string): string {
  const [year, month, day] = String(date).split("-");
  if (!year || !month || !day) return String(date || "-");
  return `${day}/${month}`;
}

const HISTORY_MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const HISTORY_MONTH_NAME_MAP = HISTORY_MONTH_NAMES.reduce<Record<string, number>>((acc, name, index) => {
  acc[name.toLowerCase()] = index + 1;
  return acc;
}, {});

function buildHistoryMonthPeriod(
  year: number,
  month: number,
  remainingText: string,
): { startDate: string; endDate: string; label: string; remainingText: string } | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return null;
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  const label = `${HISTORY_MONTH_NAMES[month - 1]} ${year}`;
  return { startDate, endDate, label, remainingText: normalizeText(remainingText) };
}

function parseHistoryMonthPeriod(input: string): { startDate: string; endDate: string; label: string; remainingText: string } | null {
  const rawInput = String(input ?? "");
  const text = normalizeText(rawInput);
  if (!text) return null;

  const todayParts = getTodayJakarta().split("-").map(Number);
  const currentYear = todayParts[0];
  const currentMonth = todayParts[1];

  const relativeMatch = text.match(/\bbulan\s+(ini|lalu|depan)\b/);
  if (relativeMatch) {
    const offset = relativeMatch[1] === "lalu" ? -1 : relativeMatch[1] === "depan" ? 1 : 0;
    const ref = new Date(Date.UTC(currentYear, currentMonth - 1 + offset, 1));
    const period = buildHistoryMonthPeriod(
      ref.getUTCFullYear(),
      ref.getUTCMonth() + 1,
      text.replace(relativeMatch[0], " ").trim(),
    );
    if (period) {
      console.log("[HISTORY MONTH PERIOD]", {
        rawInput,
        startDate: period.startDate,
        endDate: period.endDate,
        label: period.label,
        remainingText: period.remainingText,
      });
    }
    return period;
  }

  const numericSlashMatch = text.match(/\b(0?[1-9]|1[0-2])\/(\d{4})\b/);
  if (numericSlashMatch) {
    const period = buildHistoryMonthPeriod(
      Number(numericSlashMatch[2]),
      Number(numericSlashMatch[1]),
      text.replace(numericSlashMatch[0], " ").trim(),
    );
    if (period) {
      console.log("[HISTORY MONTH PERIOD]", {
        rawInput,
        startDate: period.startDate,
        endDate: period.endDate,
        label: period.label,
        remainingText: period.remainingText,
      });
    }
    return period;
  }

  const numericDashMatch = text.match(/\b(\d{4})-(0?[1-9]|1[0-2])\b/);
  if (numericDashMatch) {
    const period = buildHistoryMonthPeriod(
      Number(numericDashMatch[1]),
      Number(numericDashMatch[2]),
      text.replace(numericDashMatch[0], " ").trim(),
    );
    if (period) {
      console.log("[HISTORY MONTH PERIOD]", {
        rawInput,
        startDate: period.startDate,
        endDate: period.endDate,
        label: period.label,
        remainingText: period.remainingText,
      });
    }
    return period;
  }

  for (const [monthName, month] of Object.entries(HISTORY_MONTH_NAME_MAP)) {
    const dailyDateWithMonthNamePattern = new RegExp(`\\b\\d{1,2}\\s+${monthName}\\b`);
    if (dailyDateWithMonthNamePattern.test(text)) continue;
    const monthPattern = new RegExp(`\\b${monthName}\\b`);
    if (!monthPattern.test(text)) continue;
    const period = buildHistoryMonthPeriod(
      currentYear,
      month,
      text.replace(monthPattern, " ").trim(),
    );
    if (period) {
      console.log("[HISTORY MONTH PERIOD]", {
        rawInput,
        startDate: period.startDate,
        endDate: period.endDate,
        label: period.label,
        remainingText: period.remainingText,
      });
    }
    return period;
  }

  return null;
}

function normalizeHistorySpecificDateRange(
  rawInput: string,
  parsedRange: { startDate: string | null; endDate: string | null; label: string | null; remainingText: string },
): { startDate: string | null; endDate: string | null; label: string | null; remainingText: string } {
  if (!parsedRange.startDate || !parsedRange.endDate) return parsedRange;
  const input = normalizeText(rawInput);
  const hasSpecificDailyDate = /(\b\d{1,2}\/\d{1,2}\b|\b\d{1,2}-\d{1,2}\b|\b\d{1,2}\s+[a-z]+\b)/.test(input);
  if (!hasSpecificDailyDate) return parsedRange;
  return { ...parsedRange, endDate: parsedRange.startDate };
}

function formatShortDate(date: string): string {
  const [_year, month, day] = String(date).split("-");
  if (!month || !day) return String(date || "-");
  return `${day}/${month}`;
}

function getLast30DaysDateRange(): { startDate: string; endDate: string; dates: string[] } {
  const endDate = getTodayJakarta();
  const [year, month, day] = endDate.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, day));
  start.setUTCDate(start.getUTCDate() - 29);

  const dates: string[] = [];
  for (let i = 0; i < 30; i++) {
    const current = new Date(start);
    current.setUTCDate(start.getUTCDate() + i);
    const y = String(current.getUTCFullYear());
    const m = String(current.getUTCMonth() + 1).padStart(2, "0");
    const d = String(current.getUTCDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${d}`);
  }

  return { startDate: dates[0] ?? endDate, endDate, dates };
}

async function getDailyExpenseReport(userId: string): Promise<DailyExpenseReport> {
  const { startDate, endDate, dates } = getLast30DaysDateRange();
  let query = supabase
    .from("transactions")
    .select("amount,date")
    .eq("user_id", userId)
    .eq("type", "expense")
    .gte("date", startDate)
    .lte("date", endDate);
  query = (await applyTransactionNotDeleted(query)).query;
  const { data, error } = await query;
  if (error) throw error;

  const dailyTotals = new Map(dates.map((date) => [date, 0]));
  for (const row of (data ?? []) as Array<Record<string, JsonValue>>) {
    const date = String(row.date ?? "");
    if (!dailyTotals.has(date)) continue;
    dailyTotals.set(date, (dailyTotals.get(date) ?? 0) + Number(row.amount ?? 0));
  }

  const days = dates.map((date) => ({ date, total: dailyTotals.get(date) ?? 0 }));
  const total = days.reduce((sum, day) => sum + day.total, 0);
  const average = days.length > 0 ? total / days.length : 0;
  const firstDay = days[0] ?? { date: endDate, total: 0 };
  const max = days.reduce((currentMax, day) => day.total > currentMax.total ? day : currentMax, firstDay);
  const min = days.reduce((currentMin, day) => day.total < currentMin.total ? day : currentMin, firstDay);

  console.log("[DAILY EXPENSE REPORT]", {
    startDate,
    endDate,
    total,
    average,
    max,
  });

  return { startDate, endDate, days, total, average, max, min };
}

function buildDailyExpenseMessage(report: DailyExpenseReport): string {
  const dailyLines = report.days
    .slice(0, 30)
    .map((day) => `${formatShortDate(day.date)}: ${money(day.total)}`);

  return [
    "📆 *Pengeluaran Harian*",
    "_30 hari terakhir_",
    "",
    line(),
    ...dailyLines,
    "",
    line(),
    `💸 Total: ${money(report.total)}`,
    `📊 Rata-rata/hari: ${money(Math.round(report.average))}`,
    `🔥 Tertinggi: ${money(report.max.total)} pada *${formatShortDate(report.max.date)}*`,
    `✅ Terendah: ${money(report.min.total)} pada *${formatShortDate(report.min.date)}*`,
  ].join("\n");
}

function getDateRangeDates(startDate: string, endDate: string): string[] {
  const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
  const [endYear, endMonth, endDay] = endDate.split("-").map(Number);
  const start = new Date(Date.UTC(startYear, startMonth - 1, startDay));
  const end = new Date(Date.UTC(endYear, endMonth - 1, endDay));
  const dates: string[] = [];
  for (const current = new Date(start); current <= end; current.setUTCDate(current.getUTCDate() + 1)) {
    dates.push(`${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, "0")}-${String(current.getUTCDate()).padStart(2, "0")}`);
  }
  return dates;
}

function parseCategoryDailyReportCommand(normalized: string): { categoryInput: string; startDate: string; endDate: string; periodLabel: string } | null {
  if (!normalized.startsWith("harian ")) return null;
  const rawInput = normalized.replace(/^harian\s+/, "").trim();
  if (!rawInput) return null;
  const parsedMonth = parseHistoryMonthPeriod(rawInput);
  if (parsedMonth) {
    const categoryInput = parsedMonth.remainingText.trim();
    if (!categoryInput) return null;
    return {
      categoryInput,
      startDate: parsedMonth.startDate,
      endDate: parsedMonth.endDate,
      periodLabel: parsedMonth.label,
    };
  }

  const { startDate, endDate } = getLast30DaysDateRange();
  return { categoryInput: rawInput, startDate, endDate, periodLabel: "30 Hari Terakhir" };
}

async function getCategoryDailyReport(userId: string, query: CategoryDailyReportQuery): Promise<CategoryDailyReport> {
  const dates = getDateRangeDates(query.startDate, query.endDate);
  let txQuery = supabase
    .from("transactions")
    .select("id,amount,date")
    .eq("user_id", userId)
    .eq("type", "expense")
    .eq("category_id", query.categoryId)
    .gte("date", query.startDate)
    .lte("date", query.endDate);
  txQuery = (await applyTransactionNotDeleted(txQuery)).query;
  const { data, error } = await txQuery;
  if (error) throw error;

  const dailyMap = new Map(dates.map((date) => [date, { date, total: 0, transactionCount: 0 } as CategoryDailyReportDay]));
  for (const row of (data ?? []) as Array<Record<string, JsonValue>>) {
    const date = String(row.date ?? "");
    const day = dailyMap.get(date);
    if (!day) continue;
    day.total += Number(row.amount ?? 0);
    day.transactionCount += 1;
  }

  const days = dates.map((date) => dailyMap.get(date) ?? { date, total: 0, transactionCount: 0 });
  const totalExpense = days.reduce((sum, day) => sum + day.total, 0);
  const totalTransactions = days.reduce((sum, day) => sum + day.transactionCount, 0);
  const totalDays = days.length;
  const averagePerDay = totalDays > 0 ? totalExpense / totalDays : 0;
  const activeDays = days.filter((day) => day.total > 0).length;
  const topDays = [...days].sort((a, b) => b.total - a.total || a.date.localeCompare(b.date)).slice(0, 3);

  console.log("[CATEGORY DAILY REPORT]", {
    categoryName: query.categoryName,
    startDate: query.startDate,
    endDate: query.endDate,
    totalExpense,
    totalTransactions,
  });

  return { ...query, days, totalExpense, averagePerDay, activeDays, totalDays, totalTransactions, topDays };
}

function buildCategoryDailyReportMessage(report: CategoryDailyReport, page = 1): string {
  const totalPages = Math.max(1, Math.ceil(report.days.length / report.pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const newestFirstDays = [...report.days].reverse();
  const visibleDays = newestFirstDays.slice((safePage - 1) * report.pageSize, safePage * report.pageSize);
  const mostExpensiveDay = report.topDays[0] ?? { date: report.endDate, total: 0, transactionCount: 0 };
  const lines = [
    `📊 *Harian Kategori: ${report.categoryName}*`,
    italic(report.periodLabel),
    "",
    line(),
    `💰 Total: ${money(report.totalExpense)}`,
    `📈 Rata-rata/Hari: ${money(Math.round(report.averagePerDay))}`,
    "🔥 Hari Terboros:",
    `*${formatShortDate(mostExpensiveDay.date)} — ${formatIDR(mostExpensiveDay.total)}*`,
    "",
    "📅 Hari Aktif:",
    `*${report.activeDays} dari ${report.totalDays} hari*`,
    "",
    "🏆 Top 3 Hari Terboros",
    "",
    ...report.topDays.map((day, index) => `${index + 1}. ${formatShortDate(day.date)} - ${formatIDR(day.total)}`),
    "",
    line(),
    "",
    ...visibleDays.map((day) => `${formatShortDate(day.date)} • ${formatIDR(day.total)}`),
    "",
    line(),
    "📊 Total Transaksi:",
    `*${report.totalTransactions} transaksi*`,
  ];

  if (totalPages > 1) {
    lines.push("", `Halaman: *${safePage} dari ${totalPages}*`, "Navigasi: *next*, *prev*, atau *page 2*");
  }

  return lines.join("\n");
}

async function buildCategoryDailyReportReply(
  userId: string,
  query: CategoryDailyReportQuery,
  page: number,
): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const report = await getCategoryDailyReport(userId, query);
  const totalPages = Math.max(1, Math.ceil(report.days.length / report.pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    reply: buildCategoryDailyReportMessage(report, safePage),
    parsedLog: {
      command: "category_daily_report",
      page: safePage,
      totalPages,
      pageSize: report.pageSize,
      categoryDailyQuery: query,
      categoryName: report.categoryName,
      startDate: report.startDate,
      endDate: report.endDate,
      totalExpense: report.totalExpense,
      totalTransactions: report.totalTransactions,
    },
  };
}

async function handleCategoryDailyReportCommand(userId: string, normalized: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> } | null> {
  const parsed = parseCategoryDailyReportCommand(normalized);
  if (!parsed) return null;
  const category = await findCategory(userId, parsed.categoryInput);
  if (!category || String(category.type ?? "").toLowerCase() !== "expense") {
    return {
      reply: `⚠️ Kategori expense tidak ditemukan: *${parsed.categoryInput}*`,
      parsedLog: { command: "category_daily_report_failed", reason: "category_not_found", categoryName: parsed.categoryInput },
    };
  }
  return await buildCategoryDailyReportReply(userId, {
    categoryId: category.id,
    categoryName: category.name,
    startDate: parsed.startDate,
    endDate: parsed.endDate,
    periodLabel: parsed.periodLabel,
    pageSize: 30,
  }, 1);
}

async function getHistoryByAccount(
  userId: string,
  accountId: string,
  limit = 10,
): Promise<Array<Record<string, JsonValue>>> {
  const { data, error } = await supabase
    .from("transactions")
    .select("id,title,amount,type,date,category_id,account_id,to_account_id")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .eq("account_id", accountId)
    .order("inserted_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as Array<Record<string, JsonValue>>;
}

async function getHistoryByDateRange(
  userId: string,
  startDate: string | null,
  endDate: string | null,
  opts: { categoryId?: string; accountId?: string; page?: number; pageSize?: number } = {},
): Promise<HistoryPageResult> {
  const pageSize = Math.max(1, Number(opts.pageSize ?? 10));
  const page = Math.max(1, Number(opts.page ?? 1));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  let query = supabase.from("transactions")
    .select("id,title,amount,type,date,category_id,account_id,to_account_id,inserted_at", { count: "exact" })
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("inserted_at", { ascending: false })
    .range(from, to);
  if (startDate && endDate) {
    query = query.gte("date", startDate).lte("date", endDate);
  }
  if (opts.categoryId) query = query.eq("category_id", opts.categoryId);
  if (opts.accountId) query = query.eq("account_id", opts.accountId);
  const { data, error, count } = await query;
  if (error) throw error;
  const totalCount = count ?? 0;
  const totalPages = Math.ceil(totalCount / pageSize);
  return { transactions: (data ?? []) as Array<Record<string, JsonValue>>, totalCount, totalPages, page, pageSize };
}

async function getHistoryByTitle(
  userId: string,
  keyword: string,
  startDate: string | null,
  endDate: string | null,
  page = 1,
  pageSize = 10,
): Promise<HistoryPageResult> {
  console.log("[HISTORY TITLE SEARCH]", {
    keyword,
    startDate,
    endDate,
  });
  const safePageSize = Math.max(1, Number(pageSize));
  const safePage = Math.max(1, Number(page));
  const from = (safePage - 1) * safePageSize;
  const to = from + safePageSize - 1;
  let query = supabase.from("transactions")
    .select("id,title,amount,type,date,category_id,account_id,to_account_id,inserted_at", { count: "exact" })
    .eq("user_id", userId)
    .is("deleted_at", null)
    .ilike("title", `%${keyword}%`)
    .order("inserted_at", { ascending: false })
    .range(from, to);
  if (startDate && endDate) {
    query = query.gte("date", startDate).lte("date", endDate);
  }
  const { data, error, count } = await query;
  if (error) throw error;
  const totalCount = count ?? 0;
  const totalPages = Math.ceil(totalCount / safePageSize);
  return { transactions: (data ?? []) as Array<Record<string, JsonValue>>, totalCount, totalPages, page: safePage, pageSize: safePageSize };
}

async function detectHistoryEntity(userId: string, raw: string): Promise<{ entityType: "category" | "account" | null; entityName: string | null; categoryId?: string; accountId?: string }> {
  const text = normalizeText(raw);
  if (!text) return { entityType: null, entityName: null };
  const acc = await findAccount(userId, text);
  if (acc) return { entityType: "account", entityName: acc.name, accountId: acc.id };
  const cat = await findCategory(userId, text);
  if (cat) return { entityType: "category", entityName: cat.name, categoryId: cat.id };
  return { entityType: null, entityName: null };
}


function buildHistoryMessage(
  header: string,
  transactions: Array<Record<string, JsonValue>>,
  categoryMap: Map<string, string>,
  accountMap: Map<string, string>,
  meta: { page: number; totalPages: number; totalCount: number; pageSize: number; periodLabel?: string | null },
): { reply: string; displayedTransactions: JsonValue[] } {
  const displayedTransactions: JsonValue[] = [];
  const lines = transactions.slice(0, meta.pageSize).map((tx, i) => {
    const no = i + 1;
    const type = String(tx.type ?? "expense");
    const amount = Number(tx.amount ?? 0);
    const txId = String(tx.id ?? "");
    const txDate = String(tx.date ?? "");
    const formattedDate = formatHistoryDate(txDate);
    const categoryName = categoryMap.get(String(tx.category_id ?? "")) ?? "-";
    const accountName = accountMap.get(String(tx.account_id ?? "")) ?? "-";
    const title = String(tx.title ?? "-");
    const toAccountName = accountMap.get(String(tx.to_account_id ?? "")) ?? "-";
    displayedTransactions.push({
      no,
      id: txId,
      title,
      amount,
      type,
      date: txDate,
      categoryName,
      accountName,
      toAccountName,
    });
    if (type === "transfer") {
      return `${no}. *${formattedDate}*\n   Transfer ${accountName} → ${toAccountName} — ${title}\n   ↔ *${formatIDR(amount)}* • *${accountName} → ${toAccountName}*`;
    }
    const sign = type === "income" ? "+" : "-";
    return `${no}. *${formattedDate}*\n   ${categoryName} — ${title}\n   ${sign} *${formatIDR(amount)}* • *${accountName}*`;
  });

  const infoLines = [
    "📊 *Info Data*",
    `• Menampilkan: *${displayedTransactions.length} data*`,
    `• Total Data: *${meta.totalCount} data*`,
    `• Halaman: *${meta.page} dari ${meta.totalPages}*`,
  ];
  const pageLabel = meta.totalPages > 0 ? meta.totalPages : 1;
  const subLabel = meta.periodLabel
    ? `_${meta.periodLabel} — Page ${meta.page}/${pageLabel}_`
    : `_Page ${meta.page}/${pageLabel}_`;

  return {
    reply: [
      header,
      subLabel,
      "",
      line(),
      ...infoLines,
      "",
      line(),
      "",
      lines.join("\n\n"),
      "",
      line(),
      "Navigasi:",
      "• *next*",
      "• *prev*",
      `• *page ${Math.min(meta.page + 1, meta.totalPages)}*`,
      "",
      "Ketik:",
      "• *hapus 1*",
      "• *hapus 1,2,3* — hapus beberapa nomor dari daftar ini",
      "• *edit 1 01/06*",
      "• *edit kategori 1 makan*",
    ].join("\n"),
    displayedTransactions,
  };
}

async function getHistoryDisplayMaps(
  transactions: Array<Record<string, JsonValue>>,
): Promise<{ categoryMap: Map<string, string>; accountMap: Map<string, string> }> {
  const categoryIds = [...new Set(transactions.map((tx) => String(tx.category_id ?? "")).filter(Boolean))];
  const accountIds = [...new Set(
    transactions
      .flatMap((tx) => [String(tx.account_id ?? ""), String(tx.to_account_id ?? "")])
      .filter(Boolean),
  )];

  const categoryMap = new Map<string, string>();
  const accountMap = new Map<string, string>();

  if (categoryIds.length > 0) {
    const { data: categoryRows } = await supabase.from("categories").select("id,name").in("id", categoryIds);
    for (const row of (categoryRows ?? []) as Array<Record<string, JsonValue>>) {
      categoryMap.set(String(row.id), String(row.name));
    }
  }

  if (accountIds.length > 0) {
    const { data: accountRows } = await supabase.from("accounts").select("id,name").in("id", accountIds);
    for (const row of (accountRows ?? []) as Array<Record<string, JsonValue>>) {
      accountMap.set(String(row.id), String(row.name));
    }
  }

  return { categoryMap, accountMap };
}

function buildHistoryHeader(historyQuery: HistoryQuery): string {
  if (historyQuery.filterType === "title" && historyQuery.filterValue) return `📚 *History Judul: ${historyQuery.filterValue}*`;
  if (historyQuery.entityType === "account" && historyQuery.entityName) return `📚 *History Akun: ${historyQuery.entityName}*`;
  if (historyQuery.entityType === "category" && historyQuery.entityName) return `📚 *History Kategori: ${historyQuery.entityName}*`;
  const dateLabel = historyQuery.startDate && historyQuery.endDate
    ? `${formatHistoryDate(historyQuery.startDate)} - ${formatHistoryDate(historyQuery.endDate)}`
    : "";
  return `📚 *History ${dateLabel ? dateLabel : "Transaksi"}*`;
}

async function getHistoryPage(userId: string, historyQuery: HistoryQuery, page: number, pageSize: number): Promise<HistoryPageResult> {
  if (historyQuery.filterType === "title" && historyQuery.filterValue) {
    return await getHistoryByTitle(userId, historyQuery.filterValue, historyQuery.startDate ?? null, historyQuery.endDate ?? null, page, pageSize);
  }
  return await getHistoryByDateRange(userId, historyQuery.startDate ?? null, historyQuery.endDate ?? null, {
    categoryId: historyQuery.categoryId ?? undefined,
    accountId: historyQuery.accountId ?? undefined,
    page,
    pageSize,
  });
}

async function buildHistoryPageReply(
  userId: string,
  historyQuery: HistoryQuery,
  page: number,
  pageSize: number,
): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const result = await getHistoryPage(userId, historyQuery, page, pageSize);
  const effectiveHistoryQuery: HistoryQuery = { ...historyQuery, page: result.page, pageSize: result.pageSize };
  const header = buildHistoryHeader(effectiveHistoryQuery);
  console.log("[HISTORY PAGINATION]", {
    page: result.page,
    totalPages: result.totalPages,
    totalCount: result.totalCount,
    pageSize: result.pageSize,
  });

  if (result.totalCount === 0) {
    const emptyReply = effectiveHistoryQuery.entityType === "category" && effectiveHistoryQuery.entityName && effectiveHistoryQuery.periodLabel
      ? [
        header,
        `_${effectiveHistoryQuery.periodLabel}_`,
        "",
        line(),
        "ℹ️ Tidak ada transaksi untuk kategori ini.",
      ].join("\n")
      : historyQuery.filterType === "title" && historyQuery.filterValue
        ? `ℹ️ *Data Kosong*\n\nTidak ada history dengan judul:\n*${historyQuery.filterValue}*`
        : "📚 Tidak ada history transaksi.";
    console.log("[HISTORY SNAPSHOT SAVED]", {
      filterType: effectiveHistoryQuery.filterType,
      filterValue: effectiveHistoryQuery.filterValue ?? effectiveHistoryQuery.entityName ?? null,
      page: result.page,
      count: 0,
    });
    return {
      reply: emptyReply,
      parsedLog: {
        command: "history_list",
        page: result.page,
        totalItems: result.totalCount,
        totalPages: result.totalPages,
        filterType: effectiveHistoryQuery.filterType,
        filterValue: effectiveHistoryQuery.filterValue ?? effectiveHistoryQuery.entityName ?? null,
        totalCount: result.totalCount,
        pageSize: result.pageSize,
        historyQuery: effectiveHistoryQuery,
        displayedTransactions: [],
      },
    };
  }

  const { categoryMap, accountMap } = await getHistoryDisplayMaps(result.transactions);
  const { reply, displayedTransactions } = buildHistoryMessage(header, result.transactions, categoryMap, accountMap, {
    ...result,
    periodLabel: effectiveHistoryQuery.periodLabel ?? null,
  });
  console.log("[HISTORY DISPLAYED TRANSACTIONS]", {
    count: displayedTransactions.length,
    ids: displayedTransactions.map((x) => (x as Record<string, JsonValue>).id),
  });
  console.log("[HISTORY SNAPSHOT SAVED]", {
    filterType: effectiveHistoryQuery.filterType,
    filterValue: effectiveHistoryQuery.filterValue ?? effectiveHistoryQuery.entityName ?? null,
    page: result.page,
    count: displayedTransactions.length,
  });
  return {
    reply,
    parsedLog: {
      command: "history_list",
      page: result.page,
      totalItems: result.totalCount,
      totalPages: result.totalPages,
      filterType: effectiveHistoryQuery.filterType,
      filterValue: effectiveHistoryQuery.filterValue ?? effectiveHistoryQuery.entityName ?? null,
      totalCount: result.totalCount,
      pageSize: result.pageSize,
      historyQuery: effectiveHistoryQuery,
      displayedTransactions,
    },
  };
}

function parseAmount(raw: string): number {
  const input = String(raw ?? "").trim();
  const suffixMatch = input.match(/(\d+(?:[.,]\d+)?)\s*(rb|rbu|ribu|k|jt|juta|m)\b/i);

  if (suffixMatch) {
    const numericValue = Number(suffixMatch[1].replace(",", "."));
    const suffix = suffixMatch[2].toLowerCase();
    const multiplier = ["rb", "rbu", "ribu", "k"].includes(suffix) ? 1000 : 1000000;
    const amount = Number.isFinite(numericValue) && numericValue > 0 ? Math.floor(numericValue * multiplier) : 0;
    console.log("[PARSE AMOUNT]", { input, amount });
    return amount;
  }

  const cleaned = input.replace(/[^0-9]/g, "");
  const value = Number(cleaned);
  const amount = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  console.log("[PARSE AMOUNT]", { input, amount });
  return amount;
}


const SIMPLE_CALCULATOR_PATTERN =
  /^\s*(-?\d+(?:[.,]\d+)?)\s*([+\-*/x×÷])\s*(-?\d+(?:[.,]\d+)?)(%)?\s*$/i;

type SimpleCalculatorParseResult = {
  originalInput: string;
  normalizedInput: string;
  regexMatch: boolean;
  left: number;
  operator: string;
  right: number;
  rightIsPercent: boolean;
};

function normalizeSimpleCalculatorInput(text: string): string {
  return String(text ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/x/gi, "*");
}

function parseSimpleCalculatorExpression(text: string): SimpleCalculatorParseResult | null {
  const originalInput = String(text ?? "");
  const expression = getCalculatorExpressionText(originalInput);
  const normalizedInput = normalizeSimpleCalculatorInput(expression);
  const match = normalizedInput.match(SIMPLE_CALCULATOR_PATTERN);
  if (!match) {
    console.log("[CALCULATOR PARSER FAILED]", {
      originalInput,
      normalizedInput,
      regexMatch: false,
      parser: "simple_calculator",
    });
    return null;
  }

  const left = Number(match[1].replace(",", "."));
  const operator = match[2];
  const right = Number(match[3].replace(",", "."));
  if (!Number.isFinite(left) || !Number.isFinite(right)) {
    console.log("[CALCULATOR PARSER FAILED]", {
      originalInput,
      normalizedInput,
      regexMatch: true,
      parser: "simple_calculator",
    });
    return null;
  }

  return {
    originalInput,
    normalizedInput,
    regexMatch: true,
    left,
    operator,
    right,
    rightIsPercent: match[4] === "%",
  };
}


function calculateSimpleExpressionSafe(parsed: SimpleCalculatorParseResult): number {
  const percentValue = parsed.left * (parsed.right / 100);
  const right = parsed.rightIsPercent
    ? (parsed.operator === "+" || parsed.operator === "-" ? percentValue : parsed.right / 100)
    : parsed.right;

  if (parsed.operator === "+") return parsed.left + right;
  if (parsed.operator === "-") return parsed.left - right;
  if (parsed.operator === "*") return parsed.left * right;
  if (parsed.operator === "/") {
    if (right === 0) throw new Error("DIVISION_BY_ZERO");
    return parsed.left / right;
  }

  throw new Error("INVALID_OPERATOR");
}

type CalculatorToken = { type: "number"; value: number } | { type: "operator" | "paren"; value: string };

function getCalculatorExpressionText(text: string): string {
  return String(text ?? "").trim().replace(/^(calc|hitung)\s+/i, "").trim();
}

function containsDateOnlyPattern(text: string): boolean {
  const raw = String(text ?? "").trim();
  if (!raw) return false;

  const datePattern = /\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/g;
  let hasDate = false;
  const withoutDates = raw.replace(datePattern, (match, dayText, monthText) => {
    const day = Number(dayText);
    const month = Number(monthText);
    if (Number.isInteger(day) && day >= 1 && day <= 31 && Number.isInteger(month) && month >= 1 && month <= 12) {
      hasDate = true;
      return " ";
    }
    return match;
  });
  if (!hasDate) return false;

  return !/[+*x×/:]/i.test(withoutDates) && !/(^|\s)-(?!\s*$)/.test(withoutDates);
}

function isCalculatorExpression(text: string): boolean {
  const raw = String(text ?? "").trim();
  if (!raw) return false;
  if (parseSimpleCalculatorExpression(raw)) return true;
  if (/^(calc|hitung)(\s+|$)/i.test(raw)) return true;

  const nominalAmountPattern = /\d+(?:[.,]\d+)?\s*(?:rb|rbu|ribu|k|jt|juta|m)\b/gi;
  const withoutNominalAmounts = raw.replace(nominalAmountPattern, "1");
  if (/[a-zA-Z]{2,}/.test(withoutNominalAmounts)) return false;
  if (containsDateOnlyPattern(raw)) return false;
  if (!/[+\-*x×/:÷]/i.test(raw)) return false;

  const normalizedAmounts = raw.replace(nominalAmountPattern, "1");
  return /^[0-9%\s+\-*x×/:÷().,]+$/i.test(normalizedAmounts);
}

function normalizeNumberToken(token: string): string {
  const input = String(token ?? "").toLowerCase().trim();
  if (!input) return input;

  if (/^\d{1,3}([.,]\d{3})+$/.test(input)) {
    return input.replace(/[.,]/g, "");
  }

  if (/^\d+(?:[.,]\d+)?\s*(?:rb|rbu|ribu|k|jt|juta|m)\b$/i.test(input)) {
    const amount = parseAmount(input);
    return amount > 0 ? String(amount) : input;
  }

  if (/^\d+(?:[.,]\d+)*$/.test(input)) {
    return input.replace(/\d{1,3}([.,]\d{3})+/g, (match) => match.replace(/[.,]/g, ""));
  }

  return input;
}

function normalizeCalculatorExpression(text: string): string | null {
  const expression = getCalculatorExpressionText(text);
  if (!expression) return null;

  const normalizedNumbers = expression.replace(/\d+(?:[.,]\d+)*(?:\s*(?:rb|rbu|ribu|k|jt|juta|m)\b)?/gi, (match) => {
    return normalizeNumberToken(match);
  });

  const normalizedOperators = normalizedNumbers
    .replace(/[x×]/gi, "*")
    .replace(/[÷:]/g, "/");

  if (!/^[0-9+\-*/().\s]+$/.test(normalizedOperators)) return null;
  if (!/[+\-*/]/.test(normalizedOperators)) return null;
  return normalizedOperators.replace(/\s+/g, " ").trim();
}

function tokenizeCalculatorExpression(expression: string): CalculatorToken[] | null {
  const compact = expression.replace(/\s+/g, "");
  const matches = compact.match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!matches || matches.join("") !== compact) return null;
  return matches.map((token) => {
    if (/^\d+(?:\.\d+)?$/.test(token)) return { type: "number", value: Number(token) };
    return { type: token === "(" || token === ")" ? "paren" : "operator", value: token };
  });
}

function calculateExpressionSafe(expression: string): number | null {
  const tokens = tokenizeCalculatorExpression(expression);
  if (!tokens) return null;
  let index = 0;

  const peek = () => tokens[index];
  const consume = () => tokens[index++];

  const parseFactor = (): number | null => {
    const token = peek();
    if (!token) return null;

    if (token.type === "operator" && (token.value === "+" || token.value === "-")) {
      consume();
      const value = parseFactor();
      if (value === null) return null;
      return token.value === "-" ? -value : value;
    }

    if (token.type === "number") {
      consume();
      return Number.isFinite(token.value) ? token.value : null;
    }

    if (token.type === "paren" && token.value === "(") {
      consume();
      const value = parseExpression();
      const close = consume();
      if (value === null || !close || close.type !== "paren" || close.value !== ")") return null;
      return value;
    }

    return null;
  };

  const parseTerm = (): number | null => {
    let value = parseFactor();
    if (value === null) return null;

    while (peek()?.type === "operator" && (peek()?.value === "*" || peek()?.value === "/")) {
      const operator = consume().value;
      const right = parseFactor();
      if (right === null) return null;
      if (operator === "/") {
        if (right === 0) throw new Error("DIVISION_BY_ZERO");
        value /= right;
      } else {
        value *= right;
      }
    }

    return value;
  };

  function parseExpression(): number | null {
    let value = parseTerm();
    if (value === null) return null;

    while (peek()?.type === "operator" && (peek()?.value === "+" || peek()?.value === "-")) {
      const operator = consume().value;
      const right = parseTerm();
      if (right === null) return null;
      value = operator === "+" ? value + right : value - right;
    }

    return value;
  }

  const result = parseExpression();
  if (result === null || index !== tokens.length || !Number.isFinite(result)) return null;
  return result;
}

function buildCalculatorReply(expression: string, result: number): string {
  return [
    "🧮 *Kalkulator HematWoi*",
    "",
    line(),
    getCalculatorExpressionText(expression),
    `= *${formatIDR(result)}*`,
  ].join("\n");
}


const CALCULATOR_RESET_COMMANDS = new Set(["c", "clear", "reset"]);

function parseCalculatorSessionOperation(text: string): { operator: string; operand: number; displayOperand: string; expression: string } | null {
  const raw = getCalculatorExpressionText(text);
  const match = raw.match(/^([+\-*x×/÷])\s*(.+)$/i);
  if (!match) return null;

  const operator = match[1].replace(/[x×]/i, "*").replace(/÷/g, "/");
  const operandText = match[2].trim();
  const operandExpression = normalizeCalculatorExpression(operandText);
  const normalizedOperand = operandExpression ?? normalizeNumberToken(operandText);
  if (!/^\d+(?:\.\d+)?$/.test(normalizedOperand)) return null;

  const operand = Number(normalizedOperand);
  if (!Number.isFinite(operand)) return null;

  return {
    operator,
    operand,
    displayOperand: getCalculatorExpressionText(match[2]),
    expression: raw,
  };
}

function formatCalculatorNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(8)));
}

function buildCalculatorSessionReply(displayExpression: string, result: number): string {
  return [
    "🧮 *Kalkulator HematWoi*",
    "",
    line(),
    displayExpression,
    `= *${formatIDR(result)}*`,
  ].join("\n");
}

function buildCalculatorMissingSessionReply(): string {
  return [
    "⚠️ *Belum Ada Hasil Kalkulator*",
    "",
    "Contoh:",
    "",
    "828+39",
    "",
    "Lalu:",
    "",
    "+20",
  ].join("\n");
}

function buildCalculatorResetReply(): string {
  return "🧹 *Kalkulator Direset*";
}

function buildCalculatorLastResultReply(result: number): string {
  return ["🧮 *Hasil Terakhir*", "", `*${formatIDR(result)}*`].join("\n");
}

function buildCalculatorSessionLog(input: { result: number; expression: string; contextKey: string }): Record<string, JsonValue> {
  return {
    command: "calculator_session",
    result: input.result,
    expression: input.expression,
    contextKey: input.contextKey,
  };
}

async function getLastCalculatorSession(userId: string, contextKey: string): Promise<{ result: number; expression: string } | null> {
  const { data: logs, error } = await supabase
    .from("whatsapp_message_logs")
    .select("created_at,parsed")
    .eq("user_id", userId)
    .eq("phone", contextKey)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;

  for (const log of logs ?? []) {
    const parsed = (log.parsed ?? null) as Record<string, JsonValue> | null;
    if (parsed?.command === "calculator_session_reset") return null;
    if (parsed?.command !== "calculator_session") continue;
    const result = Number(parsed.result);
    if (Number.isFinite(result)) return { result, expression: String(parsed.expression ?? "") };
  }

  return null;
}

function buildCalculatorInvalidReply(): string {
  return [
    "⚠️ *Format Hitungan Tidak Valid*",
    "",
    "Contoh:",
    "• 20rb + 15rb",
    "• 100rb - 25rb",
    "• 50rb x 3",
    "• 1jt / 4",
  ].join("\n");
}

function parseOptionalDateToken(raw: string): string | null {
  const match = raw.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  const now = new Date();
  const jakartaNow = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const year = jakartaNow.getFullYear();
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function isDateToken(token: string): boolean {
  return /^\d{1,2}\/\d{1,2}$/.test(token.trim());
}

function parseCustomDateToken(token: string): string | null {
  const match = token.trim().match(/^(\d{1,2})\/(\d{1,2})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(day) || !Number.isInteger(month)) return null;
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  const now = new Date();
  const jakartaNow = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const year = jakartaNow.getFullYear();
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== (month - 1) ||
    candidate.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getTodayJakarta(): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" });
  return fmt.format(now);
}

function formatDashboardNoteUpdatedAt(value: string | null | undefined): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("day")}/${part("month")}/${part("year")} ${part("hour")}:${part("minute")}`;
}

function getMonthStart(date = new Date()): string {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" });
  const ym = fmt.format(date);
  return `${ym}-01`;
}

function getNextMonthStart(date = new Date()): string {
  const jakarta = new Date(date.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const next = new Date(jakarta.getFullYear(), jakarta.getMonth() + 1, 1);
  const y = String(next.getFullYear());
  const m = String(next.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

function getWeekStartJakarta(date = new Date()): string {
  const jakarta = new Date(date.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const day = jakarta.getDay();
  const offset = day === 0 ? 6 : day - 1;
  jakarta.setDate(jakarta.getDate() - offset);
  const y = String(jakarta.getFullYear());
  const m = String(jakarta.getMonth() + 1).padStart(2, "0");
  const d = String(jakarta.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getNextWeekStartJakarta(date = new Date()): string {
  const weekStart = new Date(`${getWeekStartJakarta(date)}T00:00:00+07:00`);
  weekStart.setDate(weekStart.getDate() + 7);
  const y = String(weekStart.getFullYear());
  const m = String(weekStart.getMonth() + 1).padStart(2, "0");
  const d = String(weekStart.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getWeekEndJakarta(date = new Date()): string {
  const weekEnd = new Date(`${getWeekStartJakarta(date)}T00:00:00+07:00`);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const y = String(weekEnd.getFullYear());
  const m = String(weekEnd.getMonth() + 1).padStart(2, "0");
  const d = String(weekEnd.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildDateRange(period: "today" | "yesterday" | "this_week" | "last_week" | "this_month" | "last_month"): { startDate: string; endDate: string; label: string } {
  if (period === "today") {
    const startDate = getTodayJakarta();
    const next = new Date(`${startDate}T00:00:00+07:00`);
    next.setDate(next.getDate() + 1);
    const endDate = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
    return { startDate, endDate, label: "hari ini" };
  }
  if (period === "yesterday") {
    const today = new Date(`${getTodayJakarta()}T00:00:00+07:00`);
    today.setDate(today.getDate() - 1);
    const startDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const endRef = new Date(`${startDate}T00:00:00+07:00`);
    endRef.setDate(endRef.getDate() + 1);
    const endDate = `${endRef.getFullYear()}-${String(endRef.getMonth() + 1).padStart(2, "0")}-${String(endRef.getDate()).padStart(2, "0")}`;
    return { startDate, endDate, label: "kemarin" };
  }
  if (period === "this_week") {
    const p = getWeekRangeJakarta();
    return { startDate: p.start, endDate: p.end, label: "minggu ini" };
  }
  if (period === "last_week") {
    const thisWeek = new Date(`${getWeekStartJakarta()}T00:00:00+07:00`);
    thisWeek.setDate(thisWeek.getDate() - 7);
    const startDate = `${thisWeek.getFullYear()}-${String(thisWeek.getMonth() + 1).padStart(2, "0")}-${String(thisWeek.getDate()).padStart(2, "0")}`;
    const endRef = new Date(`${startDate}T00:00:00+07:00`);
    endRef.setDate(endRef.getDate() + 7);
    const endDate = `${endRef.getFullYear()}-${String(endRef.getMonth() + 1).padStart(2, "0")}-${String(endRef.getDate()).padStart(2, "0")}`;
    return { startDate, endDate, label: "minggu lalu" };
  }
  if (period === "last_month") {
    const p = getPreviousMonthRangeJakarta();
    return { startDate: p.start, endDate: p.end, label: "bulan lalu" };
  }
  const p = getMonthRangeJakarta();
  return { startDate: p.start, endDate: p.end, label: "bulan ini" };
}

function parseNaturalDateRange(rawInput: string): { startDate: string | null; endDate: string | null; label: string | null; remainingText: string } {
  const input = normalizeText(rawInput);
  if (!input) return { startDate: null, endDate: null, label: null, remainingText: "" };
  const monthMap: Record<string, string> = {
    januari: "01", februari: "02", maret: "03", april: "04", mei: "05", juni: "06",
    juli: "07", agustus: "08", september: "09", oktober: "10", november: "11", desember: "12",
  };
  const toIsoDate = (dayRaw: string, monthRaw: string): string | null => {
    const day = Number(dayRaw);
    const month = Number(monthRaw);
    if (!Number.isInteger(day) || !Number.isInteger(month) || day < 1 || day > 31 || month < 1 || month > 12) return null;
    const year = Number(getTodayJakarta().split("-")[0]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== (month - 1) || dt.getUTCDate() !== day) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };
  const parseSingleDate = (text: string): string | null => {
    const slash = text.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (slash) return toIsoDate(slash[1], slash[2]);
    const dash = text.match(/^(\d{1,2})-(\d{1,2})$/);
    if (dash) return toIsoDate(dash[1], dash[2]);
    const monthName = text.match(/^(\d{1,2})\s+([a-z]+)$/);
    if (monthName) {
      const m = monthMap[monthName[2]];
      return m ? toIsoDate(monthName[1], m) : null;
    }
    return null;
  };

  const rangeMatch = input.match(/(.+?)\s*-\s*(.+)/);
  if (rangeMatch) {
    const d1 = parseSingleDate(rangeMatch[1].trim());
    const d2 = parseSingleDate(rangeMatch[2].trim());
    if (d1 && d2) {
      const [startDate, endRaw] = d1 <= d2 ? [d1, d2] : [d2, d1];
      const endRef = new Date(`${endRaw}T00:00:00+07:00`);
      endRef.setDate(endRef.getDate() + 1);
      const endDate = `${endRef.getFullYear()}-${String(endRef.getMonth() + 1).padStart(2, "0")}-${String(endRef.getDate()).padStart(2, "0")}`;
      return { startDate, endDate, label: `${formatHistoryDate(startDate)} - ${formatHistoryDate(endRaw)}`, remainingText: "" };
    }
  }
  const keywordRanges = [
    { pattern: /\bhari ini\b/, value: buildDateRange("today") },
    { pattern: /\bkemarin\b/, value: buildDateRange("yesterday") },
    { pattern: /\bminggu ini\b|\bpekan ini\b/, value: buildDateRange("this_week") },
    { pattern: /\bminggu lalu\b|\bpekan lalu\b/, value: buildDateRange("last_week") },
    { pattern: /\bbulan ini\b/, value: buildDateRange("this_month") },
    { pattern: /\bbulan lalu\b/, value: buildDateRange("last_month") },
  ];
  for (const item of keywordRanges) {
    if (item.pattern.test(input)) {
      return { ...item.value, remainingText: input.replace(item.pattern, "").trim() };
    }
  }
  const singleDateMatch = input.match(/(\d{1,2}\/\d{1,2}|\d{1,2}-\d{1,2}|\d{1,2}\s+[a-z]+)/);
  if (singleDateMatch) {
    const iso = parseSingleDate(singleDateMatch[1].trim());
    if (iso) {
      const endRef = new Date(`${iso}T00:00:00+07:00`);
      endRef.setDate(endRef.getDate() + 1);
      const endDate = `${endRef.getFullYear()}-${String(endRef.getMonth() + 1).padStart(2, "0")}-${String(endRef.getDate()).padStart(2, "0")}`;
      return { startDate: iso, endDate, label: formatHistoryDate(iso), remainingText: input.replace(singleDateMatch[1], "").trim() };
    }
  }
  return { startDate: null, endDate: null, label: null, remainingText: input };
}

type SmartSearchIntent =
  | "LAST_TRANSACTION"
  | "ACCOUNT_USAGE"
  | "FREQUENCY"
  | "LARGEST_TRANSACTION"
  | "TOTAL_BY_KEYWORD"
  | "CATEGORY_PERIOD";

function parseSearchPeriod(question: string): { startDate: string; endDate: string; label: string } {
  const text = normalizeText(question);
  const today = getTodayJakarta();
  const buildLastNDays = (days: number, label: string) => {
    const end = new Date(`${today}T00:00:00+07:00`);
    const start = new Date(end);
    start.setDate(start.getDate() - (days - 1));
    return {
      startDate: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`,
      endDate: today,
      label,
    };
  };
  if (/\b3 bulan terakhir\b/.test(text)) {
    const end = new Date(`${today}T00:00:00+07:00`);
    const start = new Date(end);
    start.setMonth(start.getMonth() - 3);
    start.setDate(start.getDate() + 1);
    return { startDate: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`, endDate: today, label: "3 bulan terakhir" };
  }
  if (/\b7 hari terakhir\b/.test(text)) return buildLastNDays(7, "7 hari terakhir");
  if (/\b30 hari terakhir\b/.test(text)) return buildLastNDays(30, "30 hari terakhir");
  if (/\bhari ini\b/.test(text)) return buildDateRange("today");
  if (/\bkemarin\b/.test(text)) return buildDateRange("yesterday");
  if (/\bminggu ini\b/.test(text)) return buildDateRange("this_week");
  if (/\bminggu lalu\b/.test(text)) return buildDateRange("last_week");
  if (/\bbulan lalu\b/.test(text)) return buildDateRange("last_month");
  return buildDateRange("this_month");
}

function detectSmartSearchIntent(question: string): SmartSearchIntent | null {
  const text = normalizeText(question);
  if (/(kapan terakhir|terakhir beli|terakhir transaksi|terakhir jajan)/.test(text)) return "LAST_TRANSACTION";
  if (/(dipakai buat apa|dipakai untuk apa|akun .+ buat apa)/.test(text)) return "ACCOUNT_USAGE";
  if (/(berapa kali|seberapa sering|frekuensi)/.test(text)) return "FREQUENCY";
  if (/(transaksi terbesar|pengeluaran terbesar|paling besar)/.test(text)) return "LARGEST_TRANSACTION";
  // \b agar follow-up ambigu "totalnya" tidak tertangkap Smart Search.
  if (/\b(total|pengeluaran|beli)\b/.test(text)) return "TOTAL_BY_KEYWORD";
  return null;
}

function extractSearchKeyword(question: string): string {
  return normalizeText(question)
    .replace(/\b(kapan|terakhir|beli|transaksi|berapa kali|seberapa sering|frekuensi|dipakai|buat|untuk|apa|akun|total|pengeluaran|terbesar|paling besar|hari ini|kemarin|minggu ini|minggu lalu|bulan ini|bulan lalu|3 bulan terakhir|7 hari terakhir|30 hari terakhir)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Sinonim item yang judul transaksinya sering beda dari kata user,
// mis. tanya "bensin" tapi judulnya "pertalite". Daftar tetap internal,
// bukan input user, aman dipakai di filter or().
const TITLE_SYNONYMS: Record<string, string[]> = {
  bensin: ["bensin", "bbm", "pertalite", "pertamax", "solar", "dexlite", "pertamina dex"],
  bbm: ["bensin", "bbm", "pertalite", "pertamax", "solar", "dexlite", "pertamina dex"],
};
function titleKeywordVariants(keyword: string): string[] {
  const k = keyword.toLowerCase().trim();
  return TITLE_SYNONYMS[k] ?? [k];
}

async function findLastTransactionByKeyword(userId: string, keyword: string, categoryId?: string | null): Promise<Record<string, JsonValue> | null> {
  let q = supabase.from("transactions").select("id,date,title,amount,category_id,account_id").eq("user_id", userId).eq("type", "expense");
  q = (await applyTransactionNotDeleted(q)).query;
  const variants = titleKeywordVariants(keyword).filter(Boolean);
  if (categoryId && variants.length > 0) {
    q = q.or(`category_id.eq.${categoryId},${variants.map((v) => `title.ilike.%${v}%`).join(",")}`);
  } else if (categoryId) {
    q = q.eq("category_id", categoryId);
  } else if (variants.length > 0) {
    q = q.or(variants.map((v) => `title.ilike.%${v}%`).join(","));
  }
  const { data, error } = await q.order("date", { ascending: false }).order("inserted_at", { ascending: false }).limit(1);
  if (error) throw error;
  return (((data ?? [])[0] as Record<string, JsonValue>) ?? null);
}
async function getTotalByKeyword(userId: string, keyword: string, period: { startDate: string; endDate: string }): Promise<{ total: number; count: number }> {
  let q = supabase.from("transactions").select("title,amount").eq("user_id", userId).eq("type", "expense").gte("date", period.startDate).lte("date", period.endDate);
  q = (await applyTransactionNotDeleted(q)).query;
  const { data, error } = await q;
  if (error) throw error;
  const matched = (data ?? []).filter((x) => normalizeText(String((x as Record<string, JsonValue>).title ?? "")).includes(keyword));
  return { total: matched.reduce((s, r) => s + Number((r as Record<string, JsonValue>).amount ?? 0), 0), count: matched.length };
}
async function getAccountUsageByPeriod(userId: string, accountId: string, period: { startDate: string; endDate: string }): Promise<Array<{ name: string; total: number }>> {
  let q = supabase.from("transactions").select("amount,category_id").eq("user_id", userId).eq("type", "expense").eq("account_id", accountId).gte("date", period.startDate).lte("date", period.endDate);
  q = (await applyTransactionNotDeleted(q)).query;
  const { data, error } = await q;
  if (error) throw error;
  const totals = new Map<string, number>();
  for (const row of (data ?? []) as Array<Record<string, JsonValue>>) totals.set(String(row.category_id ?? ""), (totals.get(String(row.category_id ?? "")) ?? 0) + Number(row.amount ?? 0));
  const ids = [...totals.keys()].filter(Boolean);
  const { data: categories } = ids.length > 0 ? await supabase.from("categories").select("id,name").in("id", ids) : { data: [] as Record<string, JsonValue>[] };
  const cmap = new Map((categories ?? []).map((c: Record<string, JsonValue>) => [String(c.id), String(c.name)]));
  return [...totals.entries()].map(([id, total]) => ({ name: cmap.get(id) ?? "Lainnya", total })).sort((a, b) => b.total - a.total).slice(0, 5);
}
async function getCategoryExpenseByPeriod(userId: string, categoryId: string, period: { startDate: string; endDate: string }): Promise<{ total: number; count: number }> {
  let q = supabase.from("transactions").select("amount").eq("user_id", userId).eq("type", "expense").eq("category_id", categoryId).gte("date", period.startDate).lte("date", period.endDate);
  q = (await applyTransactionNotDeleted(q)).query;
  const { data, error } = await q;
  if (error) throw error;
  return { total: (data ?? []).reduce((s, r) => s + Number((r as Record<string, JsonValue>).amount ?? 0), 0), count: (data ?? []).length };
}
async function getFrequencyByKeyword(userId: string, keyword: string, period: { startDate: string; endDate: string }): Promise<{ count: number; total: number }> {
  const res = await getTotalByKeyword(userId, keyword, period);
  return { count: res.count, total: res.total };
}
async function getLargestTransactionByPeriod(userId: string, period: { startDate: string; endDate: string }): Promise<Record<string, JsonValue> | null> {
  let q = supabase.from("transactions").select("id,date,title,amount,category_id").eq("user_id", userId).eq("type", "expense").gte("date", period.startDate).lte("date", period.endDate).order("amount", { ascending: false }).limit(1);
  q = (await applyTransactionNotDeleted(q)).query;
  const { data, error } = await q;
  if (error) throw error;
  return ((data ?? [])[0] as Record<string, JsonValue>) ?? null;
}

type ReplyInput = { target: string; message: string; memberlid?: string | null; senderlid?: string | null };

// Provider kirim WhatsApp: "fonnte" (default) atau "gateway" (gateway Baileys
// sendiri via endpoint ber-token). Dibaca dari env tiap kirim agar bisa
// diganti/dirotasi tanpa redeploy. Secret tidak pernah di-log.
function waSendProvider(): string {
  return String(Deno.env.get("WA_SEND_PROVIDER") ?? "fonnte").trim().toLowerCase() || "fonnte";
}

async function sendViaGateway(target: string, message: string): Promise<boolean> {
  const url = String(Deno.env.get("WA_GATEWAY_SEND_URL") ?? "").trim();
  const token = String(Deno.env.get("WA_GATEWAY_SEND_TOKEN") ?? "").trim();
  // Normalisasi nomor tujuan sama seperti target pribadi Fonnte (62...).
  const to = normalizePhone(String(target).replace(/@s\.whatsapp\.net$/i, "").replace(/@c\.us$/i, ""));
  if (!url || !token || !to) {
    console.warn("[WA GATEWAY SEND SKIPPED]", { configured: Boolean(url && token), hasTarget: Boolean(to) });
    return false;
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ to, message }),
      signal: AbortSignal.timeout(15000),
    });
    const resultText = await response.text();
    let parsed: { ok?: boolean; error?: string } | null = null;
    try { parsed = JSON.parse(resultText); } catch (_error) { /* non-JSON */ }
    const ok = response.ok && parsed?.ok !== false;
    console.log("[WA GATEWAY RESPONSE]", { to, status: response.status, ok, error: ok ? null : (parsed?.error ?? resultText.slice(0, 200)) });
    return ok;
  } catch (error) {
    console.error("[WA GATEWAY SEND ERROR]", { to, error: error instanceof Error ? error.message : String(error) });
    return false;
  }
}

async function replyWhatsApp(input: ReplyInput): Promise<boolean> {
  const { target, message } = input;
  if (!target || !message) return false;
  if (waSendProvider() === "gateway") {
    if (target.includes("@g.us")) {
      // Gateway sendiri hanya melayani chat pribadi; grup tetap lewat Fonnte.
      console.log("[WA SEND PROVIDER]", { provider: "fonnte", reason: "group_not_supported_by_gateway", target });
    } else if (await sendViaGateway(target, message)) {
      console.log("[WA SEND PROVIDER]", { provider: "gateway", target });
      return true;
    } else {
      // Gateway gagal (network/non-200/belum pairing): fallback Fonnte agar
      // bot tidak mati selama migrasi.
      console.warn("[WA SEND PROVIDER]", { provider: "fonnte", reason: "gateway_failed_fallback", target });
    }
  }
  return await replyViaFonnte(input);
}

// Verifikasi payload gateway sendiri TANPA env secret baru: gateway
// menandatangani `${t}.${rawBody}` dengan HMAC-SHA256 memakai webhook
// secret yang hanya ada di gateway s3 + dashboard s.bydrz.app. Fungsi ini
// tidak memegang secret; ia meneruskan t+signature+rawBody ke endpoint
// verifikasi dashboard dan hanya percaya jawaban valid/tidak dari sana.
// Bila valid, balasan bot dikembalikan di body respons HTTP dan gateway
// mengirimnya sendiri lewat sesi Baileys — tanpa WA_SEND_PROVIDER dan
// tanpa Fonnte. Payload gateway tanpa tanda tangan valid ditolak, karena
// penanda gateway:"bydrz-wa" saja bisa dipalsukan siapa pun untuk
// membaca balasan data keuangan.
async function verifyGatewaySignature(req: Request, rawBody: string): Promise<boolean> {
  const header = String(req.headers.get("x-bydrz-wa-signature") ?? "");
  const match = header.match(/^t=(\d+),v1=([0-9a-f]{64})$/i);
  if (!match) return false;
  const verifyUrl = String(Deno.env.get("BYDRZ_WA_VERIFY_URL") ?? "https://s.bydrz.app/api/wa-gateway/verify-signature").trim();
  try {
    const response = await fetch(verifyUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ t: Number(match[1]), signature: match[2].toLowerCase(), rawBody }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const data = await response.json().catch(() => null);
    return data?.ok === true;
  } catch (error) {
    console.warn("[WA GATEWAY VERIFY FAILED]", { error: error instanceof Error ? error.message : String(error) });
    return false;
  }
}

async function replyViaFonnte(input: ReplyInput): Promise<boolean> {
  const { target, message, memberlid = null, senderlid = null } = input;
  if (!FONNTE_TOKEN || !target || !message) return false;
  const isGroup = target.includes("@g.us");
  const normalizedMemberLid = memberlid ? String(memberlid).trim() : "";
  const normalizedSenderLid = senderlid ? String(senderlid).trim() : "";

  const targets = isGroup
    ? buildPossibleGroupTargets(target)
    : buildFonnteTargets(target);
  let lastResult = "";

  if (isGroup) {
    console.log("[GROUP LID DEBUG]", {
      memberlid: normalizedMemberLid || null,
      senderlid: normalizedSenderLid || null,
      targets,
    });
    console.log("[GROUP TARGET TRY]", {
      originalTarget: target,
      candidates: targets,
    });
  }

  if (!FONNTE_DEVICE) {
    console.warn("[FONNTE DEVICE WARNING]", {
      message: "FONNTE_DEVICE is empty, request will continue without explicit device.",
    });
  }

  console.log("[SEND WHATSAPP]", {
    originalTarget: target,
    targets,
    isGroup,
  });

  for (const finalTarget of targets) {
    const form = new FormData();
    form.append("target", finalTarget);
    form.append("message", message);
    if (FONNTE_DEVICE) {
      form.append("device", FONNTE_DEVICE);
    }

    console.log("[FONNTE SEND CONFIG]", {
      target: finalTarget,
      device: FONNTE_DEVICE,
    });

    try {
      const response = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: { Authorization: FONNTE_TOKEN },
        body: form,
      });
      const resultText = await response.text();
      lastResult = resultText;

      console.log("[FONNTE RESPONSE]", {
        target,
        finalTarget,
        status: response.status,
        result: resultText,
      });

      let parsed: { status?: boolean } | null = null;
      try {
        parsed = JSON.parse(resultText);
      } catch (_error) {
      }

      if (response.ok && parsed?.status === true) {
        if (isGroup) {
          groupIdCache.set(target, finalTarget);
          console.log("[GROUP TARGET SUCCESS]", {
            originalTarget: target,
            successTarget: finalTarget,
          });
          console.log("[GROUP TARGET CACHED]", {
            originalGroupId: target,
            finalTarget,
          });
        }
        return true;
      }
    } catch (error) {
      console.error("[FONNTE SEND ERROR]", { target, finalTarget, error });
    }
  }

  console.error("[FONNTE SEND FAILED ALL TARGETS]", {
    target,
    tried: targets,
    lastResult,
  });

  return false;
}

async function logMessage(input: {
  wa_message_id: string;
  phone: string;
  user_id: string | null;
  raw_text: string;
  parsed: Record<string, JsonValue>;
  status: "success" | "failed";
  error_message: string | null;
}): Promise<void> {
  const { error } = await supabase.from("whatsapp_message_logs").insert(input);
  if (error) throw error;
}

async function getRegisteredWaUser(phone: string): Promise<{ user_id: string; phone: string } | null> {
  const rawPhone = String(phone ?? "").trim();
  const normalizedPhone = normalizePhoneForLookup(rawPhone);
  const lookupPhones = [...new Set([rawPhone, normalizedPhone].filter(Boolean))];

  for (const lookupPhone of lookupPhones) {
    const { data, error } = await supabase
      .from("whatsapp_users")
      .select("user_id,phone")
      .eq("phone", lookupPhone)
      .maybeSingle();
    if (error) throw error;
    if (data) return data;
  }

  return null;
}

async function getWaUser(phone: string): Promise<{ user_id: string } | null> {
  return await getRegisteredWaUser(phone);
}

async function findCategory(userId: string, name: string, allowTypo = true): Promise<{ id: string; name: string; type: string } | null> {
  const { data, error } = await supabase
    .from("categories")
    .select("id,name,type")
    .eq("user_id", userId)
    .ilike("name", name.trim())
    .maybeSingle();
  if (error) throw error;
  if (data || !allowTypo) return data;
  const { data: candidates, error: candidatesError } = await supabase.from("categories").select("id,name,type").eq("user_id", userId);
  if (candidatesError) throw candidatesError;
  return matchUniqueName(name, candidates ?? []);
}

async function findPaymentCategory(userId: string, debtType: DebtType): Promise<{ id: string; name: string; type: string } | null> {
  const txType = debtType === "debt" ? "expense" : "income";
  const preferredNames = debtType === "debt" ? ["Hutang", "hutang"] : ["Piutang", "piutang"];
  const fallbackNames = ["Lainnya", "lainnya"];

  for (const name of preferredNames) {
    const { data, error } = await supabase
      .from("categories")
      .select("id,name,type")
      .eq("user_id", userId)
      .eq("type", txType)
      .ilike("name", name)
      .maybeSingle();
    if (error) throw error;
    if (data) return data;
  }

  for (const name of fallbackNames) {
    const { data, error } = await supabase
      .from("categories")
      .select("id,name,type")
      .eq("user_id", userId)
      .eq("type", txType)
      .ilike("name", name)
      .maybeSingle();
    if (error) throw error;
    if (data) return data;
  }

  return null;
}

async function hasDeletedAtColumn(table: "categories" | "transactions" | "budgets" | "debts" | "receivables"): Promise<boolean> {
  const { error } = await supabase.from(table).select("deleted_at").limit(1);
  if (!error) return true;
  const message = String(error?.message ?? "");
  if (message.toLowerCase().includes("deleted_at")) return false;
  throw error;
}

async function applyTransactionNotDeleted<T>(query: T): Promise<{ query: T }> {
  const txHasDeletedAt = await hasDeletedAtColumn("transactions");
  if (!txHasDeletedAt) return { query };
  return { query: (query as unknown as { is: (col: string, val: null) => T }).is("deleted_at", null) };
}

async function getCategoryList(userId: string): Promise<string> {
  const categoriesHasDeletedAt = await hasDeletedAtColumn("categories");
  let query = supabase.from("categories").select("name,type").eq("user_id", userId);
  if (categoriesHasDeletedAt) query = query.is("deleted_at", null);
  const { data, error } = await query;
  if (error) throw error;

  const rows = (data ?? []) as Array<Record<string, JsonValue>>;
  const expenses = rows
    .filter((c) => String(c.type ?? "").toLowerCase() === "expense")
    .map((c) => String(c.name ?? "").trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "id"));
  const incomes = rows
    .filter((c) => String(c.type ?? "").toLowerCase() === "income")
    .map((c) => String(c.name ?? "").trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "id"));

  const lines: string[] = ["🧾 Daftar Kategori", ""];
  lines.push("📤 Expense");
  lines.push(expenses.length > 0 ? expenses.map((name, i) => `${i + 1}. ${name}`).join("\n") : "-");
  lines.push("");
  lines.push("📥 Income");
  lines.push(incomes.length > 0 ? incomes.map((name, i) => `${i + 1}. ${name}`).join("\n") : "-");
  return lines.join("\n");
}

function formatCategoryName(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function invalidCategoryTypeReply(): string {
  return [
    "⚠️ *Tipe Kategori Tidak Valid*",
    "",
    "Gunakan:",
    "• income",
    "• expense",
  ].join("\n");
}

async function createCategory(userId: string, name: string, type: string): Promise<string> {
  const cleanName = name.trim();
  const cleanType = type.trim().toLowerCase();
  if (!cleanName) return "⚠️ Format tidak valid.\n\nGunakan:\ntambah kategori nama tipe";
  if (cleanType !== "income" && cleanType !== "expense") return invalidCategoryTypeReply();

  const existed = await findCategory(userId, cleanName, false);
  if (existed) return "❌ *Kategori Sudah Ada*";

  const payload: Record<string, JsonValue> = { user_id: userId, name: cleanName, type: cleanType };
  const { error } = await supabase.from("categories").insert(payload);
  if (error) throw error;
  return [
    "✅ *Kategori Berhasil Ditambahkan*",
    "",
    line(),
    `Nama: *${formatCategoryName(cleanName)}*`,
    `Tipe: *${cleanType}*`,
  ].join("\n");
}

async function updateCategory(userId: string, oldName: string, newName: string): Promise<string> {
  const oldTrim = oldName.trim();
  const newTrim = newName.trim();
  if (!oldTrim || !newTrim) return "⚠️ Format tidak valid.\n\nGunakan:\nedit kategori nama_lama nama_baru";
  const current = await findCategory(userId, oldTrim, false);
  if (!current) return "❌ *Kategori Tidak Ditemukan*";
  const duplicate = await findCategory(userId, newTrim, false);
  if (duplicate && String(duplicate.id) !== String(current.id)) return "❌ *Kategori Sudah Ada*";

  const { error } = await supabase.from("categories").update({ name: newTrim }).eq("id", current.id).eq("user_id", userId);
  if (error) throw error;
  return [
    "✏️ *Kategori Berhasil Diubah*",
    "",
    line(),
    `Sebelum: *${formatCategoryName(current.name)}*`,
    `Sesudah: *${formatCategoryName(newTrim)}*`,
  ].join("\n");
}

async function deleteCategory(userId: string, name: string): Promise<string> {
  const target = await findCategory(userId, name.trim(), false);
  if (!target) return "❌ *Kategori Tidak Ditemukan*";

  const tables: Array<"transactions" | "budgets" | "debts" | "receivables"> = ["transactions", "budgets", "debts", "receivables"];
  for (const table of tables) {
    const hasDeletedAt = await hasDeletedAtColumn(table);
    let query = supabase.from(table).select("id", { count: "exact", head: true }).eq("user_id", userId).eq("category_id", target.id);
    if (hasDeletedAt) query = query.is("deleted_at", null);
    const { count, error } = await query;
    if (error) throw error;
    if ((count ?? 0) > 0) return "❌ Kategori masih digunakan transaksi/budget.";
  }

  const categoriesHasDeletedAt = await hasDeletedAtColumn("categories");
  if (categoriesHasDeletedAt) {
    const { error } = await supabase.from("categories").update({ deleted_at: new Date().toISOString() }).eq("id", target.id).eq("user_id", userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("categories").delete().eq("id", target.id).eq("user_id", userId);
    if (error) throw error;
  }
  return [
    "🗑️ *Kategori Berhasil Dihapus*",
    "",
    line(),
    `Nama: *${formatCategoryName(target.name)}*`,
  ].join("\n");
}

type CategoryCrudAction = "create" | "edit" | "delete" | "list" | "unknown";

function detectCategoryCrudAction(normalized: string): CategoryCrudAction {
  if (normalized.startsWith("tambah kategori ") || normalized.startsWith("kategori tambah ")) return "create";
  if (normalized.startsWith("edit kategori ") || normalized.startsWith("kategori edit ")) return "edit";
  if (normalized.startsWith("hapus kategori ") || normalized.startsWith("kategori hapus ")) return "delete";
  if (normalized === "kategori" || normalized === "list kategori") return "list";
  return "unknown";
}

async function handleCategoryCrud(userId: string, rawMessage: string, normalized: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const action = detectCategoryCrudAction(normalized);
  const payload = rawMessage.trim();
  console.log("[CATEGORY CRUD]", { action, userId, payload });

  if (action === "list") {
    const reply = await getCategoryList(userId);
    return { reply, parsedLog: { command: "category_crud", action } };
  }
  if (action === "create") {
    const match = rawMessage.trim().match(/^(?:tambah\s+kategori|kategori\s+tambah)\s+(.+?)\s+(\S+)$/i);
    if (!match) return { reply: "⚠️ Format tidak valid.\n\nGunakan:\ntambah kategori nama tipe", parsedLog: { command: "category_crud", action, categoryName: null, categoryType: null } };
    const categoryName = match[1].trim();
    const categoryType = match[2].trim().toLowerCase();
    const reply = await createCategory(userId, categoryName, categoryType);
    return { reply, parsedLog: { command: "category_crud", action, categoryName, categoryType } };
  }
  if (action === "edit") {
    const parts = rawMessage.trim().split(/\s+/);
    if (parts.length < 4) return { reply: "⚠️ Format tidak valid.\n\nGunakan:\nedit kategori nama_lama nama_baru", parsedLog: { command: "category_crud", action, categoryName: null, categoryType: null } };
    const oldName = parts[2];
    const newName = parts.slice(3).join(" ");
    const reply = await updateCategory(userId, oldName, newName);
    return { reply, parsedLog: { command: "category_crud", action, categoryName: oldName, categoryType: null } };
  }
  if (action === "delete") {
    const name = rawMessage.trim().replace(/^(?:hapus\s+kategori|kategori\s+hapus)\s+/i, "").trim();
    if (!name) return { reply: "⚠️ Format tidak valid.\n\nGunakan:\nhapus kategori nama", parsedLog: { command: "category_crud", action, categoryName: null, categoryType: null } };
    const reply = await deleteCategory(userId, name);
    return { reply, parsedLog: { command: "category_crud", action, categoryName: name, categoryType: null } };
  }
  return { reply: "⚠️ Command kategori tidak valid.", parsedLog: { command: "category_crud", action, categoryName: null, categoryType: null } };
}

async function findAccount(userId: string, name: string): Promise<{ id: string; name: string; type: string } | null> {
  const { data, error } = await getAccountsBaseQuery(userId, "id,name,type")
    .ilike("name", name.trim())
    .maybeSingle();
  if (error) throw error;
  if (data) return data;
  const { data: candidates, error: candidatesError } = await getAccountsBaseQuery(userId, "id,name,type");
  if (candidatesError) throw candidatesError;
  return matchUniqueName(name, candidates ?? []);
}

function getAccountsBaseQuery<Columns extends string = "*">(userId: string, columns: Columns = "*" as Columns) {
  console.log("[ACCOUNT QUERY]", {
    userId,
  });

  return supabase
    .from("accounts")
    .select(columns)
    .eq("user_id", userId);
}


async function getRealtimeBalanceSummary(userId: string): Promise<BalanceSummary> {
  const { data, error } = await supabase.rpc("get_account_type_balances", { p_user_id: userId });
  if (error) throw new Error(`RPC_BALANCE_FAILED: ${error.message}`);
  console.log("[RPC BALANCE]", data);

  const { data: accountRows, error: accountError } = await getAccountsBaseQuery(userId, "id,name,type");
  if (accountError) throw accountError;

  const row = Array.isArray(data) ? (data[0] ?? {}) : (data ?? {});
  const cashBalance = Number((row as Record<string, JsonValue>).cash_balance ?? 0);
  const nonCashBalance = Number((row as Record<string, JsonValue>).non_cash_balance ?? 0);
  const totalBalance = Number((row as Record<string, JsonValue>).total_balance ?? cashBalance + nonCashBalance);

  const accountMap = new Map<string, { id: string; name: string; type: string; balance: number }>();
  for (const account of (accountRows ?? []) as Array<Record<string, JsonValue>>) {
    const accountId = String(account.id ?? "");
    if (!accountId) continue;
    accountMap.set(accountId, {
      id: accountId,
      name: String(account.name ?? "-"),
      type: String(account.type ?? "non_cash"),
      balance: 0,
    });
  }

  for (const item of (Array.isArray(data) ? data : [data]) as Array<Record<string, JsonValue>>) {
    const accountId = String(item.account_id ?? item.id ?? "");
    if (!accountId || !accountMap.has(accountId)) continue;
    const current = accountMap.get(accountId)!;
    accountMap.set(accountId, { ...current, balance: Number(item.balance ?? item.current_balance ?? 0) });
  }

  if (Array.isArray(data) && data.length > 1) {
    let cash = 0;
    let nonCash = 0;
    for (const item of data as Array<Record<string, JsonValue>>) {
      const type = String(item.type ?? item.account_type ?? "").toLowerCase();
      const amount = Number(item.balance ?? item.total ?? 0);
      if (type.includes("non")) nonCash += amount;
      else if (type.includes("cash")) cash += amount;
    }
    if (cash || nonCash) return { cash, nonCash, total: cash + nonCash, accounts: [...accountMap.values()] };
  }

  return { cash: cashBalance, nonCash: nonCashBalance, total: totalBalance, accounts: [...accountMap.values()] };
}

async function getRpcBalanceData(userId: string): Promise<Array<Record<string, JsonValue>>> {
  const { data, error } = await supabase.rpc("get_account_type_balances", { p_user_id: userId });
  if (error) throw new Error(`RPC_BALANCE_FAILED: ${error.message}`);
  console.log("[RPC BALANCE RAW]", data);
  if (!data) return [];
  return Array.isArray(data) ? data as Array<Record<string, JsonValue>> : [data as Record<string, JsonValue>];
}

async function buildBalanceSection(userId: string): Promise<string> {
  let balanceSection = "";
  try {
    const b = await getRealtimeBalanceSummary(userId);
    balanceSection = [
      "💰 Saldo Saat Ini",
      `Cash: ${formatIDR(b.cash)}`,
      `Non Cash: ${formatIDR(b.nonCash)}`,
      `Total: ${formatIDR(b.total)}`,
    ].join("\n");
  } catch (error) {
    console.error("[BALANCE SECTION ERROR]", error);
    balanceSection = ["💰 Saldo Saat Ini", "Gagal mengambil saldo."].join("\n");
  }

  console.log("[BALANCE SECTION BUILT]", {
    success: Boolean(balanceSection),
    source: "rpc",
  });

  return balanceSection;
}

async function buildTransactionSuccessMessage(input: {
  userId: string;
  type: "expense" | "income" | "transfer";
  categoryName?: string | null;
  title?: string | null;
  amount: number;
  accountName?: string | null;
  toAccountName?: string | null;
  date?: string | null;
  balanceSection: string;
  budgetSection?: string | null;
  warnings?: string[];
  quickCorrectionSection?: string | string[] | null;
}): Promise<string> {
  // Reporting is best effort after the write: a reporting failure must never
  // turn a successfully saved transaction into a retryable financial mutation.
  const balance = input.balanceSection || await buildBalanceSection(input.userId).catch(() => "💰 Saldo Saat Ini\n⚠️ Saldo belum dapat diambil.");
  let budget = input.budgetSection;
  if (input.type === "expense" && !budget && input.categoryName) {
    try {
      const category = await findCategory(input.userId, input.categoryName, false);
      if (category) budget = await buildTransactionBudgetSection({ userId: input.userId, categoryId: category.id, amount: input.amount, transactionDate: input.date || getTodayJakarta() });
    } catch (error) {
      console.error("[RECEIPT BUDGET ERROR]", error);
      budget = "📊 Budget\n⚠️ Informasi budget belum dapat diambil. Transaksi tetap tersimpan.";
    }
  }
  const warnings = input.warnings ?? (input.type === "expense" && input.categoryName
    ? await buildSmartWarnings({ userId: input.userId, date: input.date || getTodayJakarta(), amount: input.amount, categoryName: input.categoryName }).catch((error) => {
      console.error("[RECEIPT WARNINGS ERROR]", error);
      return [];
    }) : []);
  return detailedReceipt({ ...input, balanceSection: balance, budgetSection: budget, warnings });
}


type AiIntent = "SPENDING_TOP" | "SPENDING_CATEGORY" | "BUDGET_STATUS" | "BALANCE_SAFETY" | "SUBSCRIPTION_SUMMARY" | "DEBT_STATUS" | "GOAL_PROGRESS" | "BUY_DECISION" | "ACCOUNT_EXPENSE" | "ACCOUNT_BALANCE" | "TITLE_TOTAL" | "TRANSACTION_COUNT" | "ACCOUNT_USAGE" | "TITLE_FREQUENCY" | "TOP_CATEGORY" | "CATEGORY_FREQUENCY" | "BOROS_CHECK" | "CASHFLOW" | "UNKNOWN";
type AiSuggestionItem = { no: number; question: string };
type AiSuggestionSession = {
  id: string;
  created_at: string;
  phone?: string;
  user_id?: string;
  parsed: {
    command?: string;
    sessionId?: string;
    suggestions?: AiSuggestionItem[];
    active?: boolean;
    context?: "group" | "personal";
    chatTarget?: string;
    participant?: string;
  };
};

const AI_SUGGESTION_COMMANDS = new Set(["ai", "ai help", "ai menu", "ai contoh", "tanya ai"]);
const AI_SUGGESTION_SESSION_TTL_MS = 10 * 60 * 1000;
const AI_STATIC_SUGGESTIONS: string[] = [
  "berapa transaksi minggu ini",
  "berapa pengeluaran seabank",
  "sisa budget makan",
  "kategori paling sering",
  "merchant paling sering",
  "berapa pengeluaran hari ini",
  "berapa pengeluaran makan minggu ini",
  "akun cash sering dipakai untuk apa",
  "apakah bulan ini boros",
  "sisa budget motor",
  "berapa total es budeh bulan ini",
  "saldo seabank",
  "transaksi terakhir",
  "top kategori bulan ini",
];

function shuffleArray<T>(arr: T[]): T[] {
  const cloned = [...arr];
  for (let i = cloned.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cloned[i], cloned[j]] = [cloned[j], cloned[i]];
  }
  return cloned;
}

async function getLastAISuggestionSession(
  input: { userId: string; contextKey: string; isGroup: boolean; chatTarget: string },
): Promise<{ session: AiSuggestionSession | null; isExpired: boolean }> {
  const { data: logs, error } = await supabase
    .from("whatsapp_message_logs")
    .select("id,created_at,phone,user_id,parsed")
    .eq("user_id", input.userId)
    .eq("phone", input.contextKey)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;

  const isGroup = Boolean(input.isGroup);
  const groupTarget = String(input.chatTarget ?? "");
  const parsedLogs = (logs ?? []) as AiSuggestionSession[];
  const session = parsedLogs.find((log) => {
    if (log.parsed?.command !== "ai_suggestion" || log.parsed?.active === false) return false;
    if (isGroup) {
      return log.parsed?.context === "group" && String(log.parsed?.chatTarget ?? "") === groupTarget;
    }
    return log.parsed?.context === "personal" || !log.parsed?.context;
  }) ?? null;
  console.log("[AI SESSION SEARCH]", {
    isGroup,
    userId: input.userId,
    contextKey: input.contextKey,
    chatTarget: groupTarget,
    logsCount: logs?.length ?? 0,
    found: Boolean(session),
  });
  if (!session) return { session: null, isExpired: false };

  const isExpired = Date.now() - new Date(session.created_at).getTime() > AI_SUGGESTION_SESSION_TTL_MS;
  if (isExpired) return { session: null, isExpired: true };

  return { session, isExpired: false };
}

async function hasActiveAISuggestionSession(
  input: { userId: string; contextKey: string; isGroup: boolean; chatTarget: string },
): Promise<boolean> {
  const { session } = await getLastAISuggestionSession(input);
  return Boolean(session);
}

async function handleAISuggestionPick(
  userId: string,
  contextKey: string,
  numberText: string,
  options?: { isGroup?: boolean; chatTarget?: string; participant?: string },
): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const selectedNumber = Number(numberText);
  const { session, isExpired } = await getLastAISuggestionSession({
    userId,
    contextKey,
    isGroup: Boolean(options?.isGroup),
    chatTarget: String(options?.chatTarget ?? ""),
  });
  if (isExpired) {
    return {
      reply: ["⚠️ Sesi AI sudah habis.", "", "Ketik:", "ai"].join("\n"),
      parsedLog: { command: "ai_suggestion_pick", number: selectedNumber, question: null, session: "expired" },
    };
  }

  if (!session) {
    return {
      reply: ["⚠️ Belum ada daftar pertanyaan AI.", "", "Ketik:", "ai"].join("\n"),
      parsedLog: { command: "ai_suggestion_pick", number: selectedNumber, question: null, session: "missing" },
    };
  }

  const suggestions = Array.isArray(session.parsed?.suggestions) ? session.parsed.suggestions : [];
  const selected = suggestions.find((item) => Number(item.no) === selectedNumber);
  if (!selected) {
    return {
      reply: ["⚠️ Nomor pertanyaan tidak tersedia.", "", "Pilih nomor dari daftar AI terakhir."].join("\n"),
      parsedLog: { command: "ai_suggestion_pick", number: selectedNumber, question: null, sourceSessionId: session.parsed?.sessionId ?? null },
    };
  }

  const selectedQuestion = String(selected.question ?? "").trim();
  const ai = await handleAiQuestion(userId, selectedQuestion);
  return {
    reply: ai.reply,
    parsedLog: {
      command: "ai_suggestion_pick",
      context: options?.isGroup ? "group" : "personal",
      chatTarget: options?.isGroup ? options?.chatTarget ?? null : null,
      participant: options?.isGroup ? options?.participant ?? null : null,
      number: selectedNumber,
      question: selectedQuestion,
      sourceSessionId: session.parsed?.sessionId ?? null,
      intent: ai.intent,
      keyword: ai.keyword ?? null,
      period: ai.period ?? null,
    },
  };
}

type PeriodType = "month" | "week";

function getMonthRangeJakarta(
  date = new Date(),
): { start: string; end: string; label: string; daysInPeriod: number; daysPassed: number; daysRemaining: number } {
  const jakarta = new Date(date.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const year = jakarta.getFullYear();
  const month = jakarta.getMonth();
  const start = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const next = new Date(year, month + 1, 1);
  const end = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
  const daysInPeriod = new Date(year, month + 1, 0).getDate();
  const daysPassed = jakarta.getDate();
  const daysRemaining = Math.max(0, daysInPeriod - daysPassed);
  return { start, end, label: "bulan ini", daysInPeriod, daysPassed, daysRemaining };
}

function getWeekRangeJakarta(
  date = new Date(),
): { weekStart: string; weekEnd: string; start: string; end: string; label: string; daysInPeriod: number; daysPassed: number; daysRemaining: number } {
  const weekStart = getWeekStartJakarta(date);
  const weekEnd = getWeekEndJakarta(date);
  const nextWeekStart = getNextWeekStartJakarta(date);
  const jakarta = new Date(date.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const day = jakarta.getDay();
  const passed = day === 0 ? 7 : day;
  return { weekStart, weekEnd, start: weekStart, end: nextWeekStart, label: "minggu ini", daysInPeriod: 7, daysPassed: passed, daysRemaining: Math.max(0, 7 - passed) };
}



type TransactionSummary = {
  income: number;
  expense: number;
  net: number;
  transactionCount: number;
  topExpenseCategoryName: string;
  topExpenseCategoryAmount: number;
};

function getPreviousMonthRangeJakarta(
  date = new Date(),
): { start: string; end: string; label: string; daysInPeriod: number; daysPassed: number; daysRemaining: number } {
  const jakarta = new Date(date.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const year = jakarta.getFullYear();
  const month = jakarta.getMonth();
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 1);
  const daysInPeriod = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0).getDate();
  const start = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, "0")}-${String(startDate.getDate()).padStart(2, "0")}`;
  const end = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;
  return { start, end, label: "bulan lalu", daysInPeriod, daysPassed: daysInPeriod, daysRemaining: 0 };
}

async function getTransactionSummaryByRange(userId: string, start: string, end: string): Promise<TransactionSummary> {
  const { data: txs, error } = await supabase
    .from("transactions")
    .select("amount,type,category_id")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .gte("date", start)
    .lt("date", end);
  if (error) throw error;

  let income = 0;
  let expense = 0;
  const catMap = new Map<string, number>();

  for (const tx of (txs ?? []) as Array<Record<string, JsonValue>>) {
    const amount = Number(tx.amount ?? 0);
    const type = String(tx.type ?? "");
    if (type === "income") income += amount;
    if (type === "expense") {
      expense += amount;
      const cid = String(tx.category_id ?? "");
      if (cid) catMap.set(cid, (catMap.get(cid) ?? 0) + amount);
    }
  }

  let topExpenseCategoryName = "-";
  let topExpenseCategoryAmount = 0;
  if (catMap.size > 0) {
    const [topId, topAmount] = [...catMap.entries()].sort((a, b) => b[1] - a[1])[0];
    const { data: cat } = await supabase.from("categories").select("name").eq("id", topId).maybeSingle();
    topExpenseCategoryName = String(cat?.name ?? "-");
    topExpenseCategoryAmount = Number(topAmount ?? 0);
  }

  return {
    income,
    expense,
    net: income - expense,
    transactionCount: (txs ?? []).length,
    topExpenseCategoryName,
    topExpenseCategoryAmount,
  };
}

async function getTopExpenseCategoriesByRange(userId: string, start: string, end: string, limit = 5): Promise<Array<{ name: string; total: number }>> {
  const { data: txs, error } = await supabase
    .from("transactions")
    .select("amount,category_id")
    .eq("user_id", userId)
    .eq("type", "expense")
    .is("deleted_at", null)
    .gte("date", start)
    .lt("date", end);
  if (error) throw error;

  const map = new Map<string, number>();
  for (const tx of (txs ?? []) as Array<Record<string, JsonValue>>) {
    const cid = String(tx.category_id ?? "");
    if (!cid) continue;
    map.set(cid, (map.get(cid) ?? 0) + Number(tx.amount ?? 0));
  }

  const ids = [...map.keys()];
  const nameMap = new Map<string, string>();
  if (ids.length > 0) {
    const { data: cats } = await supabase.from("categories").select("id,name").in("id", ids);
    for (const c of (cats ?? []) as Array<Record<string, JsonValue>>) {
      nameMap.set(String(c.id), String(c.name ?? "-"));
    }
  }

  return [...map.entries()]
    .map(([id, total]) => ({ name: nameMap.get(id) ?? "-", total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

function buildQuickStatsReply(type: "weekly" | "monthly" | "top_category", summary: TransactionSummary | null, topCategories: Array<{ name: string; total: number }>, daysPassed = 0): string {
  if (type === "top_category") {
    if (topCategories.length === 0) return "🏆 *Top Kategori Bulan Ini*\n\nBelum ada pengeluaran bulan ini.";
    return [
      "🏆 *Top Kategori Bulan Ini*",
      "",
      ...topCategories.map((row, i) => `${i + 1}. ${row.name} — ${formatIDR(row.total)}`),
    ].join("\n");
  }

  if (!summary) return "⚠️ Data statistik tidak tersedia.";

  const title = type === "weekly" ? "📊 *Minggu Ini*" : "📊 *Bulan Ini*";
  const lines = [
    title,
    "",
    `Pemasukan: ${formatIDR(summary.income)}`,
    `Pengeluaran: ${formatIDR(summary.expense)}`,
    `Selisih: ${formatIDR(summary.net)}`,
    `Transaksi: ${summary.transactionCount} data`,
  ];

  if (type === "monthly") {
    const avgDaily = daysPassed > 0 ? summary.expense / daysPassed : 0;
    lines.push(`Rata-rata/hari: ${formatIDR(avgDaily)}`);
  }

  lines.push("", "Kategori terbesar:", `${summary.topExpenseCategoryName} — ${formatIDR(summary.topExpenseCategoryAmount)}`);

  if (type === "weekly") lines.push("", summary.net >= 0 ? "✅ Minggu ini masih positif." : "⚠️ Pengeluaran minggu ini lebih besar dari pemasukan.");
  return lines.join("\n");
}

function buildCashflowReply(current: TransactionSummary, previous: TransactionSummary): string {
  const change = previous.expense === 0
    ? (current.expense > 0 ? 100 : 0)
    : ((current.expense - previous.expense) / previous.expense) * 100;
  const trend = change >= 0 ? "naik" : "turun";
  return [
    "📈 *Cashflow*",
    "",
    "Bulan Ini:",
    `Pemasukan: ${formatIDR(current.income)}`,
    `Pengeluaran: ${formatIDR(current.expense)}`,
    `Selisih: ${formatIDR(current.net)}`,
    "",
    "Bulan Lalu:",
    `Pemasukan: ${formatIDR(previous.income)}`,
    `Pengeluaran: ${formatIDR(previous.expense)}`,
    `Selisih: ${formatIDR(previous.net)}`,
    "",
    `Pengeluaran ${trend}: ${Math.abs(change).toFixed(1)}%`,
  ].join("\n");
}
function extractPeriod(text: string): PeriodType {
  if (/(minggu|pekan)/i.test(text)) return "week";
  return "month";
}

function detectAiIntent(question: string): AiIntent {
  const q = normalizeText(question);
  if (/(sisa\s+budget|budget|aman|hampir habis|over budget)/.test(q)) return "BUDGET_STATUS";
  if (/(top kategori|kategori paling boros|kategori terbesar|pengeluaran terbesar kategori|kategori paling besar)/.test(q)) return "TOP_CATEGORY";
  if (/(apakah bulan ini boros|bulan ini boros|apakah saya boros|boros)/.test(q)) return "BOROS_CHECK";
  if (/(kategori paling sering|kategori yang paling sering|kategori paling banyak)/.test(q)) return "CATEGORY_FREQUENCY";
  if (/(pengeluaran|total)/.test(q) && /(kategori|category|jajan)/.test(q)) return "SPENDING_CATEGORY";
  if (/saldo/.test(q)) return "ACCOUNT_BALANCE";
  if (/(pengeluaran|total)/.test(q) && /akun/.test(q)) return "ACCOUNT_EXPENSE";
  if (/akun/.test(q) && /sering dipakai/.test(q)) return "ACCOUNT_USAGE";
  if (/(seberapa sering|berapa kali|frekuensi)/.test(q)) return "TITLE_FREQUENCY";
  if (/cashflow/.test(q)) return "CASHFLOW";
  if (/(pengeluaran|total)/.test(q)) return "TITLE_TOTAL";
  if (/(kategori|category|jajan)/.test(q)) return "SPENDING_CATEGORY";
  if (/(paling boros|pengeluaran terbesar|terbesar apa|top kategori)/.test(q)) return "SPENDING_TOP";
  if (/transaksi terakhir/.test(q)) return "UNKNOWN";
  if (/transaksi/.test(q) && /(berapa|jumlah|hitung)/.test(q)) return "TRANSACTION_COUNT";
  if (/(aman|boleh).*(beli)/.test(q) || /(beli).*(\d|rb|ribu|jt|juta)/.test(q)) return "BUY_DECISION";
  if (/(saldo).*aman|cukup sampai (akhir bulan|gajian)/.test(q)) return "BALANCE_SAFETY";
  if (/(subscription|langganan)/.test(q)) return "SUBSCRIPTION_SUMMARY";
  if (/(hutang|piutang)/.test(q)) return "DEBT_STATUS";
  if (/(goal|goals|target|progress)/.test(q)) return "GOAL_PROGRESS";
  return "UNKNOWN";
}

function detectPeriodFromQuestion(question: string): { label: string; startDate: string; endDate: string } {
  const parsed = parseNaturalDateRange(question);
  if (parsed.startDate && parsed.endDate && parsed.label) return { label: parsed.label, startDate: parsed.startDate, endDate: parsed.endDate };
  const p = buildDateRange("this_month");
  return { label: p.label, startDate: p.startDate, endDate: p.endDate };
}

async function getDynamicAISuggestions(userId: string): Promise<string[]> {
  const { data: txs, error: txError } = await supabase
    .from("transactions")
    .select("title,category_id,account_id,amount,type,date,inserted_at")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("inserted_at", { ascending: false })
    .limit(200);
  if (txError) throw txError;
  const rows = (txs ?? []) as Array<Record<string, JsonValue>>;
  if (rows.length === 0) return [];

  const categoryIds = Array.from(new Set(rows.map((r) => String(r.category_id ?? "")).filter(Boolean)));
  const accountIds = Array.from(new Set(rows.map((r) => String(r.account_id ?? "")).filter(Boolean)));
  const { data: categories } = categoryIds.length > 0 ? await supabase.from("categories").select("id,name").in("id", categoryIds) : { data: [] };
  const { data: accounts } = accountIds.length > 0 ? await supabase.from("accounts").select("id,name").in("id", accountIds) : { data: [] };

  const catMap = new Map<string, string>();
  for (const c of (categories ?? []) as Array<Record<string, JsonValue>>) catMap.set(String(c.id ?? ""), String(c.name ?? "").trim());
  const accMap = new Map<string, string>();
  for (const a of (accounts ?? []) as Array<Record<string, JsonValue>>) accMap.set(String(a.id ?? ""), String(a.name ?? "").trim());

  const categoryCount = new Map<string, number>();
  const accountCount = new Map<string, number>();
  const titleCount = new Map<string, number>();
  for (const tx of rows) {
    const catName = catMap.get(String(tx.category_id ?? ""));
    const accountName = accMap.get(String(tx.account_id ?? ""));
    const title = String(tx.title ?? "").trim().toLowerCase();
    if (catName) categoryCount.set(catName, (categoryCount.get(catName) ?? 0) + 1);
    if (accountName) accountCount.set(accountName, (accountCount.get(accountName) ?? 0) + 1);
    if (title && title.length >= 3) titleCount.set(title, (titleCount.get(title) ?? 0) + 1);
  }

  const topCategories = [...categoryCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name);
  const topAccounts = [...accountCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name);
  const topTitles = [...titleCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name);

  const out: string[] = [];
  for (const category of topCategories) {
    out.push(`berapa pengeluaran ${category} bulan ini`, `sisa budget ${category}?`, `apakah budget ${category} aman?`, `berapa pengeluaran ${category} minggu ini`);
  }
  for (const account of topAccounts) {
    out.push(`pengeluaran ${account} minggu ini berapa?`, `pengeluaran ${account} bulan ini berapa?`, `saldo ${account} berapa?`, `akun ${account} sering dipakai untuk apa?`);
  }
  for (const title of topTitles) {
    out.push(`berapa total ${title} bulan ini?`, `seberapa sering saya transaksi ${title}?`, `berapa pengeluaran ${title} minggu ini?`);
  }
  return out;
}

async function getRandomAISuggestions(userId: string, count = 10): Promise<AiSuggestionItem[]> {
  const dynamic = await getDynamicAISuggestions(userId);
  const uniquePool = Array.from(new Set([...AI_STATIC_SUGGESTIONS, ...dynamic].map((q) => q.trim()).filter(Boolean)))
    .filter((q) => detectAiIntent(q) !== "UNKNOWN");
  return shuffleArray(uniquePool).slice(0, count).map((question, idx) => ({ no: idx + 1, question }));
}

function buildAISuggestionMessage(suggestions: AiSuggestionItem[]): string {
  const lines = suggestions.map((s) => `${s.no}. ${s.question.charAt(0).toUpperCase()}${s.question.slice(1)}${/[?!.]$/.test(s.question) ? "" : "?"}`);
  return [
    "🤖 *AI Finance Assistant*",
    "_Pilih pertanyaan atau ketik bebas._",
    "",
    line(),
    ...lines,
    "",
    line(),
    `Balas angka: ${bold("1")}`,
    "",
    "Atau tanya langsung:",
    italic("ai pengeluaran cash minggu ini"),
  ].join("\n");
}

function extractAmountFromText(text: string): number {
  const q = normalizeText(text);
  const m = q.match(/(\d+[\d.,]*)\s*(rb|ribu|jt|juta|k)?/i);
  if (!m) return 0;
  const base = Number(m[1].replace(/[^\d]/g, ""));
  if (!Number.isFinite(base) || base <= 0) return 0;
  const unit = (m[2] ?? "").toLowerCase();
  if (unit === "rb" || unit === "ribu" || unit === "k") return base * 1000;
  if (unit === "jt" || unit === "juta") return base * 1000000;
  return base;
}

async function getCategoryExpenseTotal(userId: string, question: string): Promise<{ categoryName: string | null; total: number; periodLabel: string }> {
  const period = extractPeriod(question) === "week" ? getWeekRangeJakarta() : getMonthRangeJakarta();
  const { data: categories, error: catErr } = await supabase.from("categories").select("id,name").eq("user_id", userId).eq("type", "expense");
  if (catErr) throw catErr;

  const q = normalizeText(question);
  let selected: Record<string, JsonValue> | null = null;
  for (const c of (categories ?? []) as Array<Record<string, JsonValue>>) {
    const name = normalizeText(String(c.name ?? ""));
    if (name && q.includes(name)) {
      selected = c;
      break;
    }
  }
  if (!selected) return { categoryName: null, total: 0, periodLabel: period.label };

  const { data: txs, error: txErr } = await supabase
    .from("transactions")
    .select("amount")
    .eq("user_id", userId)
    .eq("type", "expense")
    .eq("category_id", String(selected.id))
    .is("deleted_at", null)
    .gte("date", period.start)
    .lt("date", period.end);
  if (txErr) throw txErr;

  const total = (txs ?? []).reduce((a, b: Record<string, JsonValue>) => a + Number(b.amount ?? 0), 0);
  return { categoryName: String(selected.name ?? "-"), total, periodLabel: period.label };
}

async function getTopExpenseCategories(userId: string): Promise<Array<{ name: string; total: number }>> {
  const period = getMonthRangeJakarta();
  const { data: txs, error } = await supabase
    .from("transactions")
    .select("amount,category_id")
    .eq("user_id", userId)
    .eq("type", "expense")
    .is("deleted_at", null)
    .gte("date", period.start)
    .lt("date", period.end);
  if (error) throw error;

  const map = new Map<string, number>();
  for (const tx of (txs ?? []) as Array<Record<string, JsonValue>>) {
    const cid = String(tx.category_id ?? "");
    if (!cid) continue;
    map.set(cid, (map.get(cid) ?? 0) + Number(tx.amount ?? 0));
  }

  const ids = [...map.keys()];
  const nameMap = new Map<string, string>();
  if (ids.length > 0) {
    const { data: cats } = await supabase.from("categories").select("id,name").in("id", ids);
    for (const c of (cats ?? []) as Array<Record<string, JsonValue>>) {
      nameMap.set(String(c.id), String(c.name));
    }
  }

  return [...map.entries()]
    .map(([id, total]) => ({ name: nameMap.get(id) ?? "-", total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 3);
}

async function getBalanceSafety(userId: string): Promise<{ total: number; avgDaily: number; safeDays: number; daysRemaining: number }> {
  const balance = await getRealtimeBalanceSummary(userId);
  const period = getMonthRangeJakarta();
  const { data: txs, error } = await supabase
    .from("transactions")
    .select("amount")
    .eq("user_id", userId)
    .eq("type", "expense")
    .is("deleted_at", null)
    .gte("date", period.start)
    .lt("date", period.end);
  if (error) throw error;
  const totalExpense = (txs ?? []).reduce((a, b: Record<string, JsonValue>) => a + Number(b.amount ?? 0), 0);
  const avgDaily = period.daysPassed > 0 ? totalExpense / period.daysPassed : 0;
  const safeDays = avgDaily > 0 ? Math.floor(balance.total / avgDaily) : 999;
  return { total: balance.total, avgDaily, safeDays, daysRemaining: period.daysRemaining };
}

async function getSubscriptionSummary(userId: string): Promise<{ monthlyCharge: number; activeNames: string[] }> {
  const period = getMonthRangeJakarta();
  const { data: subs, error: sErr } = await supabase.from("subscriptions").select("id,name,is_active,status").eq("user_id", userId);
  if (sErr) throw sErr;

  const active = (subs ?? []).filter((s: Record<string, JsonValue>) => s.is_active === true || String(s.status ?? "").toLowerCase() === "active");
  const activeIds = active.map((s: Record<string, JsonValue>) => String(s.id));
  let monthlyCharge = 0;

  if (activeIds.length > 0) {
    const { data: charges, error: cErr } = await supabase
      .from("subscription_charges")
      .select("amount,subscription_id,charge_date,date")
      .eq("user_id", userId)
      .in("subscription_id", activeIds)
      .gte("charge_date", period.start)
      .lt("charge_date", period.end);
    if (cErr) throw cErr;
    monthlyCharge = (charges ?? []).reduce((a, c: Record<string, JsonValue>) => a + Number(c.amount ?? 0), 0);
  }

  return { monthlyCharge, activeNames: active.map((s: Record<string, JsonValue>) => String(s.name ?? "-")) };
}

async function getDebtStatusSummary(userId: string): Promise<Array<{ name: string; remaining: number; type: string }>> {
  const { data: debts, error } = await supabase
    .from("debts")
    .select("*")
    .eq("user_id", userId);
  if (error) throw error;

  return (debts ?? [])
    .filter((d: Record<string, JsonValue>) => isDebtRowOpen(d))
    .map((d: Record<string, JsonValue>) => ({
      name: getDebtName(d),
      remaining: getDebtRemainingAmount(d),
      type: getDebtKind(d) || "debt",
    }));
}

async function getGoalProgress(userId: string, question: string): Promise<Array<{ name: string; target: number; current: number; percentage: number }>> {
  const { data: goals, error } = await supabase.from("goals").select("id,name,target_amount,amount_target,current_amount").eq("user_id", userId);
  if (error) throw error;

  const q = normalizeText(question);
  const filtered = (goals ?? []).filter((g: Record<string, JsonValue>) => q.includes(normalizeText(String(g.name ?? ""))) || /goals|goal|progress|target/.test(q));
  const rows = filtered.length > 0 ? filtered : (goals ?? []);
  const goalIds = rows.map((g: Record<string, JsonValue>) => String(g.id));
  const progressMap = new Map<string, number>();

  if (goalIds.length > 0) {
    const { data: entries } = await supabase.from("goal_entries").select("goal_id,amount").in("goal_id", goalIds).eq("user_id", userId);
    for (const e of (entries ?? []) as Array<Record<string, JsonValue>>) {
      progressMap.set(String(e.goal_id), (progressMap.get(String(e.goal_id)) ?? 0) + Number(e.amount ?? 0));
    }
  }

  return rows.map((g: Record<string, JsonValue>) => {
    const target = Number(g.target_amount ?? g.amount_target ?? 0);
    const current = Number(g.current_amount ?? progressMap.get(String(g.id)) ?? 0);
    return { name: String(g.name ?? "-"), target, current, percentage: target > 0 ? (current / target) * 100 : 0 };
  });
}

async function getBuyDecision(userId: string, question: string): Promise<{ amount: number; verdict: string; reason: string }> {
  const amount = extractAmountFromText(question);
  const safety = await getBalanceSafety(userId);
  const projectedNeed = safety.avgDaily * safety.daysRemaining;
  const after = safety.total - amount;
  if (amount <= 0) return { amount: 0, verdict: "hati-hati", reason: "Nominal belum terbaca" };
  if (after >= projectedNeed * 1.2) return { amount, verdict: "aman", reason: "Saldo setelah beli masih lebih dari kebutuhan sampai akhir bulan" };
  if (after >= projectedNeed) return { amount, verdict: "hati-hati", reason: "Masih cukup, tapi tipis untuk sisa bulan ini" };
  return { amount, verdict: "tidak disarankan", reason: "Berisiko mengganggu kebutuhan sampai akhir bulan" };
}

async function handleAiFinanceChat(userId: string, question: string): Promise<{ reply: string; intent: AiIntent; keyword?: string | null; period?: string }> {
  const q = normalizeText(question);
  const period = detectPeriodFromQuestion(question);
  let intent = detectAiIntent(question);
  const { data: categories } = await supabase.from("categories").select("id,name").eq("user_id", userId).eq("type", "expense");
  const balanceSummary = await getRealtimeBalanceSummary(userId);
  const categoryList = (categories ?? []) as Array<Record<string, JsonValue>>;
  const accountList = balanceSummary.accounts as Array<Record<string, JsonValue>>;
  const matchedCategory = findBestCategoryMatch(question, categoryList);
  const matchedAccount = findBestAccountMatch(question, accountList);
  const extractEntityKeyword = (text: string): string => {
    let k = text.replace(/\?/g, "");
    k = k.replace(/^.*(total|pengeluaran|transaksi|beli)\s+/i, "");
    k = k.replace(/\b(saya|untuk|dari|di|pada)\b/gi, "");
    k = k.replace(/\b(hari ini|kemarin|minggu ini|minggu lalu|bulan ini|bulan lalu)\b/gi, "");
    return k.trim();
  };
  const extractTitleKeyword = (text: string): string => {
    const cleaned = normalizeText(text).replace(/\?/g, "").trim();
    const match = cleaned.match(/(?:transaksi|beli|jajan|total)\s+(.+)$/i);
    if (!match) return "";
    return match[1]
      .replace(/\b(saya|untuk|dari|di|pada)\b/gi, "")
      .replace(/\b(hari ini|kemarin|minggu ini|minggu lalu|bulan ini|bulan lalu)\b/gi, "")
      .trim();
  };
  const titleFrequencyKeyword = /(seberapa sering|berapa kali|frekuensi)/.test(q) ? extractTitleKeyword(question) : "";
  const isTopCategoryQuestion = /(top kategori|kategori paling|kategori terbesar|pengeluaran terbesar kategori)/.test(q);
  const isBorosQuestion = /(apakah bulan ini boros|bulan ini boros|apakah saya boros|boros)/.test(q);
  const isCategoryFrequencyQuestion = /(kategori paling sering|kategori yang paling sering|kategori paling banyak)/.test(q);

  // Priority:
  // 1 BUDGET_STATUS, 2 TOP_CATEGORY, 3 BOROS_CHECK, 4 CATEGORY_FREQUENCY, 5 ACCOUNT_BALANCE,
  // 6 ACCOUNT_USAGE, 7 CATEGORY_EXPENSE, 8 ACCOUNT_EXPENSE, 9 TITLE_FREQUENCY, 10 TITLE_TOTAL,
  // 11 TRANSACTION_COUNT, 12 CASHFLOW, 13 fallback
  if (/(budget|sisa budget|aman|hampir habis|over budget)/.test(q)) intent = "BUDGET_STATUS";
  else if (isTopCategoryQuestion) intent = "TOP_CATEGORY";
  else if (isBorosQuestion) intent = "BOROS_CHECK";
  else if (isCategoryFrequencyQuestion) intent = "CATEGORY_FREQUENCY";
  else if (/saldo/.test(q)) intent = "ACCOUNT_BALANCE";
  else if (/akun/.test(q) && /sering dipakai/.test(q)) intent = "ACCOUNT_USAGE";
  else if (/(pengeluaran|total)/.test(q) && matchedCategory) intent = "SPENDING_CATEGORY";
  else if (/(pengeluaran|total)/.test(q) && matchedAccount) intent = "ACCOUNT_EXPENSE";
  else if (/(seberapa sering|berapa kali|frekuensi)/.test(q) && titleFrequencyKeyword) intent = "TITLE_FREQUENCY";
  else if (/(pengeluaran|total)/.test(q) && !isTopCategoryQuestion && !isBorosQuestion && !isCategoryFrequencyQuestion) intent = "TITLE_TOTAL";
  else if (/transaksi/.test(q) && /(berapa|jumlah|hitung)/.test(q) && !titleFrequencyKeyword) intent = "TRANSACTION_COUNT";
  else if (/cashflow/.test(q)) intent = "CASHFLOW";
  else intent = "UNKNOWN";
  const keywordForLog = intent === "TITLE_FREQUENCY" ? titleFrequencyKeyword : extractEntityKeyword(question);
  console.log("[AI ENTITY DETECT]", {
    question,
    detectedCategory: matchedCategory ? String(matchedCategory.name ?? "-") : null,
    detectedAccount: matchedAccount ? String(matchedAccount.name ?? "-") : null,
    detectedMerchant: keywordForLog || null,
    intent,
  });
  console.log("[AI INTENT]", { question, intent, keyword: keywordForLog, period: period.label });
  console.log({ command: "ai_question", question, intent, period: period.label });

  if (intent === "UNKNOWN") {
      return {
      intent,
      keyword: keywordForLog || null,
      period: period.label,
      reply: [
        "🤖 Saya belum paham pertanyaan itu.",
        "",
        "Ketik *ai* untuk melihat contoh pertanyaan.",
      ].join("\n"),
    };
  }
  if (intent === "TOP_CATEGORY") {
    const tops = await getTopExpenseCategoriesByRange(userId, period.startDate, period.endDate, 5);
    if (tops.length === 0) return { intent, period: period.label, reply: "🤖 *AI Finance Chat*\n\nBelum ada pengeluaran bulan ini." };
    const lines = tops.map((row, i) => `${i + 1}. ${row.name} — ${formatIDR(row.total)}`).join("\n");
    return { intent, period: period.label, reply: `🤖 *AI Finance Chat*\n\n🏆 Top kategori ${period.label}:\n\n${lines}` };
  }
  if (intent === "CATEGORY_FREQUENCY") {
    const { data: txs, error } = await supabase.from("transactions").select("category_id").eq("user_id", userId).eq("type", "expense").is("deleted_at", null).gte("date", period.startDate).lt("date", period.endDate);
    if (error) throw error;
    const freqMap = new Map<string, number>();
    for (const tx of (txs ?? []) as Array<Record<string, JsonValue>>) {
      const cid = String(tx.category_id ?? "");
      if (!cid) continue;
      freqMap.set(cid, (freqMap.get(cid) ?? 0) + 1);
    }
    const ids = [...freqMap.keys()];
    const { data: cats } = ids.length > 0 ? await supabase.from("categories").select("id,name").in("id", ids) : { data: [] };
    const nameMap = new Map<string, string>();
    for (const cat of (cats ?? []) as Array<Record<string, JsonValue>>) nameMap.set(String(cat.id ?? ""), String(cat.name ?? "-"));
    const lines = [...freqMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, count], i) => `${i + 1}. ${nameMap.get(id) ?? "-"} — ${count} transaksi`);
    return { intent, period: period.label, reply: `🤖 *AI Finance Chat*\n\nKategori paling sering ${period.label}:\n\n${lines.join("\n") || "Belum ada pengeluaran bulan ini."}` };
  }
  if (intent === "BOROS_CHECK") {
    const summary = await getTransactionSummaryByRange(userId, period.startDate, period.endDate);
    const monthRange = getMonthRangeJakarta();
    const daysPassed = Math.max(1, monthRange.daysPassed);
    const avgDailyExpense = summary.expense / daysPassed;
    const projectedExpense = avgDailyExpense * monthRange.daysInPeriod;
    const ratio = summary.income > 0 ? summary.expense / summary.income : null;
    let status = "✅ Bulan ini masih aman.";
    if (ratio !== null) {
      if (ratio >= 0.9) status = "⚠️ Bulan ini mulai boros.";
      else if (ratio >= 0.7) status = "⚠️ Perlu hati-hati, pengeluaran mulai tinggi.";
    } else {
      const balance = await getRealtimeBalanceSummary(userId);
      if (balance.total < projectedExpense) status = "⚠️ Bulan ini mulai boros.";
      else status = "⚠️ Income belum tercatat, tapi saldo masih relatif aman.";
    }
    const topCategorySuggestion = summary.topExpenseCategoryName && summary.topExpenseCategoryName !== "-" ? summary.topExpenseCategoryName : "kategori terbesar";
    return {
      intent,
      period: period.label,
      reply: `🤖 *AI Finance Chat*\n\n📊 Analisa ${period.label}:\n\nPemasukan: ${formatIDR(summary.income)}\nPengeluaran: ${formatIDR(summary.expense)}\nSelisih: ${formatIDR(summary.net)}\nRata-rata/hari: ${formatIDR(avgDailyExpense)}\n\nStatus:\n${status}\n\nSaran:\nCoba tekan kategori terbesar: ${topCategorySuggestion}.\nEstimasi pengeluaran sampai akhir bulan: ${formatIDR(projectedExpense)}`,
    };
  }
  if (intent === "ACCOUNT_BALANCE") {
    const rpcRows = await getRpcBalanceData(userId);
    const summaryRow = (rpcRows[0] ?? {}) as Record<string, JsonValue>;
    const hasSummaryShape = rpcRows.length > 0 && (
      "cash_balance" in summaryRow || "non_cash_balance" in summaryRow || "total_balance" in summaryRow
    );
    const detailRows = rpcRows.filter((row) => ("account_id" in row) || ("account_name" in row) || ("balance" in row));
    const rpcShape = detailRows.length > 0 ? "detail" : hasSummaryShape ? "summary" : "unknown";

    if (/saldo total|total saldo|saldo semua/.test(q)) {
      const cashBalance = Number(summaryRow.cash_balance ?? 0);
      const nonCashBalance = Number(summaryRow.non_cash_balance ?? 0);
      const totalBalance = Number(summaryRow.total_balance ?? (cashBalance + nonCashBalance));
      return { intent, keyword: null, period: period.label, reply: `🤖 *AI Finance Chat*\n\nSaldo Total:\n${formatIDR(totalBalance)}` };
    }
    if (/saldo cash/.test(q)) {
      const cashBalance = Number(summaryRow.cash_balance ?? 0);
      return { intent, keyword: "cash", period: period.label, reply: `🤖 *AI Finance Chat*\n\nSaldo Cash:\n${formatIDR(cashBalance)}` };
    }
    if (/saldo non cash|saldo noncash|saldo dana|saldo e-?wallet|saldo bank/.test(q)) {
      const nonCashBalance = Number(summaryRow.non_cash_balance ?? 0);
      return { intent, keyword: "non_cash", period: period.label, reply: `🤖 *AI Finance Chat*\n\nSaldo Non Cash:\n${formatIDR(nonCashBalance)}` };
    }
    if (!matchedAccount) return { intent: "UNKNOWN", keyword: null, period: period.label, reply: "🤖 *AI Finance Chat*\n\nAkun belum ketemu di pertanyaan kamu." };

    const accountName = String(matchedAccount.name ?? "-");
    const matchedAccountId = String(matchedAccount.id ?? "");
    const normalizedAccountName = normalizeText(accountName);
    const matchedRpc = detailRows.find((row) => {
      const rpcAccountId = String(row.account_id ?? row.id ?? "");
      const rpcAccountName = normalizeText(String(row.account_name ?? row.name ?? ""));
      return (matchedAccountId && rpcAccountId === matchedAccountId) ||
        (rpcAccountName && (rpcAccountName.includes(normalizedAccountName) || normalizedAccountName.includes(rpcAccountName)));
    });
    const foundInRpc = Boolean(matchedRpc);
    console.log("[AI BALANCE ACCOUNT]", { question, accountName, rpcShape, foundInRpc });

    if (!matchedRpc) {
      return {
        intent,
        keyword: accountName,
        period: period.label,
        reply: `🤖 *AI Finance Chat*\n\nSaldo detail akun ${accountName} belum tersedia dari RPC saldo.\n\nGunakan command:\nsaldo`,
      };
    }

    const accountBalance = Number((matchedRpc as Record<string, JsonValue>).balance ?? (matchedRpc as Record<string, JsonValue>).current_balance ?? 0);
    return { intent, keyword: accountName, period: period.label, reply: `🤖 *AI Finance Chat*\n\nSaldo ${accountName}:\n${formatSignedIDR(accountBalance)}` };
  }
  if (intent === "TRANSACTION_COUNT") {
    const { count, error } = await supabase.from("transactions").select("id", { count: "exact", head: true }).eq("user_id", userId).is("deleted_at", null).gte("date", period.startDate).lt("date", period.endDate);
    if (error) throw error;
    return { intent, keyword: null, period: period.label, reply: `🤖 *AI Finance Chat*\n\nTransaksi ${period.label}:\n${count ?? 0} data` };
  }
  if (intent === "ACCOUNT_USAGE") {
    if (!matchedAccount) return { intent: "UNKNOWN", keyword: null, period: period.label, reply: "🤖 *AI Finance Chat*\n\nAkun belum ketemu di pertanyaan kamu." };
    const { data: txs, error } = await supabase.from("transactions").select("amount,category_id").eq("user_id", userId).eq("account_id", String(matchedAccount.id)).eq("type", "expense").is("deleted_at", null).gte("date", period.startDate).lt("date", period.endDate);
    if (error) throw error;
    const totals = new Map<string, number>();
    for (const tx of (txs ?? []) as Array<Record<string, JsonValue>>) totals.set(String(tx.category_id ?? ""), (totals.get(String(tx.category_id ?? "")) ?? 0) + Number(tx.amount ?? 0));
    const ids = [...totals.keys()].filter(Boolean);
    const { data: catRows } = ids.length > 0 ? await supabase.from("categories").select("id,name").in("id", ids) : { data: [] };
    const cmap = new Map<string, string>();
    for (const c of (catRows ?? []) as Array<Record<string, JsonValue>>) cmap.set(String(c.id), String(c.name ?? "-"));
    const lines = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, total], i) => `${i + 1}. ${cmap.get(id) ?? "-"} — ${formatIDR(total)}`);
    return { intent, keyword: String(matchedAccount.name ?? "-"), period: period.label, reply: `🤖 *AI Finance Chat*\n\nAkun ${String(matchedAccount.name ?? "-")} paling sering dipakai untuk:\n\n${lines.join("\n") || "-"}` };
  }
  if (intent === "TITLE_FREQUENCY" || intent === "TITLE_TOTAL") {
    const keyword = intent === "TITLE_FREQUENCY" ? titleFrequencyKeyword : extractEntityKeyword(question);
    if (!keyword) return { intent: "UNKNOWN", keyword: null, period: period.label, reply: "🤖 *AI Finance Chat*\n\nSaya belum paham pertanyaan itu." };
    const { data: txs, error } = await supabase.from("transactions").select("amount").eq("user_id", userId).eq("type", "expense").is("deleted_at", null).ilike("title", `%${keyword}%`).gte("date", period.startDate).lt("date", period.endDate);
    if (error) throw error;
    const total = (txs ?? []).reduce((acc, it: Record<string, JsonValue>) => acc + Number(it.amount ?? 0), 0);
    const count = (txs ?? []).length;
    if (intent === "TITLE_FREQUENCY") {
      if (count === 0) return { intent, keyword, period: period.label, reply: `🤖 *AI Finance Chat*\n\nBelum ada transaksi "${keyword}" ${period.label}.` };
      const avg = count > 0 ? total / count : 0;
      return { intent, keyword, period: period.label, reply: `🤖 *AI Finance Chat*\n\nTransaksi "${keyword}" ${period.label}:\n${count} kali\nTotal: ${formatIDR(total)}\nRata-rata: ${formatIDR(avg)}` };
    }
    return { intent: "TITLE_TOTAL", keyword, period: period.label, reply: `🤖 *AI Finance Chat*\n\nTotal pengeluaran "${keyword}" ${period.label}:\n${formatIDR(total)}\nJumlah transaksi: ${count} data` };
  }
  if (intent === "ACCOUNT_EXPENSE") {
    if (!matchedAccount) return { intent: "UNKNOWN", keyword: null, period: period.label, reply: "🤖 *AI Finance Chat*\n\nAkun belum ketemu di pertanyaan kamu." };
    const { data: txs, error } = await supabase.from("transactions").select("amount").eq("user_id", userId).eq("account_id", String(matchedAccount.id)).eq("type", "expense").is("deleted_at", null).gte("date", period.startDate).lt("date", period.endDate);
    if (error) throw error;
    const total = (txs ?? []).reduce((a, b: Record<string, JsonValue>) => a + Number(b.amount ?? 0), 0);
    return { intent, keyword: String(matchedAccount.name ?? "-"), period: period.label, reply: `🤖 *AI Finance Chat*\n\nPengeluaran dari ${String(matchedAccount.name ?? "-")} ${period.label}:\n${formatIDR(total)}` };
  }

  if (intent === "CASHFLOW") {
    const current = await getTransactionSummaryByRange(userId, getMonthRangeJakarta().start, getMonthRangeJakarta().end);
    const previous = await getTransactionSummaryByRange(userId, getPreviousMonthRangeJakarta().start, getPreviousMonthRangeJakarta().end);
    return { intent, period: period.label, reply: `🤖 *AI Finance Chat*\n\n${buildCashflowReply(current, previous)}` };
  }

  if (intent === "SPENDING_CATEGORY") {
    const res = await getCategoryExpenseTotal(userId, question);
    if (!res.categoryName) {
      const keyword = extractEntityKeyword(question);
      if (matchedAccount) {
        const { data: txs } = await supabase.from("transactions").select("amount").eq("user_id", userId).eq("account_id", String(matchedAccount.id)).eq("type", "expense").is("deleted_at", null).gte("date", period.startDate).lt("date", period.endDate);
        const total = (txs ?? []).reduce((a, b: Record<string, JsonValue>) => a + Number(b.amount ?? 0), 0);
        return { intent: "ACCOUNT_EXPENSE", reply: `🤖 *AI Finance Chat*\n\nPengeluaran dari ${String(matchedAccount.name ?? "-")} ${period.label}:\n${formatIDR(total)}` };
      }
      if (keyword) {
        const { data: txs } = await supabase.from("transactions").select("amount").eq("user_id", userId).eq("type", "expense").is("deleted_at", null).ilike("title", `%${keyword}%`).gte("date", period.startDate).lt("date", period.endDate);
        const total = (txs ?? []).reduce((a, b: Record<string, JsonValue>) => a + Number(b.amount ?? 0), 0);
        return { intent: "TITLE_TOTAL", reply: `🤖 *AI Finance Chat*\n\nTotal pengeluaran "${keyword}" ${period.label}:\n${formatIDR(total)}\nJumlah transaksi: ${(txs ?? []).length} data` };
      }
      return { intent: "UNKNOWN", reply: "🤖 *AI Finance Chat*\n\nSaya belum paham pertanyaan itu." };
    }
    return { intent, reply: `🤖 *AI Finance Chat*\n\nPengeluaran *${res.categoryName}* ${res.periodLabel}: *${formatIDR(res.total)}*` };
  }

  if (intent === "BUDGET_STATUS") {
    const budgetCategory = matchedCategory ? String(matchedCategory.name ?? "").trim() : question.replace(/^.*budget\s+/i, "").replace(/(sisa|aman|tidak|berapa|apakah|\?)/gi, "").trim();
    const monthly = budgetCategory ? await getMonthlyBudgetInfo(userId, budgetCategory) : null;
    if (!monthly) return { intent, reply: "🤖 *AI Finance Chat*\n\nBudget kategori itu belum ditemukan." };
    const used = monthly.used;
    const limit = monthly.planned;
    const remaining = monthly.remaining;
    const pct = monthly.percentage;
    if (remaining < 0) {
      return { intent, reply: `🤖 *AI Finance Chat*\n\n🚨 Budget ${budgetCategory} sudah melewati limit.\n\nTerpakai:\n${formatIDR(used)} / ${formatIDR(limit)}\n\nSisa:\n${formatSignedIDR(remaining)}\nPersen: ${pct.toFixed(1)}%` };
    }
    if (pct >= 80) {
      return { intent, reply: `🤖 *AI Finance Chat*\n\n⚠️ Budget ${budgetCategory} hampir habis.\n\nTerpakai:\n${formatIDR(used)} / ${formatIDR(limit)}\n\nSisa:\n${formatIDR(remaining)}\nPersen: ${pct.toFixed(1)}%` };
    }
    return { intent, reply: `🤖 *AI Finance Chat*\n\nBudget ${budgetCategory} masih aman.\n\nTerpakai:\n${formatIDR(used)} / ${formatIDR(limit)}\n\nSisa:\n${formatIDR(remaining)}\nPersen: ${pct.toFixed(1)}%` };
  }

  if (intent === "BALANCE_SAFETY") {
    const s = await getBalanceSafety(userId);
    const status = s.safeDays >= s.daysRemaining ? "Aman" : "Perlu hemat";
    return {
      intent,
      reply: `🤖 *AI Finance Chat*\n\n${status}.\nEstimasi hari aman: *${s.safeDays} hari*\nSisa hari bulan ini: *${s.daysRemaining} hari*\nRata-rata harian: *${formatIDR(s.avgDaily)}*`,
    };
  }

  if (intent === "SUBSCRIPTION_SUMMARY") {
    const s = await getSubscriptionSummary(userId);
    const names = s.activeNames.length > 0 ? s.activeNames.map((n, i) => `${i + 1}. ${n}`).join("\n") : "-";
    return { intent, reply: `🤖 *AI Finance Chat*\n\nSubscription aktif:\n${names}\n\nTotal charge bulan ini: *${formatIDR(s.monthlyCharge)}*` };
  }

  if (intent === "DEBT_STATUS") {
    const rows = await getDebtStatusSummary(userId);
    const lines = rows.length > 0 ? rows.map((r, i) => `${i + 1}. ${r.name} (${r.type}) — ${formatIDR(r.remaining)}`).join("\n") : "Tidak ada hutang/piutang aktif.";
    return { intent, reply: `🤖 *AI Finance Chat*\n\n${lines}` };
  }

  if (intent === "GOAL_PROGRESS") {
    const rows = await getGoalProgress(userId, question);
    const lines = rows.length > 0
      ? rows.slice(0, 3).map((g, i) => `${i + 1}. ${g.name} — ${g.percentage.toFixed(1)}% (${formatIDR(g.current)} / ${formatIDR(g.target)})`).join("\n")
      : "Belum ada goals.";
    return { intent, reply: `🤖 *AI Finance Chat*\n\nProgress goals:\n${lines}` };
  }

  const b = await getBuyDecision(userId, question);
  return { intent, reply: `🤖 *AI Finance Chat*\n\n${b.verdict.toUpperCase()} untuk beli ${formatIDR(b.amount)}.\nAlasan: ${b.reason}` };
}

async function handleAiQuestion(userId: string, question: string): Promise<{ reply: string; intent: AiIntent; keyword?: string | null; period?: string }> {
  return await handleAiFinanceChat(userId, question);
}

// Budget mingguan minggu berjalan untuk konteks AI: total rencana, terpakai
// (pengeluaran kategori terkait minggu ini), dan sisa per budget.
async function getWeeklyBudgetsForContext(
  userId: string,
  weekStart: string,
  weekEndExclusive: string,
): Promise<Array<{ name: string; planned: number; used: number; remaining: number }>> {
  const { data: rows, error } = await supabase
    .from("budgets_weekly")
    .select("id,category_id,name,planned_amount")
    .eq("user_id", userId)
    .eq("week_start", weekStart);
  if (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
  const budgets = ((rows ?? []) as Array<Record<string, JsonValue>>)
    .filter((row) => Number(row.planned_amount ?? 0) > 0);
  if (budgets.length === 0) return [];

  const budgetIds = budgets.map((row) => String(row.id ?? "")).filter(Boolean);
  const { data: links, error: linkErr } = await supabase
    .from("weekly_budget_categories")
    .select("budget_weekly_id,category_id")
    .in("budget_weekly_id", budgetIds);
  if (linkErr && !isMissingTableError(linkErr)) throw linkErr;
  const linkMap = new Map<string, string[]>();
  for (const row of (!linkErr ? (links ?? []) : []) as Array<Record<string, JsonValue>>) {
    const bid = String(row.budget_weekly_id ?? "");
    const cid = String(row.category_id ?? "");
    if (bid && cid) linkMap.set(bid, [...(linkMap.get(bid) ?? []), cid]);
  }

  const categoryIdsOf = (row: Record<string, JsonValue>): string[] => {
    const direct = String(row.category_id ?? "");
    return [...new Set([...(direct ? [direct] : []), ...(linkMap.get(String(row.id ?? "")) ?? [])])];
  };
  const allCategoryIds = [...new Set(budgets.flatMap(categoryIdsOf))];

  const { data: cats } = allCategoryIds.length > 0
    ? await supabase.from("categories").select("id,name").in("id", allCategoryIds)
    : { data: [] as Array<Record<string, JsonValue>> };
  const nameMap = new Map(((cats ?? []) as Array<Record<string, JsonValue>>).map((c) => [String(c.id), String(c.name ?? "-")]));

  const { data: txs, error: txErr } = allCategoryIds.length > 0
    ? await supabase.from("transactions").select("amount,category_id")
      .eq("user_id", userId).eq("type", "expense").is("deleted_at", null)
      .gte("date", weekStart).lt("date", weekEndExclusive).in("category_id", allCategoryIds)
    : { data: [] as Array<Record<string, JsonValue>>, error: null };
  if (txErr) throw txErr;
  const usedByCategory = new Map<string, number>();
  for (const tx of (txs ?? []) as Array<Record<string, JsonValue>>) {
    const cid = String(tx.category_id ?? "");
    if (cid) usedByCategory.set(cid, (usedByCategory.get(cid) ?? 0) + Number(tx.amount ?? 0));
  }

  return budgets
    .map((row) => {
      const planned = Number(row.planned_amount ?? 0);
      const cids = categoryIdsOf(row);
      const used = cids.reduce((sum, cid) => sum + (usedByCategory.get(cid) ?? 0), 0);
      const name = cids.length > 0
        ? cids.map((cid) => nameMap.get(cid) ?? "-").join("+")
        : String(row.name ?? "Budget mingguan");
      return { name, planned, used, remaining: planned - used };
    })
    .sort((a, b) => b.planned - a.planned)
    .slice(0, 8);
}

function shiftDateString(dateStr: string, days: number): string {
  // Aritmetika tanggal murni UTC: versi lama memakai jam lokal proses,
  // sehingga di Edge Function (TZ UTC) geser +1 hari mengembalikan
  // tanggal yang sama dan -1 hari mundur dua hari — daftar per tanggal
  // macet di tanggal awal dan batas periode meleset.
  const [year, month, day] = dateStr.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return d.toISOString().slice(0, 10);
}

// Judul item ternormalisasi untuk frekuensi jajan: huruf kecil, tanpa
// angka/tanda baca, kata kerja awal dibuang supaya "beli kopi" dan "kopi"
// terhitung item yang sama.
function normalizeAiItemTitle(title: string): string {
  const words = normalizeHistoryTitle(title).words
    .filter((w) => !/^\d+$/.test(w));
  while (words.length > 1 && ["beli", "bayar", "jajan", "topup", "isi"].includes(words[0])) words.shift();
  return words.join(" ");
}

type AiItemStat = { title: string; count: number; total: number; category: string };

function aggregateAiItems(
  txs: Array<Record<string, JsonValue>>,
  categoryNames: Map<string, string>,
  limit: number,
): AiItemStat[] {
  const map = new Map<string, {
    count: number; total: number;
    variants: Map<string, number>;
    categories: Map<string, { count: number; total: number }>;
  }>();
  for (const tx of txs) {
    const rawTitle = String(tx.title ?? "").trim();
    const key = normalizeAiItemTitle(rawTitle);
    if (!key) continue;
    const amount = Number(tx.amount ?? 0);
    const entry = map.get(key) ?? { count: 0, total: 0, variants: new Map(), categories: new Map() };
    entry.count += 1;
    entry.total += amount;
    entry.variants.set(rawTitle, (entry.variants.get(rawTitle) ?? 0) + 1);
    const catName = categoryNames.get(String(tx.category_id ?? "")) ?? "-";
    const cat = entry.categories.get(catName) ?? { count: 0, total: 0 };
    cat.count += 1;
    cat.total += amount;
    entry.categories.set(catName, cat);
    map.set(key, entry);
  }
  return [...map.values()]
    .map((e) => ({
      title: [...e.variants.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "-",
      count: e.count,
      total: e.total,
      category: [...e.categories.entries()].sort((a, b) => b[1].count - a[1].count || b[1].total - a[1].total)[0]?.[0] ?? "-",
    }))
    .sort((a, b) => b.count - a.count || b.total - a.total)
    .slice(0, limit);
}

// Konteks ringkas untuk AI: frekuensi item/judul (30 hari, minggu ini,
// bulan ini), saldo, minggu ini (Senin–hari ini) dan bulan ini per kategori,
// budget mingguan/bulanan + sisa, perbandingan minggu lalu, goal aktif,
// utang/piutang, subscription. Read-only dari data user sendiri; angka
// eksplisit supaya AI menjawab langsung, bukan menyuruh user memakai
// perintah bot atau bilang data tidak tersedia.
async function buildAiFinanceContext(userId: string): Promise<string> {
  const month = getMonthRangeJakarta();
  const week = getWeekRangeJakarta();
  const today = getTodayJakarta();
  const tomorrow = shiftDateString(today, 1);
  const start30 = shiftDateString(today, -29);
  const rangeStart = month.start < start30 ? month.start : start30;
  const prevWeekStart = shiftDateString(week.weekStart, -7);
  const [balance, monthSummary, weekSummary, weekTops, prevWeekSummary, recent, monthlyBudgets, weeklyBudgets, expenseTxs, categoryRows, goals, debts, subscriptions] = await Promise.all([
    getRealtimeBalanceSummary(userId),
    getTransactionSummaryByRange(userId, month.start, month.end),
    getTransactionSummaryByRange(userId, week.weekStart, week.end),
    getTopExpenseCategoriesByRange(userId, week.weekStart, week.end, 8),
    getTransactionSummaryByRange(userId, prevWeekStart, week.weekStart),
    supabase.from("transactions").select("date,title,amount,type").eq("user_id", userId).is("deleted_at", null).order("date", { ascending: false }).limit(5),
    getMonthlyBudgetsByPeriod(userId, getBudgetPeriodRange("monthly", "current")).catch(() => []),
    getWeeklyBudgetsForContext(userId, week.weekStart, week.end).catch(() => []),
    supabase.from("transactions").select("date,title,amount,category_id")
      .eq("user_id", userId).eq("type", "expense").is("deleted_at", null)
      .gte("date", rangeStart).lt("date", tomorrow)
      .order("date", { ascending: false }).limit(3000),
    supabase.from("categories").select("id,name").eq("user_id", userId),
    getGoalProgress(userId, "goal").catch(() => []),
    getDebtStatusSummary(userId).catch(() => []),
    getSubscriptionSummary(userId).catch(() => null),
  ]);

  const categoryNames = new Map(((categoryRows.data ?? []) as Array<Record<string, JsonValue>>)
    .map((c) => [String(c.id), String(c.name ?? "-")]));
  const allExpense = ((expenseTxs.data ?? []) as Array<Record<string, JsonValue>>)
    .filter((t) => String(t.date) <= today);
  const inRange = (from: string) => allExpense.filter((t) => String(t.date) >= from);
  const txs30 = inRange(start30);
  const txsWeek = inRange(week.weekStart);
  const txsMonth = inRange(month.start);

  const itemLines = (items: AiItemStat[]) =>
    items.map((i) => `- ${i.title}: ${i.count}x, total ${formatIDR(i.total)}, kategori ${i.category}`).join("\n");
  const items30 = aggregateAiItems(txs30, categoryNames, 6);
  const itemsWeek = aggregateAiItems(txsWeek, categoryNames, 5);
  const itemsMonth = aggregateAiItems(txsMonth, categoryNames, 5);

  const total30 = txs30.reduce((sum, t) => sum + Number(t.amount ?? 0), 0);
  const avgDaily30 = total30 / 30;

  // Hari paling boros per jendela, dengan rincian kategori + item terbesar
  // hari itu dari transaksi asli, supaya AI tidak menyusun sendiri dari
  // transaksi terakhir. Tanggal transaksi sudah tanggal Asia/Jakarta;
  // nama hari dihitung dari tanggal itu langsung (tengah hari UTC agar
  // tidak bergeser karena zona waktu server).
  const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const biggestDayLine = (label: string, txs: Array<Record<string, JsonValue>>) => {
    const byDay = new Map<string, number>();
    for (const t of txs) byDay.set(String(t.date), (byDay.get(String(t.date)) ?? 0) + Number(t.amount ?? 0));
    const top = [...byDay.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1))[0];
    if (!top) return `Hari paling boros ${label}: belum ada pengeluaran tercatat ${label}.`;
    const [date, total] = top;
    const dayTxs = txs.filter((t) => String(t.date) === date);
    const catMap = new Map<string, number>();
    for (const t of dayTxs) {
      const name = categoryNames.get(String(t.category_id ?? "")) ?? "-";
      catMap.set(name, (catMap.get(name) ?? 0) + Number(t.amount ?? 0));
    }
    const cats = [...catMap.entries()].sort((a, b) => b[1] - a[1]);
    const catsShown = cats.slice(0, 8).map(([name, amount]) => `${name} ${formatIDR(amount)}`).join(", ");
    const catsRest = cats.slice(8).reduce((sum, [, amount]) => sum + amount, 0);
    const largest = [...dayTxs].sort((a, b) => Number(b.amount ?? 0) - Number(a.amount ?? 0))[0];
    const dayName = dayNames[new Date(`${date}T12:00:00Z`).getUTCDay()];
    return `Hari paling boros ${label}: ${dayName} ${date} sebesar ${formatIDR(total)}. Rincian kategori hari itu: ${catsShown}${catsRest > 0 ? `, kategori lainnya ${formatIDR(catsRest)}` : ""}. Item terbesar hari itu: ${String(largest?.title ?? "-")} ${formatIDR(Number(largest?.amount ?? 0))}.`;
  };
  const biggestDayWeekLine = biggestDayLine("minggu ini", txsWeek);
  const biggestDayMonthLine = biggestDayLine("bulan ini", txsMonth);
  const biggestDay30Line = biggestDayLine("30 hari terakhir", txs30);

  // Agregat PER KATEGORI 30 hari terakhir dari transaksi asli, supaya
  // pertanyaan seperti "paling banyak jajan kapan" / "makan paling banyak
  // kapan" dijawab dari data kategori itu sendiri, bukan disimpulkan dari
  // hari paling boros umum atau transaksi terakhir.
  const dayNameOf = (date: string) => dayNames[new Date(`${date}T12:00:00Z`).getUTCDay()];
  type AiCategoryStat = {
    name: string; total: number; count: number; monthTotal: number;
    byDay: Map<string, number>;
    largest: { title: string; amount: number; date: string } | null;
  };
  const catStats = new Map<string, AiCategoryStat>();
  for (const t of txs30) {
    const name = categoryNames.get(String(t.category_id ?? "")) ?? "-";
    const amount = Number(t.amount ?? 0);
    const date = String(t.date);
    const stat = catStats.get(name) ?? { name, total: 0, count: 0, monthTotal: 0, byDay: new Map(), largest: null };
    stat.total += amount;
    stat.count += 1;
    if (date >= month.start) stat.monthTotal += amount;
    stat.byDay.set(date, (stat.byDay.get(date) ?? 0) + amount);
    if (!stat.largest || amount > stat.largest.amount) {
      stat.largest = { title: String(t.title ?? "-"), amount, date };
    }
    catStats.set(name, stat);
  }
  const catStatsSorted = [...catStats.values()].sort((a, b) => b.total - a.total);
  const catStatsShown = catStatsSorted.slice(0, 12);
  const catStatsRest = catStatsSorted.slice(12);
  const categoryStatLines = catStatsShown.map((s) => {
    const topDay = [...s.byDay.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1))[0];
    const avg = s.count > 0 ? s.total / s.count : 0;
    return `- ${s.name}: total 30 hari ${formatIDR(s.total)}, ${s.count}x transaksi, rata-rata ${formatIDR(avg)}/transaksi, bulan ini ${formatIDR(s.monthTotal)}, hari terbesar ${topDay ? `${dayNameOf(topDay[0])} ${topDay[0]} ${formatIDR(topDay[1])}` : "-"}, transaksi terbesar ${s.largest ? `${s.largest.title} ${formatIDR(s.largest.amount)} (${s.largest.date})` : "-"}`;
  }).join("\n");

  // Top 5 hari pengeluaran terbesar 30 hari + tren total per minggu
  // (Senin–Minggu) 4 minggu terakhir termasuk minggu berjalan.
  const dayTotals30 = new Map<string, number>();
  for (const t of txs30) dayTotals30.set(String(t.date), (dayTotals30.get(String(t.date)) ?? 0) + Number(t.amount ?? 0));
  const topDays30 = [...dayTotals30.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1)).slice(0, 5);
  const topDays30Text = topDays30.map(([date, total]) => `${dayNameOf(date)} ${date} ${formatIDR(total)}`).join("; ");
  const weeklyTrend = [3, 2, 1, 0].map((back) => {
    const from = shiftDateString(week.weekStart, -7 * back);
    const to = shiftDateString(from, 7);
    const total = allExpense
      .filter((t) => String(t.date) >= from && String(t.date) < to)
      .reduce((sum, t) => sum + Number(t.amount ?? 0), 0);
    return `${back === 0 ? "minggu ini" : `${back} minggu lalu`} (mulai ${from}) ${formatIDR(total)}`;
  }).join("; ");

  const largestMonth = [...txsMonth].sort((a, b) => Number(b.amount ?? 0) - Number(a.amount ?? 0))[0];
  const largestMonthText = largestMonth
    ? `${String(largestMonth.title ?? "-")} ${formatIDR(Number(largestMonth.amount ?? 0))} pada ${String(largestMonth.date)} (kategori ${categoryNames.get(String(largestMonth.category_id ?? "")) ?? "-"})`
    : "belum ada pengeluaran bulan ini";

  // Kategori bulan ini lengkap bila jumlahnya wajar; selebihnya top 20 +
  // sisa digabung sebagai "kategori lainnya".
  const monthCatMap = new Map<string, number>();
  for (const t of txsMonth) {
    const name = categoryNames.get(String(t.category_id ?? "")) ?? "-";
    monthCatMap.set(name, (monthCatMap.get(name) ?? 0) + Number(t.amount ?? 0));
  }
  const monthCats = [...monthCatMap.entries()].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);
  const monthCatsShown = monthCats.slice(0, 20);
  const monthCatsRest = monthCats.slice(20).reduce((sum, c) => sum + c.total, 0);

  const categoryLines = (tops: Array<{ name: string; total: number }>, totalExpense: number) =>
    tops.map((t) => {
      const pct = totalExpense > 0 ? ` (${Math.round((t.total / totalExpense) * 100)}%)` : "";
      return `- ${t.name}: ${formatIDR(t.total)}${pct}`;
    }).join("\n");
  const budgetLines = (items: Array<{ name: string; planned: number; used: number; remaining: number }>) =>
    items.map((b) => `- ${b.name}: terpakai ${formatIDR(b.used)} dari ${formatIDR(b.planned)}, sisa ${formatSignedIDR(b.remaining)}`).join("\n");

  const weekDiff = weekSummary.expense - prevWeekSummary.expense;
  const weekDiffText = prevWeekSummary.expense > 0
    ? `${weekDiff >= 0 ? "naik" : "turun"} ${formatIDR(Math.abs(weekDiff))} (${Math.abs(Math.round((weekDiff / prevWeekSummary.expense) * 100))}%) dari minggu lalu`
    : "minggu lalu belum ada pengeluaran tercatat";

  const accountLines = balance.accounts.map((a) => `- ${a.name}: ${formatSignedIDR(a.balance)}`).join("\n");
  const recentLines = ((recent.data ?? []) as Array<Record<string, JsonValue>>)
    .map((t) => `- ${String(t.date)} ${String(t.title)} ${String(t.type)} ${formatIDR(Number(t.amount ?? 0))}`)
    .join("\n");

  const activeGoals = goals.filter((g) => g.target > 0 && g.percentage < 100)
    .sort((a, b) => b.percentage - a.percentage).slice(0, 5);
  const goalLines = activeGoals
    .map((g) => `- ${g.name}: terkumpul ${formatIDR(g.current)} dari target ${formatIDR(g.target)} (${Math.round(g.percentage)}%)`)
    .join("\n");

  const isReceivable = (type: string) => /piutang|receivable/.test(type.toLowerCase());
  const hutang = debts.filter((d) => !isReceivable(d.type));
  const piutang = debts.filter((d) => isReceivable(d.type));
  const debtTotal = (rows: typeof debts) => rows.reduce((sum, d) => sum + d.remaining, 0);
  const debtLines = [...debts].sort((a, b) => b.remaining - a.remaining).slice(0, 5)
    .map((d) => `- ${d.name} (${isReceivable(d.type) ? "piutang" : "hutang"}): sisa ${formatIDR(d.remaining)}`)
    .join("\n");

  const context = [
    "Instruksi menjawab: jawab langsung memakai angka di konteks ini, persis seperti tertulis, jangan mengarang rincian kategori/item yang tidak ada di konteks. Untuk pertanyaan item/jajan paling sering, gunakan data frekuensi item di bawah. Untuk pertanyaan hari paling boros tanpa menyebut jendela waktu, jawab dari jendela terluas yang tersedia (30 hari terakhir) dan sebutkan jendelanya; bila user menyebut minggu ini/bulan ini, pakai jendela itu. Rincian kategori hari paling boros ambil dari baris hari paling boros jendela yang sama, bukan dari transaksi terakhir. Untuk pertanyaan per kategori (mis. paling banyak jajan kapan, makan paling banyak kapan, kategori X habis berapa), jawab dari baris agregat per kategori 30 hari terakhir kategori itu dan sebutkan jendela 30 hari; jangan menyimpulkan dari hari paling boros umum atau transaksi terakhir. Jangan menyuruh user memakai perintah bot atau membuka laporan untuk data yang sudah ada di konteks, dan jangan bilang data tidak tersedia untuk hal yang ada di konteks. Bila data yang ditanya benar-benar kosong, katakan kosong dengan jelas. Bahasa Indonesia santai, format WhatsApp, singkat, sebut angka pentingnya. Langsung isi jawaban, jangan tulis header atau branding apa pun di awal.",
    `Tanggal hari ini: ${today} (Asia/Jakarta). Minggu ini = Senin ${week.weekStart} sampai hari ini.`,
    items30.length > 0
      ? `Item pengeluaran paling sering 30 hari terakhir (judul, frekuensi, total, kategori dominan):\n${itemLines(items30)}`
      : "Item pengeluaran paling sering 30 hari terakhir: kosong, belum ada pengeluaran tercatat 30 hari terakhir.",
    itemsWeek.length > 0 ? `Item paling sering minggu ini:\n${itemLines(itemsWeek)}` : "",
    itemsMonth.length > 0 ? `Item paling sering bulan ini:\n${itemLines(itemsMonth)}` : "",
    `Rata-rata pengeluaran 30 hari terakhir: ${formatIDR(avgDaily30)}/hari (total ${formatIDR(total30)}). Transaksi terbesar bulan ini: ${largestMonthText}.`,
    biggestDayWeekLine,
    biggestDayMonthLine,
    biggestDay30Line,
    catStatsShown.length > 0
      ? `Agregat per kategori pengeluaran 30 hari terakhir (total, frekuensi, rata-rata, total bulan ini, hari terbesar kategori itu, transaksi terbesar kategori itu):\n${categoryStatLines}${catStatsRest.length > 0 ? `\n- ${catStatsRest.length} kategori lain total ${formatIDR(catStatsRest.reduce((sum, s) => sum + s.total, 0))}` : ""}`
      : "Agregat per kategori pengeluaran 30 hari terakhir: kosong, belum ada pengeluaran tercatat 30 hari terakhir.",
    topDays30Text ? `5 hari pengeluaran terbesar 30 hari terakhir: ${topDays30Text}.` : "",
    `Tren pengeluaran per minggu 4 minggu terakhir: ${weeklyTrend}.`,
    `Saldo total: ${formatSignedIDR(balance.total)} (cash ${formatSignedIDR(balance.cash)}, non-cash ${formatSignedIDR(balance.nonCash)})`,
    accountLines ? `Saldo per akun:\n${accountLines}` : "",
    `Minggu ini: pemasukan ${formatIDR(weekSummary.income)}, pengeluaran ${formatIDR(weekSummary.expense)}, selisih ${formatSignedIDR(weekSummary.net)}, ${weekSummary.transactionCount} transaksi.`,
    weekTops.length > 0
      ? `Pengeluaran per kategori minggu ini (total ${formatIDR(weekSummary.expense)}):\n${categoryLines(weekTops, weekSummary.expense)}`
      : "Pengeluaran per kategori minggu ini: kosong, belum ada pengeluaran tercatat minggu ini.",
    `Perbandingan: pengeluaran minggu ini ${formatIDR(weekSummary.expense)} vs minggu lalu ${formatIDR(prevWeekSummary.expense)} (${weekDiffText}). Pemasukan minggu lalu ${formatIDR(prevWeekSummary.income)}.`,
    weeklyBudgets.length > 0
      ? `Budget mingguan minggu ini:\n${budgetLines(weeklyBudgets)}`
      : "Budget mingguan minggu ini: belum ada budget mingguan tercatat.",
    `Bulan ini: pemasukan ${formatIDR(monthSummary.income)}, pengeluaran ${formatIDR(monthSummary.expense)}, selisih ${formatSignedIDR(monthSummary.net)}, ${monthSummary.transactionCount} transaksi.`,
    monthCatsShown.length > 0
      ? `Pengeluaran per kategori bulan ini (total ${formatIDR(monthSummary.expense)}):\n${categoryLines(monthCatsShown, monthSummary.expense)}${monthCatsRest > 0 ? `\n- kategori lainnya: ${formatIDR(monthCatsRest)}` : ""}`
      : "Pengeluaran per kategori bulan ini: kosong, belum ada pengeluaran tercatat bulan ini.",
    monthlyBudgets.length > 0
      ? `Budget bulanan bulan ini:\n${budgetLines(monthlyBudgets.map((b) => ({ name: b.categoryNames.join("+"), planned: b.planned, used: b.used, remaining: b.remaining })))}`
      : "Budget bulanan bulan ini: belum ada budget bulanan tercatat.",
    goalLines ? `Goal aktif:\n${goalLines}` : "Goal aktif: belum ada goal aktif tercatat.",
    debts.length > 0
      ? `Utang/piutang aktif: total sisa hutang ${formatIDR(debtTotal(hutang))} (${hutang.length} catatan), total piutang ${formatIDR(debtTotal(piutang))} (${piutang.length} catatan).\n${debtLines}`
      : "Utang/piutang aktif: tidak ada hutang/piutang aktif.",
    subscriptions && subscriptions.activeNames.length > 0
      ? `Subscription aktif: ${subscriptions.activeNames.slice(0, 8).join(", ")}. Total charge bulan ini ${formatIDR(subscriptions.monthlyCharge)}.`
      : "",
    recentLines ? `Transaksi terakhir:\n${recentLines}` : "Transaksi terakhir: belum ada transaksi tercatat.",
  ].filter(Boolean).join("\n");
  return context.slice(0, 7000);
}

// Eksekusi query spec AI yang sudah tervalidasi allowlist. Read-only,
// selalu dibatasi user_id pemilik chat; AI tidak menulis SQL bebas.
// Hasil terstruktur (bukan hanya teks) agar multi-step, state, dan
// validasi kelengkapan bisa memakai tanggal terpilih/detail transaksi.
type AiQueryTx = { id: string; date: string; title: string; amount: number; category: string; account: string };
type AiQueryResult = {
  text: string;
  total: number;
  count: number;
  groups: Array<{ key: string; date?: string; total: number; count: number }>;
  txs: AiQueryTx[];
  topDate?: string;
  topTotal?: number;
  topCount?: number;
};
async function executeAiQuerySpecStructured(
  userId: string,
  spec: AiQuerySpec,
  categories: Array<{ id: string; name: string }>,
  accounts: Array<{ id: string; name: string; type: string }>,
): Promise<AiQueryResult> {
  const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const specText = JSON.stringify(spec);

  if (spec.source !== "transactions") {
    let rows: string[] = [];
    if (spec.source === "goals") {
      const goals = await getGoalProgress(userId, "goal").catch(() => []);
      rows = goals.map((g) => `- ${g.name}: terkumpul ${formatIDR(g.current)} dari target ${formatIDR(g.target)} (${Math.round(g.percentage)}%)`);
    } else if (spec.source === "debts") {
      const debts = await getDebtStatusSummary(userId).catch(() => []);
      rows = debts.map((d) => `- ${d.name} (${d.type}): sisa ${formatIDR(d.remaining)}`);
    } else if (spec.source === "subscriptions") {
      const subs = await getSubscriptionSummary(userId).catch(() => null);
      rows = subs && subs.activeNames.length > 0
        ? [`- Subscription aktif: ${subs.activeNames.join(", ")}. Total charge bulan ini ${formatIDR(subs.monthlyCharge)}.`]
        : [];
    } else if (spec.source === "budgets") {
      const monthly = await getMonthlyBudgetsByPeriod(userId, getBudgetPeriodRange("monthly", "current")).catch(() => []);
      const week = getWeekRangeJakarta();
      const weekly = await getWeeklyBudgetsForContext(userId, week.weekStart, week.end).catch(() => []);
      rows = [
        ...monthly.map((b) => `- Budget bulanan ${b.categoryNames.join("+")}: terpakai ${formatIDR(b.used)} dari ${formatIDR(b.planned)}, sisa ${formatSignedIDR(b.remaining)}`),
        ...weekly.map((b) => `- Budget mingguan ${b.name}: terpakai ${formatIDR(b.used)} dari ${formatIDR(b.planned)}, sisa ${formatSignedIDR(b.remaining)}`),
      ];
    } else if (spec.source === "accounts") {
      const balance = await getRealtimeBalanceSummary(userId);
      rows = [
        `- Saldo total: ${formatSignedIDR(balance.total)} (cash ${formatSignedIDR(balance.cash)}, non-cash ${formatSignedIDR(balance.nonCash)})`,
        ...balance.accounts.map((a) => `- ${a.name}: ${formatSignedIDR(a.balance)}`),
      ];
    }
    if (spec.titleContains) {
      const needle = spec.titleContains.toLowerCase();
      rows = rows.filter((r) => r.toLowerCase().includes(needle));
    }
    rows = rows.slice(0, spec.limit);
    return {
      text: [
        `Hasil query database (spec: ${specText}):`,
        rows.length > 0 ? rows.join("\n") : "Kosong, tidak ada data yang cocok dengan query.",
      ].join("\n"),
      total: 0, count: rows.length, groups: [], txs: [],
    };
  }

  const today = getTodayJakarta();
  const dateFrom = spec.dateFrom ?? shiftDateString(today, -29);
  const dateTo = spec.dateTo ?? today;
  let query = supabase.from("transactions")
    .select("id,date,title,amount,type,category_id,account_id")
    .eq("user_id", userId).is("deleted_at", null)
    .gte("date", dateFrom).lte("date", dateTo);
  if (spec.type) query = query.eq("type", spec.type);
  if (spec.category) {
    const cat = categories.find((c) => c.name.toLowerCase() === spec.category!.toLowerCase());
    if (!cat) return { text: `Hasil query database (spec: ${specText}):\nKosong, kategori "${spec.category}" tidak ditemukan di data user.`, total: 0, count: 0, groups: [], txs: [] };
    query = query.eq("category_id", cat.id);
  }
  if (spec.account) {
    const acc = accounts.find((a) => a.name.toLowerCase() === spec.account!.toLowerCase());
    if (!acc) return { text: `Hasil query database (spec: ${specText}):\nKosong, akun "${spec.account}" tidak ditemukan di data user.`, total: 0, count: 0, groups: [], txs: [] };
    query = query.eq("account_id", acc.id);
  }
  if (spec.titleContains) {
    const variants = titleKeywordVariants(spec.titleContains);
    query = variants.length > 1
      ? query.or(variants.map((v) => `title.ilike.%${v}%`).join(","))
      : query.ilike("title", `%${spec.titleContains}%`);
  }
  const { data, error } = await query.order("date", { ascending: false }).limit(5000);
  if (error) throw error;

  const categoryNames = new Map(categories.map((c) => [String(c.id), c.name]));
  const accountNames = new Map(accounts.map((a) => [String(a.id), a.name]));
  let txs = ((data ?? []) as Array<Record<string, JsonValue>>);
  if (spec.weekday !== undefined) {
    txs = txs.filter((t) => new Date(`${String(t.date)}T12:00:00Z`).getUTCDay() === spec.weekday);
  }
  const dailyList = spec.groupBy === "day" && spec.sort === "date";
  if (txs.length === 0 && !dailyList) {
    return { text: `Hasil query database (spec: ${specText}):\nKosong, tidak ada transaksi yang cocok pada ${dateFrom} s.d. ${dateTo}.`, total: 0, count: 0, groups: [], txs: [] };
  }

  const amounts = txs.map((t) => Number(t.amount ?? 0));
  const sum = amounts.reduce((a, b) => a + b, 0);
  const metricValue = (vals: number[]) => {
    if (vals.length === 0) return 0;
    const s = vals.reduce((a, b) => a + b, 0);
    switch (spec.metric) {
      case "count": return vals.length;
      case "avg": return s / vals.length;
      case "max": return Math.max(...vals);
      case "min": return Math.min(...vals);
      default: return s;
    }
  };
  const metricText = (vals: number[]) =>
    spec.metric === "count" ? `${metricValue(vals)}x transaksi` : formatIDR(metricValue(vals));

  const lines = [
    `Hasil query database (spec: ${specText}):`,
    `Periode ${dateFrom} s.d. ${dateTo}, ${txs.length} transaksi cocok, total ${formatIDR(sum)}, rata-rata ${formatIDR(txs.length ? sum / txs.length : 0)}/transaksi.`,
  ];

  const groups = new Map<string, number[]>();
  if (spec.groupBy !== "none") {
    for (const t of txs) {
      const date = String(t.date);
      const key = spec.groupBy === "day" ? `${dayNames[new Date(`${date}T12:00:00Z`).getUTCDay()]} ${date}`
        : spec.groupBy === "category" ? (categoryNames.get(String(t.category_id ?? "")) ?? "-")
        : spec.groupBy === "title" ? String(t.title ?? "-")
        : spec.groupBy === "account" ? (accountNames.get(String(t.account_id ?? "")) ?? "-")
        : spec.groupBy === "month" ? date.slice(0, 7)
        : dayNames[new Date(`${date}T12:00:00Z`).getUTCDay()];
      const arr = groups.get(key) ?? [];
      arr.push(Number(t.amount ?? 0));
      groups.set(key, arr);
    }
    if (dailyList) {
      // Daftar per tanggal: terurut tanggal naik, SEMUA tanggal dalam
      // rentang disebut (kosong = Rp0), tidak dipotong limit/urut nominal,
      // agar total per tanggal sama dengan total filter yang sama.
      const byDate = new Map<string, number[]>();
      for (const t of txs) {
        const arr = byDate.get(String(t.date)) ?? [];
        arr.push(Number(t.amount ?? 0));
        byDate.set(String(t.date), arr);
      }
      lines.push("Hasil per tanggal (terurut tanggal naik, tanggal tanpa transaksi = Rp0):");
      let cursor = dateFrom;
      for (let i = 0; i < 62 && cursor <= dateTo; i++) {
        const vals = byDate.get(cursor) ?? [];
        const dayName = dayNames[new Date(`${cursor}T12:00:00Z`).getUTCDay()];
        lines.push(vals.length > 0
          ? `- ${dayName} ${cursor}: ${formatIDR(vals.reduce((a, b) => a + b, 0))} (${vals.length}x)`
          : `- ${dayName} ${cursor}: Rp0 (tidak ada transaksi)`);
        cursor = shiftDateString(cursor, 1);
      }
    } else {
      const sorted = [...groups.entries()]
        .sort((a, b) => (metricValue(b[1]) - metricValue(a[1])) * (spec.order === "asc" ? -1 : 1))
        .slice(0, spec.limit);
      lines.push(`Hasil per ${spec.groupBy} (metrik ${spec.metric}, urutan ${spec.order}):`);
      for (const [key, vals] of sorted) {
        lines.push(`- ${key}: ${metricText(vals)} (${vals.length}x, total ${formatIDR(vals.reduce((a, b) => a + b, 0))})`);
      }
    }
  } else {
    lines.push(`Nilai metrik ${spec.metric}: ${metricText(amounts)}.`);
    const byDate = spec.sort === "date";
    const top = [...txs]
      .sort((a, b) => byDate
        ? String(b.date).localeCompare(String(a.date)) * (spec.order === "asc" ? -1 : 1)
        : (Number(b.amount ?? 0) - Number(a.amount ?? 0)) * (spec.order === "asc" ? -1 : 1))
      .slice(0, Math.min(spec.limit, 10));
    lines.push(byDate ? "Transaksi terkait (terbaru dulu):" : "Transaksi terkait:");
    for (const t of top) {
      lines.push(`- ${String(t.date)} ${String(t.title ?? "-")} ${formatIDR(Number(t.amount ?? 0))} (kategori ${categoryNames.get(String(t.category_id ?? "")) ?? "-"}, akun ${accountNames.get(String(t.account_id ?? "")) ?? "-"})`);
    }
  }
  const structuredGroups = spec.groupBy === "none" ? [] : [...groups.entries()]
    .map(([key, vals]) => ({
      key,
      date: spec.groupBy === "day" ? key.match(/\d{4}-\d{2}-\d{2}/)?.[0] : undefined,
      total: vals.reduce((a, b) => a + b, 0),
      count: vals.length,
    }))
    .sort((a, b) => (b.total - a.total) * (spec.order === "asc" ? -1 : 1));
  const topGroup = spec.groupBy === "day" && structuredGroups.length > 0
    ? [...structuredGroups].sort((a, b) => b.total - a.total)[0]
    : undefined;
  return {
    text: lines.join("\n").slice(0, 6000),
    total: sum,
    count: txs.length,
    groups: structuredGroups,
    txs: txs.map((t) => ({
      id: String(t.id ?? ""),
      date: String(t.date),
      title: String(t.title ?? "-"),
      amount: Number(t.amount ?? 0),
      category: categoryNames.get(String(t.category_id ?? "")) ?? "-",
      account: accountNames.get(String(t.account_id ?? "")) ?? "-",
    })),
    topDate: topGroup?.date,
    topTotal: topGroup?.total,
    topCount: topGroup?.count,
  };
}

async function executeAiQuerySpec(
  userId: string,
  spec: AiQuerySpec,
  categories: Array<{ id: string; name: string }>,
  accounts: Array<{ id: string; name: string; type: string }>,
): Promise<string> {
  return (await executeAiQuerySpecStructured(userId, spec, categories, accounts)).text;
}

// Konteks percakapan AI terakhir per user+chat, disimpan di parsed log
// whatsapp_message_logs (pola sesi yang sama dengan calculator/history),
// TTL 2 jam (disamakan My Tri, keputusan user 2026-12-26). Tanpa tabel/schema baru.
const AI_CONTEXT_TTL_MS = 120 * 60 * 1000;
type AiConversationContext = {
  question: string;
  topicQuestion: string;
  answer: string;
  dates: string[];
  createdAt: string;
  filter: AiConversationFilter | null;
  state: AiConversationState | null;
};

// State envelope v1 (kontrak bersama HW/WMS) disimpan di parsed.state log
// terakhir — tanpa tabel/schema baru. TTL 2 jam (disamakan My Tri).
function buildAiState(input: {
  topic: string;
  filter: AiConversationFilter | null;
  intent?: string | null;
  selected?: AiConversationState["selected"];
  subRequests?: string[];
  tools?: string[];
  summary?: string;
  refs?: string[];
  pendingRequest?: string | null;
  correction?: AiConversationState["correction"];
}): AiConversationState {
  const f = input.filter;
  const label = f?.periodLabel ?? "";
  return {
    v: AI_ENGINE_CONTRACT_VERSION as 1,
    app: "hematwoi",
    updatedAt: new Date().toISOString(),
    ttlSec: 7200,
    activeIntent: input.intent ?? null,
    topic: input.topic,
    entities: { category: f?.category, account: f?.account, titleContains: f?.titleContains, type: f?.type },
    period: f?.dateFrom && f?.dateTo
      ? { start: f.dateFrom, end: f.dateTo, label: label || "periode", kind: /hari terakhir/.test(label) ? "rolling" : /minggu/.test(label) ? "week" : f.dateFrom === f.dateTo ? "day" : "month" }
      : null,
    filters: f ?? {},
    selected: input.selected ?? { date: null, index: null, ids: [] },
    lastRequest: { text: input.topic, subRequests: input.subRequests ?? [], tools: input.tools ?? [] },
    lastResult: input.summary ? { summary: input.summary.slice(0, 300), refs: (input.refs ?? []).slice(0, 20), at: new Date().toISOString() } : null,
    pendingRequest: input.pendingRequest ?? null,
    correction: input.correction ?? null,
  };
}

// Log event skema bersama untuk evaluasi (kelas kegagalan dihitung dari
// sini). Tanpa credential/nomor penuh; usage/model/provider per pesan dari
// respons webhook n8n (dinaikkan 2026-12-26), diakumulasi planner+penjawab.
// Jalur deterministik tercatat usage 0; usage absen dari n8n tetap null.
function buildAiLog(input: {
  intent: string;
  isCorrection?: boolean;
  routing: string;
  tools?: Array<{ name: string; status: string }>;
  subRequests?: string[];
  answered?: string[];
  missing?: string[];
  fallbackReason?: string | null;
  latencyMs?: number;
  aiCalls?: AiCallMeta[];
  deterministic?: boolean;
}): Record<string, JsonValue> {
  const aiSummary = summarizeAiCalls(input.aiCalls ?? []);
  return {
    v: AI_ENGINE_CONTRACT_VERSION,
    at: new Date().toISOString(),
    app: "hematwoi",
    intent: input.intent,
    isCorrection: !!input.isCorrection,
    provider: aiSummary.provider,
    model: aiSummary.model,
    routing: input.routing,
    tools: (input.tools ?? []) as unknown as JsonValue,
    subRequests: input.subRequests ?? [],
    answered: input.answered ?? [],
    missing: input.missing ?? [],
    fallbackReason: input.fallbackReason ?? null,
    latencyMs: input.latencyMs ?? null,
    usage: (aiSummary.usage ?? (input.deterministic ? { prompt: 0, completion: 0, total: 0 } : null)) as unknown as JsonValue,
    aiCalls: aiSummary.calls as unknown as JsonValue,
    promptVersion: AI_PROMPT_VERSION,
  };
}
async function getLastAiConversation(
  userId: string,
  contextKey: string,
  categories: Array<{ id: string; name: string }> = [],
  accounts: Array<{ id: string; name: string; type: string }> = [],
): Promise<AiConversationContext | null> {
  if (!contextKey) return null;
  const { data, error } = await supabase
    .from("whatsapp_message_logs")
    .select("created_at,parsed")
    .eq("user_id", userId)
    .eq("phone", contextKey)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  for (const log of (data ?? []) as Array<Record<string, JsonValue>>) {
    const parsed = (log.parsed ?? null) as Record<string, JsonValue> | null;
    if (parsed?.command !== "ai_unknown_question" || parsed?.answered !== true) continue;
    const createdAt = String(log.created_at ?? "");
    if (!createdAt || Date.now() - Date.parse(createdAt) > AI_CONTEXT_TTL_MS) return null;
    const question = String(parsed.question ?? "").trim();
    const answer = String(parsed.answer ?? "").trim();
    if (!question || !answer) return null;
    const dates = Array.isArray(parsed.dates) ? parsed.dates.map(String) : extractAnswerDates(answer);
    const topicQuestion = String(parsed.topicQuestion ?? question).trim() || question;
    // Filter terstruktur yang disimpan saat topik dijawab; konteks lama
    // (sebelum filter disimpan) diturunkan dari pertanyaan topiknya,
    // mis. "total momoyo bulan ini" -> kata kunci momoyo, bulan ini.
    const rawFilter = (parsed.filter ?? null) as Record<string, JsonValue> | null;
    const storedFilter: AiConversationFilter | null = rawFilter && typeof rawFilter === "object"
      ? {
        titleContains: typeof rawFilter.titleContains === "string" ? rawFilter.titleContains : undefined,
        category: typeof rawFilter.category === "string" ? rawFilter.category : undefined,
        account: typeof rawFilter.account === "string" ? rawFilter.account : undefined,
        type: rawFilter.type === "income" || rawFilter.type === "expense" ? rawFilter.type : undefined,
        dateFrom: typeof rawFilter.dateFrom === "string" ? rawFilter.dateFrom : undefined,
        dateTo: typeof rawFilter.dateTo === "string" ? rawFilter.dateTo : undefined,
        periodLabel: typeof rawFilter.periodLabel === "string" ? rawFilter.periodLabel : undefined,
      }
      : null;
    const rawState = (parsed.state ?? null) as unknown as AiConversationState | null;
    const state = rawState && rawState.v === 1 && rawState.app === "hematwoi" ? rawState : null;
    const filter = stateToFilter(state) ?? (storedFilter && (storedFilter.titleContains || storedFilter.category || storedFilter.account)
      ? storedFilter
      : deriveFilterFromQuestion(topicQuestion, getTodayJakarta(), categories.map((c) => c.name), accounts.map((a) => a.name)));
    return { question, topicQuestion, answer, dates, createdAt, filter, state };
  }
  return null;
}

function formatIndonesianDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return `${day} ${HISTORY_MONTH_NAMES[month - 1] ?? month} ${year}`;
}

// Periode yang dirujuk pertanyaan sebelumnya, untuk lanjutan rincian
// ("per kategori" setelah "rata rata pengeluaran bulan ini").
function periodFromConversation(question: string): { start: string; end: string; label: string } {
  const q = question.toLowerCase();
  const today = getTodayJakarta();
  const lastDays = q.match(/(\d{1,3})\s*hari terakhir/);
  if (lastDays) {
    const n = Math.min(366, Math.max(1, Number(lastDays[1])));
    return { start: shiftDateString(today, -(n - 1)), end: shiftDateString(today, 1), label: `${n} hari terakhir` };
  }
  if (/\b(kmrn|kemarin)\b/.test(q)) {
    return { start: shiftDateString(today, -1), end: today, label: "kemarin" };
  }
  if (/(bulan|bln) lalu/.test(q)) {
    const prev = getPreviousMonthRangeJakarta();
    return { start: prev.start, end: prev.end, label: "bulan lalu" };
  }
  if (/minggu lalu/.test(q)) {
    const week = getWeekRangeJakarta();
    return { start: shiftDateString(week.weekStart, -7), end: week.weekStart, label: "minggu lalu" };
  }
  if (/minggu ini/.test(q)) {
    const week = getWeekRangeJakarta();
    return { start: week.weekStart, end: shiftDateString(today, 1), label: "minggu ini" };
  }
  if (/30 hari|sebulan terakhir/.test(q)) {
    return { start: shiftDateString(today, -29), end: shiftDateString(today, 1), label: "30 hari terakhir" };
  }
  const month = getMonthRangeJakarta();
  return { start: month.start, end: shiftDateString(today, 1), label: "bulan ini" };
}


// Terapkan filter percakapan (kata kunci/kategori/akun/tipe) ke query
// transaksi. Dipakai rincian per tanggal + breakdown lanjutan agar
// entitas topik sebelumnya (mis. Momoyo) tidak hilang/melebar ke semua
// pengeluaran. Mengembalikan null bila kategori/akun filter tak ditemukan.
function applyConversationFilter(
  // deno-lint-ignore no-explicit-any
  query: any,
  filter: AiConversationFilter | null,
  categories: Array<{ id: string; name: string }>,
  accounts: Array<{ id: string; name: string; type: string }>,
  // deno-lint-ignore no-explicit-any
): any | null {
  let q = query.eq("type", filter?.type ?? "expense");
  if (filter?.category) {
    const cat = categories.find((c) => c.name.toLowerCase() === filter.category!.toLowerCase());
    if (!cat) return null;
    q = q.eq("category_id", cat.id);
  }
  if (filter?.account) {
    const acc = accounts.find((a) => a.name.toLowerCase() === filter.account!.toLowerCase());
    if (!acc) return null;
    q = q.eq("account_id", acc.id);
  }
  if (filter?.titleContains) {
    const variants = titleKeywordVariants(filter.titleContains);
    q = variants.length > 1
      ? q.or(variants.map((v) => `title.ilike.%${v}%`).join(","))
      : q.ilike("title", `%${filter.titleContains}%`);
  }
  return q;
}

// Rincian per tanggal deterministik untuk follow-up "jabarkan tanggalnya"
// / "bikin list tanggalnya 1-24": filter topik sebelumnya dipakai apa
// adanya, tanggal terurut naik, semua tanggal dalam rentang disebut
// (kosong = Rp0, tidak ada transaksi), total = jumlah per tanggal =
// total filter yang sama pada periode itu. Disajikan deterministik (bukan
// ditulis ulang AI) agar tidak ada tanggal hilang/tertukar.
async function buildDailyBreakdownReply(
  userId: string,
  filter: AiConversationFilter | null,
  range: { start: string; end: string; label: string },
  categories: Array<{ id: string; name: string }>,
  accounts: Array<{ id: string; name: string; type: string }>,
): Promise<{ reply: string; total: number; count: number; lastTxDate: string | null }> {
  const base = supabase.from("transactions")
    .select("date,title,amount,category_id,account_id")
    .eq("user_id", userId).is("deleted_at", null)
    .gte("date", range.start).lte("date", range.end);
  const query = applyConversationFilter(base, filter, categories, accounts);
  const label = filterLabel(filter);
  const typeLabel = filter?.type === "income" ? "pemasukan" : "pengeluaran";
  if (!query) {
    return {
      reply: `Belum ada data ${label || typeLabel} yang cocok pada ${formatIndonesianDate(range.start)} s.d. ${formatIndonesianDate(range.end)}.`,
      total: 0, count: 0, lastTxDate: null,
    };
  }
  const { data, error } = await query.order("date", { ascending: true }).limit(5000);
  if (error) throw error;
  const txs = (data ?? []) as Array<Record<string, JsonValue>>;
  const byDate = new Map<string, { total: number; count: number }>();
  for (const t of txs) {
    const g = byDate.get(String(t.date)) ?? { total: 0, count: 0 };
    g.total += Number(t.amount ?? 0);
    g.count += 1;
    byDate.set(String(t.date), g);
  }
  const total = txs.reduce((sum, t) => sum + Number(t.amount ?? 0), 0);
  const spanDays = (daysBetweenIso(range.start, range.end) ?? 0) + 1;
  const lines: string[] = [];
  if (spanDays <= 62) {
    let cursor = range.start;
    for (let i = 0; i < spanDays; i++) {
      const g = byDate.get(cursor);
      lines.push(g
        ? `• ${formatIndonesianDate(cursor)}: ${formatIDR(g.total)} (${g.count}x)`
        : `• ${formatIndonesianDate(cursor)}: Rp0 — tidak ada transaksi`);
      cursor = shiftDateString(cursor, 1);
    }
  } else {
    // Rentang sangat panjang: hanya tanggal bertransaksi (tetap terurut
    // naik) + dinyatakan eksplisit, bukan hilang diam-diam.
    for (const date of [...byDate.keys()].sort()) {
      const g = byDate.get(date)!;
      lines.push(`• ${formatIndonesianDate(date)}: ${formatIDR(g.total)} (${g.count}x)`);
    }
    lines.push(`• Tanggal lain dalam rentang ini: Rp0 — tidak ada transaksi.`);
  }
  const title = label
    ? `*Rincian ${label} per tanggal (${range.label}):*`
    : `*Rincian ${typeLabel} per tanggal (${range.label}):*`;
  const reply = [
    title,
    `${formatIndonesianDate(range.start)} s.d. ${formatIndonesianDate(range.end)}`,
    "",
    ...lines,
    "",
    `*Total: ${formatIDR(total)}* (${txs.length} transaksi)`,
  ].join("\n");
  const lastTxDate = txs.length > 0 ? String(txs[txs.length - 1].date) : null;
  return { reply, total, count: txs.length, lastTxDate };
}

// Daftar tanggal transaksi subjek konteks untuk follow-up "tanggal brp
// aja" / "kapan aja belinya": hanya tanggal yang benar-benar ada
// transaksinya (terurut naik, nominal + jumlah per tanggal, total
// konsisten), TANPA baris Rp0 — itu breakdown "jabarkan tanggalnya".
async function buildTransactionDateListReply(
  userId: string,
  filter: AiConversationFilter | null,
  range: { start: string; end: string; label: string },
  categories: Array<{ id: string; name: string }>,
  accounts: Array<{ id: string; name: string; type: string }>,
): Promise<{ reply: string; total: number; count: number; lastTxDate: string | null }> {
  const base = supabase.from("transactions")
    .select("date,title,amount,category_id,account_id")
    .eq("user_id", userId).is("deleted_at", null)
    .gte("date", range.start).lte("date", range.end);
  const query = applyConversationFilter(base, filter, categories, accounts);
  const label = filterLabel(filter);
  const typeLabel = filter?.type === "income" ? "pemasukan" : "pengeluaran";
  const subject = label || typeLabel;
  if (!query) {
    return {
      reply: `Belum ada transaksi ${subject} pada ${formatIndonesianDate(range.start)} s.d. ${formatIndonesianDate(range.end)}.`,
      total: 0, count: 0, lastTxDate: null,
    };
  }
  const { data, error } = await query.order("date", { ascending: true }).limit(5000);
  if (error) throw error;
  const txs = (data ?? []) as Array<Record<string, JsonValue>>;
  const byDate = new Map<string, { total: number; count: number }>();
  for (const t of txs) {
    const g = byDate.get(String(t.date)) ?? { total: 0, count: 0 };
    g.total += Number(t.amount ?? 0);
    g.count += 1;
    byDate.set(String(t.date), g);
  }
  const total = txs.reduce((sum, t) => sum + Number(t.amount ?? 0), 0);
  if (txs.length === 0) {
    return {
      reply: `Belum ada transaksi ${subject} pada ${formatIndonesianDate(range.start)} s.d. ${formatIndonesianDate(range.end)} (${range.label}).`,
      total: 0, count: 0, lastTxDate: null,
    };
  }
  const lines = [...byDate.keys()].sort().map((date) => {
    const g = byDate.get(date)!;
    return `• ${formatIndonesianDate(date)}: ${formatIDR(g.total)} (${g.count}x)`;
  });
  const reply = [
    `*Tanggal transaksi ${subject} (${range.label}):*`,
    `${formatIndonesianDate(range.start)} s.d. ${formatIndonesianDate(range.end)}`,
    "",
    ...lines,
    "",
    `*Total: ${formatIDR(total)}* (${txs.length} transaksi, ${byDate.size} tanggal)`,
  ].join("\n");
  return { reply, total, count: txs.length, lastTxDate: String(txs[txs.length - 1].date) };
}

// Agregat pengeluaran per kategori/akun/hari/item pada periode, dihitung
// deterministik dari data user. Dipakai sebagai angka pasti untuk AI dan
// jaring pengaman bila AI gagal.
async function buildBreakdownFacts(
  userId: string,
  kind: string,
  period: { start: string; end: string; label: string },
  categories: Array<{ id: string; name: string }>,
  accounts: Array<{ id: string; name: string; type: string }>,
  filter: AiConversationFilter | null = null,
): Promise<{ facts: string; fallbackReply: string }> {
  const base = supabase.from("transactions")
    .select("date,title,amount,category_id,account_id")
    .eq("user_id", userId).is("deleted_at", null)
    .gte("date", period.start).lt("date", period.end);
  const filtered = applyConversationFilter(base, filter, categories, accounts);
  const { data, error } = filtered
    ? await filtered.order("date", { ascending: false }).limit(5000)
    : { data: [], error: null };
  if (error) throw error;
  const txs = (data ?? []) as Array<Record<string, JsonValue>>;
  const catNames = new Map(categories.map((c) => [String(c.id), c.name]));
  const accNames = new Map(accounts.map((a) => [String(a.id), a.name]));
  const total = txs.reduce((sum, t) => sum + Number(t.amount ?? 0), 0);
  const groupKind = kind === "detail" || kind === "largest" || kind === "smallest" ? "category" : kind;
  const groups = new Map<string, { total: number; count: number }>();
  for (const t of txs) {
    const key = groupKind === "account" ? (accNames.get(String(t.account_id ?? "")) ?? "-")
      : groupKind === "day" ? String(t.date)
      : groupKind === "month" ? String(t.date).slice(0, 7)
      : groupKind === "title" ? String(t.title ?? "-")
      : (catNames.get(String(t.category_id ?? "")) ?? "-");
    const g = groups.get(key) ?? { total: 0, count: 0 };
    g.total += Number(t.amount ?? 0);
    g.count += 1;
    groups.set(key, g);
  }
  const kindLabel = groupKind === "account" ? "akun" : groupKind === "day" ? "hari" : groupKind === "month" ? "bulan" : groupKind === "title" ? "item" : "kategori";
  const label = filterLabel(filter);
  const typeLabel = filter?.type === "income" ? "pemasukan" : "pengeluaran";
  let lines: string[];
  if (groupKind === "day") {
    // Per hari/tanggal: kronologis naik + tanggal kosong disebut Rp0,
    // bukan urut nominal dan bukan hanya hari bertransaksi.
    lines = [];
    let cursor = period.start;
    const last = shiftDateString(period.end, -1);
    for (let i = 0; i < 62 && cursor <= last; i++) {
      const g = groups.get(cursor);
      lines.push(g
        ? `- ${cursor}: ${formatIDR(g.total)}, ${g.count}x transaksi`
        : `- ${cursor}: Rp0 (tidak ada transaksi)`);
      cursor = shiftDateString(cursor, 1);
    }
  } else {
    const sorted = [...groups.entries()].sort((a, b) => kind === "smallest" ? a[1].total - b[1].total : b[1].total - a[1].total);
    lines = sorted.slice(0, 12).map(([name, g]) => {
      const pct = total > 0 ? ` (${Math.round((g.total / total) * 100)}%)` : "";
      return `- ${name}: ${formatIDR(g.total)}${pct}, ${g.count}x transaksi, rata-rata ${formatIDR(g.count ? g.total / g.count : 0)}/transaksi`;
    });
    const rest = sorted.slice(12);
    if (rest.length > 0) lines.push(`- lainnya (${rest.length} ${kindLabel}): ${formatIDR(rest.reduce((sum, [, g]) => sum + g.total, 0))}`);
  }
  const subject = label ? `${typeLabel} ${label}` : typeLabel;
  const header = `Rincian ${subject} per ${kindLabel} ${period.label} (${period.start} s.d. ${shiftDateString(period.end, -1)}): total ${formatIDR(total)}, ${txs.length} transaksi.`;
  const body = txs.length > 0 || groupKind === "day" ? lines.join("\n") : `Belum ada ${subject} tercatat pada periode ini.`;
  return {
    facts: `${header}\n${body}`,
    fallbackReply: `*Rincian per ${kindLabel} ${period.label}:*\n${body}\n\nTotal: ${formatIDR(total)} (${txs.length} transaksi).`,
  };
}

// Fakta pasti untuk pertanyaan saran bertahan sampai akhir bulan/gajian:
// saldo, sisa hari, rata-rata harian, kategori terbesar, batas aman harian.
// AI yang bernalar menyusun saran dari angka ini; fallback deterministik
// hanya bila AI benar-benar gagal.
async function buildSurvivalFacts(userId: string): Promise<{ facts: string; fallbackReply: string }> {
  const today = getTodayJakarta();
  const month = getMonthRangeJakarta();
  const [balance, monthSummary, topCats] = await Promise.all([
    getRealtimeBalanceSummary(userId),
    getTransactionSummaryByRange(userId, month.start, shiftDateString(today, 1)),
    getTopExpenseCategoriesByRange(userId, month.start, shiftDateString(today, 1), 5),
  ]);
  const daysPassed = Math.max(1, month.daysPassed);
  const daysLeft = Math.max(0, month.daysRemaining); // hari setelah hari ini
  const daysToCover = daysLeft + 1; // termasuk hari ini
  const avgDaily = monthSummary.expense / daysPassed;
  const projected = avgDaily * daysToCover;
  const safeDaily = balance.total > 0 ? balance.total / daysToCover : 0;
  const enough = balance.total >= projected;
  const topLines = topCats.map((c) => `- ${c.name}: ${formatIDR(c.total)}`).join("\n");
  const accountLines = balance.accounts.map((a) => `- ${a.name}: ${formatSignedIDR(a.balance)}`).join("\n");
  const facts = [
    `Fakta pasti (dihitung backend, pakai apa adanya): hari ini ${today}, akhir bulan ${shiftDateString(month.end, -1)}, sisa ${daysLeft} hari setelah hari ini (${daysToCover} hari termasuk hari ini yang harus ditutup saldo).`,
    `Saldo total sekarang: ${formatSignedIDR(balance.total)} (cash ${formatSignedIDR(balance.cash)}, non-cash ${formatSignedIDR(balance.nonCash)}).`,
    accountLines ? `Saldo per akun:\n${accountLines}` : "",
    `Bulan ini (${daysPassed} hari berjalan): pemasukan ${formatIDR(monthSummary.income)}, pengeluaran ${formatIDR(monthSummary.expense)}, ${monthSummary.transactionCount} transaksi, rata-rata pengeluaran ${formatIDR(avgDaily)}/hari.`,
    topLines ? `Kategori pengeluaran terbesar bulan ini:\n${topLines}` : "Belum ada pengeluaran tercatat bulan ini.",
    `Bila pola rata-rata sekarang diteruskan, kebutuhan sampai akhir bulan ±${formatIDR(projected)}; saldo ${enough ? "cukup" : "TIDAK cukup"} untuk pola itu. Batas aman belanja agar saldo pas sampai akhir bulan: ±${formatIDR(safeDaily)}/hari.`,
  ].filter(Boolean).join("\n");
  const fallbackReply = [
    `*Bertahan sampai akhir bulan (${formatIndonesianDate(shiftDateString(month.end, -1))}):*`,
    `Saldo sekarang ${formatSignedIDR(balance.total)}, sisa ${daysToCover} hari termasuk hari ini.`,
    `Rata-rata pengeluaranmu bulan ini ${formatIDR(avgDaily)}/hari; kalau diteruskan butuh ±${formatIDR(projected)} lagi — saldo ${enough ? "cukup, tapi tetap jaga ritmenya" : "belum cukup, perlu ditekan"}.`,
    `Batas aman: belanja maks ±${formatIDR(safeDaily)}/hari.`,
    topCats.length > 0 ? `Kategori terbesar bulan ini: ${topCats.slice(0, 3).map((c) => `${c.name} ${formatIDR(c.total)}`).join(", ")} — itu yang paling terasa kalau ditekan.` : "",
  ].filter(Boolean).join("\n");
  return { facts, fallbackReply };
}

// Pesan yang tidak ada di daftar perintah: bisa jadi pertanyaan, jadi dijawab
// AI (Groq lewat n8n) dengan konteks keuangan user sendiri. Pesan mirip
// perintah tapi tidak lengkap tetap klarifikasi existing, bukan ke AI.
async function handleUnknownMessage(
  userId: string,
  message: string,
  accounts: Array<{ id: string; name: string; type: string }>,
  contextKey = "",
): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const categories = await getUserCategories(userId).catch(() => []);
  const knownNames = [...categories.map((c) => c.name), ...accounts.map((a) => a.name)];
  if (looksLikeIncompleteCommand(message, knownNames) && !isCorrectionMessage(message)) {
    return {
      reply: [
        "⚠️ Sepertinya mau catat transaksi, tapi nominalnya belum ada.",
        "",
        "Contoh:",
        "• makan siang 25rb cash",
        "• transport 15rb seabank",
        "",
        "Ketik *menu* untuk bantuan.",
      ].join("\n"),
      parsedLog: { command: "incomplete_recording_clarification" },
    };
  }

  // Konteks percakapan terakhir (TTL 2 jam) agar pertanyaan lanjutan
  // nyambung. "Berapa hari lalu itu" dijawab deterministik dari tanggal
  // jawaban sebelumnya, tidak diserahkan ke tebakan AI.
  const startedAt = Date.now();
  const aiCalls: AiCallMeta[] = [];
  const conversation = await getLastAiConversation(userId, contextKey, categories, accounts).catch(() => null);
  let isFollowUp = looksLikeFollowUp(message);
  // Correction awareness: pesan koreksi merujuk permintaan sebelumnya.
  // Planner AI merekonstruksi pertanyaan + plan; rekonstruksi deterministik
  // jadi validasi/fallback. Bukan edit transaksi: nominal+akun jelas
  // berarti jalur pencatatan, bukan koreksi pertanyaan.
  let precomputedPlan: AiQueryPlan | null = null;
  let correctionInfo: { ofText: string; correctedQuestion: string } | null = null;
  const looksLikeRecordingEdit = /\b\d{2,}\s*(rb|ribu|jt|juta|k)?\b/.test(message) &&
    accounts.some((a) => message.toLowerCase().includes(a.name.toLowerCase()));
  if (conversation && isCorrectionMessage(message) && !looksLikeRecordingEdit) {
    try {
      const prompt = buildAiQuerySpecPrompt(
        `[KOREKSI] Pesan koreksi user: ${message}. Pertanyaan sebelumnya: ${conversation.topicQuestion}`,
        getTodayJakarta(),
        categories.map((c) => c.name),
        accounts.map((a) => a.name),
        conversation.state ? `State percakapan aktif: ${describeState(conversation.state)}` : "",
      );
      const stage1 = await askHematWoiAi(prompt.question, prompt.context);
      if (stage1.meta) aiCalls.push(stage1.meta);
      const plan = stage1.ok ? parseAiQueryPlan(stage1.answer) : null;
      const deterministic = reconstructCorrectedQuestion(conversation.topicQuestion, message);
      const corrected = plan?.correctedQuestion ?? deterministic ??
        (/yang sebelumnya/.test(message.toLowerCase()) ? conversation.topicQuestion : null);
      if (corrected) {
        correctionInfo = { ofText: conversation.topicQuestion, correctedQuestion: corrected };
        precomputedPlan = plan && plan.steps.length > 0 ? plan : null;
        message = corrected;
        isFollowUp = false;
      }
    } catch (_error) {
      // Jatuh ke jalur biasa di bawah.
    }
  }
  if (conversation && isDaysAgoFollowUp(message) && conversation.dates.length > 0) {
    const refDate = conversation.dates[0];
    const diff = daysBetweenIso(refDate, getTodayJakarta());
    if (diff !== null) {
      const reply = diff === 0
        ? `Itu hari ini (${formatIndonesianDate(refDate)}).`
        : diff === 1
        ? `Itu kemarin, 1 hari lalu (${formatIndonesianDate(refDate)}).`
        : diff > 1
        ? `Itu ${diff} hari lalu (${formatIndonesianDate(refDate)}, hari ini ${formatIndonesianDate(getTodayJakarta())}).`
        : `Itu ${Math.abs(diff)} hari lagi (${formatIndonesianDate(refDate)}).`;
      return {
        reply,
        parsedLog: { command: "ai_unknown_question", answered: true, querySource: "conversation_context", question: message.slice(0, 500), topicQuestion: conversation.topicQuestion, filter: conversation.filter as unknown as JsonValue, state: conversation.state as unknown as JsonValue, answer: reply, dates: [refDate] },
      };
    }
  }
  const dateReq = dateBreakdownRequest(message);
  if (isFollowUp && !conversation && !dateReq?.rangeStartDay && message.trim().split(/\s+/).length <= 8 &&
    !/\b(pengeluaran|pemasukan|saldo|jajan|bensin|makan|budget|hutang|kategori|akun|transaksi|gaji|bulan ini|bulan lalu)\b/.test(message.toLowerCase())) {
    return {
      reply: "Maksudnya yang mana? Sebutkan lagi ya, misalnya *terakhir beli bensin* atau *total jajan bulan lalu*, nanti kujawab dari datamu.",
      parsedLog: { command: "ai_followup_no_context", answered: false },
    };
  }
  const conversationText = conversation
    ? [
      `Pertanyaan topik sebelumnya: ${conversation.topicQuestion}`,
      conversation.question !== conversation.topicQuestion ? `Pertanyaan terakhir: ${conversation.question}` : "",
      conversation.filter
        ? `Filter aktif dari topik sebelumnya (WAJIB terbawa ke pertanyaan lanjutan kecuali user menyebut topik/filter baru eksplisit): ${describeFilter(conversation.filter)}.`
        : "",
      conversation.state ? `State percakapan terstruktur aktif: ${describeState(conversation.state)}.` : "",
      `Jawaban sebelumnya: ${conversation.answer.slice(0, 800)}`,
      conversation.dates.length ? `Tanggal yang disebut di jawaban sebelumnya: ${conversation.dates.join(", ")}. Hari ini: ${getTodayJakarta()}.` : "",
    ].filter(Boolean).join("\n")
    : "";

  // Follow-up dari state terstruktur: parameter dilengkapi state aktif
  // (kategori/periode/tanggal terpilih), tidak diganti periode default.
  // Angka deterministik dari query allowlist yang sama.
  const stateKind = stateFollowUpKind(message);
  if (stateKind && conversation && (conversation.state || conversation.filter) && !correctionInfo) {
    try {
      const filter = conversation.filter ?? stateToFilter(conversation.state);
      const selectedDate = conversation.state?.selected?.date ?? null;
      const baseSpec: AiQuerySpec = {
        source: "transactions",
        category: filter?.category,
        account: filter?.account,
        titleContains: filter?.titleContains,
        type: filter?.type ?? "expense",
        dateFrom: filter?.dateFrom,
        dateTo: filter?.dateTo,
        groupBy: "none",
        metric: "sum",
        order: "desc",
        limit: 31,
      };
      const subjectLabel = filterLabel(filter) || (filter?.category ?? "pengeluaran");
      const periodText = filter?.periodLabel ?? "periode sebelumnya";
      let reply = "";
      let result: AiQueryResult | null = null;
      let newFilter = filter;
      if (stateKind === "detail_items" && selectedDate) {
        result = await executeAiQuerySpecStructured(userId, { ...baseSpec, dateFrom: selectedDate, dateTo: selectedDate, sort: "amount" }, categories, accounts);
        const lines = result.txs.slice().sort((a, b) => b.amount - a.amount)
          .map((t) => `• ${t.title}: ${formatIDR(t.amount)} (akun ${t.account})`);
        reply = result.txs.length > 0
          ? [`*Yang dibeli ${formatIndonesianDate(selectedDate)} (${subjectLabel}):*`, "", ...lines, "", `*Total: ${formatIDR(result.total)}* (${result.count} transaksi)`].join("\n")
          : `Tidak ada transaksi ${subjectLabel} pada ${formatIndonesianDate(selectedDate)}.`;
      } else if (stateKind === "most_expensive") {
        const spec = selectedDate
          ? { ...baseSpec, dateFrom: selectedDate, dateTo: selectedDate, metric: "max" as const, sort: "amount" as const, limit: 5 }
          : { ...baseSpec, metric: "max" as const, sort: "amount" as const, limit: 5 };
        result = await executeAiQuerySpecStructured(userId, spec, categories, accounts);
        const top = result.txs.slice().sort((a, b) => b.amount - a.amount)[0];
        reply = top
          ? `Yang paling mahal ${selectedDate ? `pada ${formatIndonesianDate(selectedDate)}` : `(${periodText})`}: *${top.title}* ${formatIDR(top.amount)} (${formatIndonesianDate(top.date)}, kategori ${top.category}, akun ${top.account}).`
          : `Belum ada transaksi ${subjectLabel} pada ${periodText}.`;
      } else if (stateKind === "accounts_used") {
        const spec = selectedDate
          ? { ...baseSpec, dateFrom: selectedDate, dateTo: selectedDate, groupBy: "account" as const }
          : { ...baseSpec, groupBy: "account" as const };
        result = await executeAiQuerySpecStructured(userId, spec, categories, accounts);
        const lines = result.groups.map((g) => `• ${g.key}: ${formatIDR(g.total)} (${g.count}x)`);
        reply = lines.length > 0
          ? [`*Akun yang dipakai (${subjectLabel}${selectedDate ? `, ${formatIndonesianDate(selectedDate)}` : `, ${periodText}`}):*`, "", ...lines, "", `*Total: ${formatIDR(result.total)}*`].join("\n")
          : `Belum ada transaksi ${subjectLabel} pada ${periodText}.`;
      } else if (stateKind === "total_all") {
        result = await executeAiQuerySpecStructured(userId, baseSpec, categories, accounts);
        reply = `Total ${subjectLabel} ${periodText}: *${formatIDR(result.total)}* (${result.count} transaksi).`;
      } else if (stateKind === "previous_period" && filter?.dateFrom && filter?.dateTo) {
        const span = (daysBetweenIso(filter.dateFrom, filter.dateTo) ?? 0) + 1;
        const isMonth = /bulan|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember/i.test(filter.periodLabel ?? "") && span >= 28;
        let prevFrom: string;
        let prevTo: string;
        let prevLabel: string;
        if (isMonth) {
          const [y, m] = filter.dateFrom.split("-").map(Number);
          const prev = new Date(Date.UTC(y, m - 2, 1));
          prevFrom = prev.toISOString().slice(0, 10);
          prevTo = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10);
          prevLabel = `${HISTORY_MONTH_NAMES[prev.getUTCMonth()]} ${prev.getUTCFullYear()}`;
        } else {
          prevTo = shiftDateString(filter.dateFrom, -1);
          prevFrom = shiftDateString(prevTo, -(span - 1));
          prevLabel = `${formatIndonesianDate(prevFrom)} s.d. ${formatIndonesianDate(prevTo)}`;
        }
        result = await executeAiQuerySpecStructured(userId, { ...baseSpec, dateFrom: prevFrom, dateTo: prevTo }, categories, accounts);
        newFilter = { ...filter, dateFrom: prevFrom, dateTo: prevTo, periodLabel: prevLabel };
        reply = `${subjectLabel} periode sebelumnya (${prevLabel}): *${formatIDR(result.total)}* (${result.count} transaksi).`;
      } else if (stateKind === "compare_month" && filter?.dateFrom) {
        const other = explicitPeriodFromQuestion(message, getTodayJakarta());
        if (other) {
          const current = await executeAiQuerySpecStructured(userId, baseSpec, categories, accounts);
          const compared = await executeAiQuerySpecStructured(userId, { ...baseSpec, dateFrom: other.dateFrom, dateTo: other.dateTo }, categories, accounts);
          result = current;
          const diff = current.total - compared.total;
          reply = [
            `*Perbandingan ${subjectLabel}:*`,
            `• ${periodText}: ${formatIDR(current.total)} (${current.count} transaksi)`,
            `• ${other.periodLabel}: ${formatIDR(compared.total)} (${compared.count} transaksi)`,
            "",
            diff === 0 ? "Totalnya sama." : `${periodText} ${diff > 0 ? "lebih besar" : "lebih kecil"} ${formatIDR(Math.abs(diff))} dibanding ${other.periodLabel}.`,
          ].join("\n");
        }
      }
      if (reply && result) {
        const state = buildAiState({
          topic: conversation.topicQuestion,
          filter: newFilter,
          intent: stateKind,
          selected: conversation.state?.selected ?? (selectedDate ? { date: selectedDate, index: null, ids: result.txs.map((t) => t.id) } : undefined),
          subRequests: requestedSubRequests(message),
          tools: ["query_transactions"],
          summary: reply,
          refs: result.txs.map((t) => t.id).filter(Boolean),
        });
        return {
          reply,
          parsedLog: {
            command: "ai_unknown_question",
            answered: true,
            querySource: `state_followup_${stateKind}`,
            question: message.slice(0, 500),
            topicQuestion: conversation.topicQuestion,
            filter: newFilter as unknown as JsonValue,
            state: state as unknown as JsonValue,
            aiLog: buildAiLog({ intent: stateKind, routing: "state_followup", tools: [{ name: "query_transactions", status: result.count > 0 ? "ok" : "empty" }], subRequests: requestedSubRequests(message), answered: requestedSubRequests(message), latencyMs: Date.now() - startedAt, aiCalls, deterministic: aiCalls.length === 0 }),
            answer: reply.slice(0, 3500),
            dates: selectedDate ? [selectedDate] : extractAnswerDates(reply),
          },
        };
      }
    } catch (_error) {
      // Jatuh ke jalur AI umum (state tetap masuk konteks planner).
    }
  }

  // Follow-up daftar tanggal subjek konteks ("tanggal brp aja" sesudah
  // "brp kali beli Indomie bulan ini", laporan 2026-12-25 17.20):
  // filter + periode topik sebelumnya dipakai apa adanya, jawab tanggal
  // yang ada transaksinya saja secara deterministik. Tanpa konteks,
  // klarifikasi ramah di atas sudah menangani (bukan error format).
  if (isDateListFollowUp(message) && conversation) {
    try {
      const filter = conversation.filter ??
        deriveFilterFromQuestion(conversation.topicQuestion, getTodayJakarta(), categories.map((c) => c.name), accounts.map((a) => a.name));
      const period = filter?.dateFrom
        ? { start: filter.dateFrom, end: shiftDateString(filter.dateTo ?? getTodayJakarta(), 1), label: filter.periodLabel ?? "periode sebelumnya" }
        : periodFromConversation(conversation.topicQuestion);
      const rangeStart = period.start;
      // Periode berjalan tidak boleh melewati hari ini (konteks lama bisa
      // menyimpan dateTo akhir bulan dari spec AI yang mengarang).
      const today = getTodayJakarta();
      let rangeEnd = shiftDateString(period.end, -1);
      if (rangeEnd > today && !/lalu/.test(period.label)) rangeEnd = today;
      const built = await buildTransactionDateListReply(
        userId,
        filter,
        { start: rangeStart, end: rangeEnd, label: period.label },
        categories,
        accounts,
      );
      return {
        reply: built.reply,
        parsedLog: {
          command: "ai_unknown_question",
          answered: true,
          querySource: "date_list_followup",
          question: message.slice(0, 500),
          topicQuestion: conversation.topicQuestion,
          filter: { ...(filter ?? {}), dateFrom: rangeStart, dateTo: rangeEnd, periodLabel: period.label } as unknown as JsonValue,
          state: buildAiState({ topic: conversation?.topicQuestion ?? message.slice(0, 500), filter: { ...(filter ?? {}), dateFrom: rangeStart, dateTo: rangeEnd, periodLabel: period.label }, intent: "follow_up", selected: conversation?.state?.selected, subRequests: requestedSubRequests(message), tools: ["query_transactions"], summary: built.reply }) as unknown as JsonValue,
          answer: built.reply.slice(0, 3500),
          dates: built.lastTxDate ? [built.lastTxDate] : [],
        },
      };
    } catch (_error) {
      // Jatuh ke jalur AI umum di bawah (filter tetap dipaksakan ke spec).
    }
  }

  // Rincian per tanggal dari topik sebelumnya ("jabarkan tanggal nya dari
  // awal sampai sekarang", "bikin list tanggal nya 1-24 berikut jumlah
  // pengeluaran nya" sesudah "total momoyo bulan ini"): filter entitas +
  // periode sebelumnya dipakai apa adanya dan daftarnya disajikan
  // deterministik lengkap terurut naik — bukan semua pengeluaran, bukan
  // ditulis ulang AI yang bisa menghilangkan/menukar tanggal.
  if (dateReq) {
    try {
      const explicit = deriveFilterFromQuestion(message, getTodayJakarta(), categories.map((c) => c.name), accounts.map((a) => a.name));
      const explicitEntity = explicit && (explicit.titleContains || explicit.category || explicit.account) &&
        (explicit.titleContains?.toLowerCase() !== conversation?.filter?.titleContains?.toLowerCase() ||
          explicit.category !== conversation?.filter?.category);
      const explicitReset = /\b(semua|seluruh|keseluruhan|tanpa filter)\b/.test(message.toLowerCase()) &&
        /\b(pengeluaran|pemasukan|transaksi)\b/.test(message.toLowerCase()) && !explicitEntity;
      const filter: AiConversationFilter | null = explicitReset ? null : explicitEntity
        ? { ...explicit, dateFrom: explicit.dateFrom ?? conversation?.filter?.dateFrom, dateTo: explicit.dateTo ?? conversation?.filter?.dateTo, periodLabel: explicit.periodLabel ?? conversation?.filter?.periodLabel }
        : conversation?.filter ?? explicit;
      const period = filter?.dateFrom
        ? { start: filter.dateFrom, end: shiftDateString(filter.dateTo ?? getTodayJakarta(), 1), label: filter.periodLabel ?? "periode sebelumnya" }
        : periodFromConversation(conversation?.topicQuestion ?? message);
      let rangeStart = period.start;
      let rangeEnd = shiftDateString(period.end, -1);
      // Tanpa rentang eksplisit, periode berjalan berhenti hari ini —
      // konteks lama bisa menyimpan dateTo akhir bulan dari spec AI.
      if (!dateReq.rangeStartDay && rangeEnd > getTodayJakarta() && !/lalu/.test(period.label)) {
        rangeEnd = getTodayJakarta();
      }
      if (dateReq.rangeStartDay && dateReq.rangeEndDay) {
        const [y, m] = rangeStart.split("-").map(Number);
        const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
        const pad = (n: number) => String(Math.min(n, daysInMonth)).padStart(2, "0");
        rangeStart = `${y}-${String(m).padStart(2, "0")}-${pad(dateReq.rangeStartDay)}`;
        rangeEnd = `${y}-${String(m).padStart(2, "0")}-${pad(dateReq.rangeEndDay)}`;
      }
      const built = await buildDailyBreakdownReply(
        userId,
        filter,
        { start: rangeStart, end: rangeEnd, label: period.label },
        categories,
        accounts,
      );
      return {
        reply: built.reply,
        parsedLog: {
          command: "ai_unknown_question",
          answered: true,
          querySource: "daily_breakdown_followup",
          question: message.slice(0, 500),
          topicQuestion: conversation?.topicQuestion ?? message.slice(0, 500),
          filter: { ...(filter ?? {}), dateFrom: rangeStart, dateTo: rangeEnd, periodLabel: period.label } as unknown as JsonValue,
          state: buildAiState({ topic: conversation?.topicQuestion ?? message.slice(0, 500), filter: { ...(filter ?? {}), dateFrom: rangeStart, dateTo: rangeEnd, periodLabel: period.label }, intent: "follow_up", selected: conversation?.state?.selected, subRequests: requestedSubRequests(message), tools: ["query_transactions"], summary: built.reply }) as unknown as JsonValue,
          answer: built.reply.slice(0, 3500),
          dates: built.lastTxDate ? [built.lastTxDate] : [],
        },
      };
    } catch (_error) {
      // Jatuh ke jalur AI umum di bawah (filter tetap dipaksakan ke spec).
    }
  }

  // Jalur AI-pertama dengan angka pasti dari backend:
  // (a) saran bertahan sampai akhir bulan/gajian — AI bernalar menyusun
  //     strategi dari fakta saldo/sisa hari/rata-rata/kategori terbesar;
  // (b) lanjutan rincian pendek ("per kategori", "per akun", ...) — AI
  //     menyajikan + menafsirkan agregat deterministik periode konteks.
  // Deterministik hanya penghitung angka + jaring pengaman bila AI gagal.
  const breakdownKind = breakdownFollowUpKind(message);
  if (isSurvivalAdviceQuestion(message) || breakdownKind) {
    try {
      const carriedFilter = conversation?.filter ?? null;
      // Periode yang disebut eksplisit di pesan sekarang menang atas
      // periode topik sebelumnya ("rincian per kategori bulan lalu").
      const explicitPeriod = /\b(bulan|bln|minggu) (ini|lalu)\b|\b\d+ hari terakhir\b|\b(kmrn|kemarin)\b/.test(message.toLowerCase());
      const breakdownPeriod = explicitPeriod
        ? periodFromConversation(message)
        : carriedFilter?.dateFrom
        ? { start: carriedFilter.dateFrom, end: shiftDateString(carriedFilter.dateTo ?? getTodayJakarta(), 1), label: carriedFilter.periodLabel ?? "periode sebelumnya" }
        : periodFromConversation(conversation?.topicQuestion ?? message);
      const built = isSurvivalAdviceQuestion(message)
        ? await buildSurvivalFacts(userId)
        : await buildBreakdownFacts(
          userId,
          breakdownKind!,
          breakdownPeriod,
          categories,
          accounts,
          carriedFilter,
        );
      const aiContext = [
        AI_BASE_KNOWLEDGE,
        conversationText ? `Konteks percakapan sebelumnya:\n${conversationText}` : "",
        built.facts,
        isSurvivalAdviceQuestion(message)
          ? "Instruksi: user minta saran agar bisa bertahan. Bernalarlah dari fakta pasti di atas: nilai apakah saldo cukup dengan pola sekarang, sebut batas aman belanja per hari, kategori mana yang paling realistis ditekan dan berapa penghematannya, serta risiko bila pola diteruskan. Konkret, realistis, Bahasa Indonesia santai, format WhatsApp, jangan mengarang angka di luar fakta."
          : "Instruksi: user meminta rincian lanjutan dari topik sebelumnya (filter aktif di konteks tetap berlaku, jangan melebar ke semua pengeluaran). Sajikan rincian dari fakta pasti di atas dengan rapi TANPA menghilangkan baris tanggal/kategori mana pun dan tanpa mengubah urutan tanggal, soroti yang terbesar/terpenting dan artinya singkat. Jangan mengarang angka di luar fakta.",
      ].filter(Boolean).join("\n\n").slice(0, 8000);
      const ai = await askHematWoiAi(message, aiContext, fetch, { retries: 1 });
      if (ai.meta) aiCalls.push(ai.meta);
      const reply = ai.ok ? formatWhatsAppText(ai.answer, { maxEmoji: 2 }) : built.fallbackReply;
      return {
        reply,
        parsedLog: {
          command: "ai_unknown_question",
          answered: true,
          querySource: isSurvivalAdviceQuestion(message) ? "survival_advice" : "breakdown_followup",
          aiUsed: ai.ok,
          ...(ai.ok ? {} : { reason: ai.reason }),
          aiLog: buildAiLog({ intent: isSurvivalAdviceQuestion(message) ? "survival_advice" : "follow_up", routing: "direct", tools: [{ name: "query_transactions", status: "ok" }], subRequests: requestedSubRequests(message), answered: requestedSubRequests(message), latencyMs: Date.now() - startedAt, aiCalls, deterministic: !ai.ok }),
          question: message.slice(0, 500),
          topicQuestion: isSurvivalAdviceQuestion(message) ? message.slice(0, 500) : (conversation?.topicQuestion ?? message.slice(0, 500)),
          filter: (isSurvivalAdviceQuestion(message) ? null : conversation?.filter ?? null) as unknown as JsonValue,
          state: buildAiState({ topic: isSurvivalAdviceQuestion(message) ? message.slice(0, 500) : (conversation?.topicQuestion ?? message.slice(0, 500)), filter: isSurvivalAdviceQuestion(message) ? null : conversation?.filter ?? null, intent: isSurvivalAdviceQuestion(message) ? "survival_advice" : "follow_up", selected: conversation?.state?.selected, subRequests: requestedSubRequests(message), tools: ["query_transactions"], summary: reply }) as unknown as JsonValue,
          answer: reply.slice(0, 1200),
          dates: extractAnswerDates(reply),
        },
      };
    } catch (_error) {
      // Jatuh ke jalur AI umum di bawah.
    }
  }

  let context = "";
  if (isSmallTalkOrCapability(message) && !isFollowUp) {
    // Sapaan/kemampuan/luar cakupan: satu tahap konteks ramping, tanpa
    // konteks keuangan penuh 8rb karakter (hemat token, tetap natural).
    context = [
      "Kamu asisten keuangan pribadi user di WhatsApp (HematWoi). Jawab Bahasa Indonesia santai, singkat, format WhatsApp murni (*bold* satu bintang, daftar •, tanpa heading/tabel/**, emoji maks 1-2).",
      `Tanggal hari ini: ${getTodayJakarta()} (Asia/Jakarta).`,
      "Kemampuanmu: mencatat transaksi lewat perintah (mis. *makan siang 25rb cash*), menjawab pertanyaan data keuangan user sendiri (total per periode/kategori/akun, terakhir beli apa, paling boros, perbandingan periode, sisa budget, saran bertahan sampai akhir bulan/gajian), dan rincian lanjutan per kategori/akun/tanggal dari topik sebelumnya. Ketik *menu* untuk daftar perintah.",
      "Di luar keuangan: jawab sangat singkat bila umum, lalu arahkan kembali ke keuangan dengan sopan. Jangan mengarang data keuangan; bila user bertanya data, minta sebutkan yang dicari.",
    ].join("\n");
  } else try {
    context = await buildAiFinanceContext(userId);
  } catch (_error) {
    context = `Tanggal hari ini: ${getTodayJakarta()} (Asia/Jakarta). Data keuangan sedang tidak terbaca.`;
  }
  if (isSmallTalkOrCapability(message) && !isFollowUp) {
    // Konteks ramping apa adanya (tanpa pengetahuan dasar penuh).
  } else if (conversationText) {
    context = [
      AI_BASE_KNOWLEDGE,
      `Konteks percakapan sebelumnya (pakai hanya bila pertanyaan sekarang merujuk ke sini, mis. 'itu/tadi/nya/berapa hari lalu'; pertanyaan mandiri jawab mandiri):\n${conversationText}`,
      "",
      context,
    ].join("\n").slice(0, 8000);
  } else {
    context = `${AI_BASE_KNOWLEDGE}\n\n${context}`.slice(0, 8000);
  }

  // Dua tahap untuk pertanyaan data: AI mengeluarkan query spec JSON,
  // backend memvalidasi allowlist + mengeksekusi read-only, lalu AI
  // menjawab dari hasil query + konteks ringkas. Sapaan/umum satu tahap.
  // Spec tidak valid/di luar allowlist jatuh ke jawaban konteks biasa.
  let querySource: string | null = null;
  let executedFilter: AiConversationFilter | null = null;
  let planTools: string[] = [];
  let planResults: AiQueryResult[] = [];
  let selectedState: AiConversationState["selected"] | undefined;
  const subRequests = [...new Set([...requestedSubRequests(message)])];
  if (needsDataQuery(message)) {
    try {
      let plan = precomputedPlan;
      if (!plan) {
        const prompt = buildAiQuerySpecPrompt(
          message,
          getTodayJakarta(),
          categories.map((c) => c.name),
          accounts.map((a) => a.name),
          conversationText,
        );
        const stage1 = await askHematWoiAi(prompt.question, prompt.context);
        if (stage1.meta) aiCalls.push(stage1.meta);
        plan = stage1.ok ? parseAiQueryPlan(stage1.answer) : null;
      }
      if (plan) {
        for (const part of plan.mustAnswer) if (!subRequests.includes(part)) subRequests.push(part);
        planTools = plan.tools;
        const explicitPeriod = explicitPeriodFromQuestion(message, getTodayJakarta());
        let prevResult: AiQueryResult | null = null;
        for (let i = 0; i < plan.steps.length; i++) {
          let spec = plan.steps[i];
          if (spec.source === "none") continue;
          // Follow-up: filter state/topik sebelumnya dipaksakan
          // deterministik, walau planner membuangnya. Topik baru menang.
          if (isFollowUp && conversation?.filter) {
            spec = mergeCarriedFilter(spec, conversation.filter, message, categories.map((c) => c.name), accounts.map((a) => a.name));
          }
          // Periode eksplisit dihitung pasti menimpa tebakan planner
          // (bulan ini 1..hari ini, November = bulan itu penuh).
          if (explicitPeriod && spec.source === "transactions" && spec.dateFrom !== "$prev.topDate") {
            spec = { ...spec, dateFrom: explicitPeriod.dateFrom, dateTo: explicitPeriod.dateTo };
          }
          if (spec.dateFrom === "$prev.topDate" || spec.dateTo === "$prev.topDate") {
            if (!prevResult?.topDate) continue;
            spec = {
              ...spec,
              dateFrom: spec.dateFrom === "$prev.topDate" ? prevResult.topDate : spec.dateFrom,
              dateTo: spec.dateTo === "$prev.topDate" ? prevResult.topDate : spec.dateTo,
            };
          }
          if (i === 0) {
            executedFilter = filterFromSpec(
              spec,
              explicitPeriod?.periodLabel ?? (isFollowUp ? conversation?.filter?.periodLabel : deriveFilterFromQuestion(message, getTodayJakarta(), categories.map((c) => c.name), accounts.map((a) => a.name))?.periodLabel),
            );
          }
          const result = await executeAiQuerySpecStructured(userId, spec, categories, accounts);
          planResults.push(result);
          prevResult = result;
          querySource = spec.source;
          if (result.topDate) {
            selectedState = { date: result.topDate, index: null, ids: [], total: result.topTotal, count: result.topCount };
          }
        }
        // Answer completeness: detail diminta tapi belum ada detail
        // transaksi tanggal terpilih -> satu putaran tool tambahan,
        // bukan minta user mengulang.
        const wantsDetail = subRequests.some((x) => /detail/.test(x));
        const hasDetail = planResults.some((r) => r.txs.length > 0 && selectedState?.date && r.txs.every((t) => t.date === selectedState!.date));
        if (hasDetail && selectedState?.date) {
          const detail = planResults.find((r) => r.txs.length > 0 && r.txs.every((t) => t.date === selectedState!.date))!;
          selectedState = { ...selectedState, ids: detail.txs.map((t) => t.id).filter(Boolean), total: detail.total, count: detail.count };
        }
        if (wantsDetail && selectedState?.date && !hasDetail && executedFilter) {
          const detailSpec: AiQuerySpec = {
            source: "transactions",
            category: executedFilter.category,
            account: executedFilter.account,
            titleContains: executedFilter.titleContains,
            type: executedFilter.type ?? "expense",
            dateFrom: selectedState.date,
            dateTo: selectedState.date,
            groupBy: "none",
            metric: "sum",
            order: "desc",
            sort: "amount",
            limit: 31,
          };
          const detail = await executeAiQuerySpecStructured(userId, detailSpec, categories, accounts);
          planResults.push(detail);
          planTools.push("query_transactions");
          selectedState = { ...selectedState, ids: detail.txs.map((t) => t.id).filter(Boolean), total: detail.total, count: detail.count };
        }
        if (planResults.length > 0) {
          context = [
            `Instruksi menjawab: jawab SEMUA sub-permintaan user (${subRequests.join(", ") || "pertanyaan utama"}) dari Hasil query database di bawah, angka persis, sebut periode. Detail transaksi wajib ditampilkan, jangan hanya tanggal+total. Bila hasil query kosong, katakan kosong berdasarkan hasil query. Jangan mengarang, jangan tambah laporan tak diminta. Format WhatsApp murni (*bold* satu bintang, daftar •, tanpa heading/tabel/**, emoji maks 1-2), tanpa header/branding.`,
            ...planResults.map((r, i) => `Hasil query langkah ${i + 1}:
${r.text}`),
            "",
            "Konteks ringkas tambahan:",
            `${AI_BASE_KNOWLEDGE.slice(0, 1400)}\n${AI_BASE_KNOWLEDGE.split("\n").at(-1)}\n${context.replace(AI_BASE_KNOWLEDGE, "").slice(0, 4500)}`,
          ].join("\n").slice(0, 8000);
        }
      }
    } catch (_error) {
      querySource = null; // jatuh ke jawaban konteks biasa
    }
  }

  const ai = await askHematWoiAi(message, context);
  if (ai.meta) aiCalls.push(ai.meta);
  if (ai.ok) {
    let reply = formatWhatsAppText(ai.answer, { maxEmoji: 2 });
    // Validator kelengkapan sebelum kirim: tanggal terpilih, total, dan
    // detail transaksi yang diminta wajib ada di jawaban; yang hilang
    // dilengkapi deterministik dari hasil tool (bukan karangan model).
    const missing: string[] = [];
    const detailResult = selectedState?.date
      ? planResults.find((r) => r.txs.length > 0 && r.txs.every((t) => t.date === selectedState!.date))
      : undefined;
    if (selectedState?.date && subRequests.some((x) => /detail/.test(x)) && detailResult) {
      const missingTitles = detailResult.txs.filter((t) => !reply.toLowerCase().includes(t.title.toLowerCase()));
      if (missingTitles.length > 0) {
        missing.push("detail transaksi");
        const lines = detailResult.txs.slice().sort((a, b) => b.amount - a.amount)
          .map((t) => `• ${t.title}: ${formatIDR(t.amount)} (akun ${t.account})`);
        reply = `${reply}\n\n*Detail ${formatIndonesianDate(selectedState.date)}:*\n${lines.join("\n")}\n\n*Total: ${formatIDR(detailResult.total)}* (${detailResult.count} transaksi)`;
      }
      if (!reply.includes(formatIDR(detailResult.total).replace("Rp", ""))) missing.push("total");
    }
    const finalFilter = executedFilter ?? (isFollowUp ? conversation?.filter ?? null : deriveFilterFromQuestion(message, getTodayJakarta(), categories.map((c) => c.name), accounts.map((a) => a.name)));
    const topicQuestion = isFollowUp && conversation && !correctionInfo ? conversation.topicQuestion : message.slice(0, 500);
    const state = buildAiState({
      topic: topicQuestion,
      filter: finalFilter,
      intent: correctionInfo ? "correction" : isFollowUp ? "follow_up" : "question",
      selected: selectedState ?? (isFollowUp && !correctionInfo ? conversation?.state?.selected : { date: null, index: null, ids: [] }),
      subRequests,
      tools: planTools,
      summary: reply,
      refs: planResults.flatMap((r) => r.txs.map((t) => t.id)).filter(Boolean),
      correction: correctionInfo ? { ofText: correctionInfo.ofText, changes: { question: correctionInfo.correctedQuestion }, at: new Date().toISOString() } : null,
    });
    return {
      reply,
      parsedLog: {
        command: "ai_unknown_question",
        answered: true,
        querySource,
        question: message.slice(0, 500),
        topicQuestion,
        filter: finalFilter as unknown as JsonValue,
        state: state as unknown as JsonValue,
        aiLog: buildAiLog({
          intent: correctionInfo ? "correction" : isFollowUp ? "follow_up" : "question",
          isCorrection: !!correctionInfo,
          routing: planResults.length > 0 ? "planner" : "direct",
          tools: planTools.map((name) => ({ name, status: "ok" })),
          subRequests,
          answered: subRequests.filter((x) => !missing.includes(x)),
          missing,
          latencyMs: Date.now() - startedAt,
          aiCalls,
        }),
        answer: reply.slice(0, 3500),
        dates: selectedState?.date ? [selectedState.date, ...extractAnswerDates(reply)] : extractAnswerDates(reply),
      },
    };
  }
  console.log("[AI UNKNOWN FALLBACK]", { reason: ai.reason });
  // AI gagal (mis. limit token per menit) tapi ada konteks percakapan:
  // jawab dari konteks terakhir agar tetap nyambung, bukan pesan generik.
  if (isFollowUp && conversation) {
    const reply = [
      "AI lagi kena limit sebentar, tapi dari jawaban terakhir tadi:",
      "",
      conversation.answer.slice(0, 800),
      "",
      "Tanya lagi semenit lagi ya kalau mau dihitung/dijelaskan lebih lanjut.",
    ].join("\n");
    return {
      reply,
      parsedLog: { command: "ai_unknown_question", answered: false, reason: ai.reason, querySource: "conversation_context_fallback", question: message.slice(0, 500), topicQuestion: conversation.topicQuestion, filter: conversation.filter as unknown as JsonValue, answer: reply, dates: conversation.dates },
    };
  }
  return {
    reply: [
      "Maaf, AI sedang tidak bisa menjawab sekarang.",
      "",
      "Perintah yang dikenali tetap jalan. Ketik *menu* untuk bantuan, atau *ai* untuk contoh pertanyaan.",
    ].join("\n"),
    parsedLog: { command: "ai_unknown_question", answered: false, reason: ai.reason },
  };
}

function normalizeHistoryTitle(text: string): { normalized: string; words: string[] } {
  const normalized = text.toLowerCase().replace(/[^a-z0-9\s]/gi, " ").replace(/\s+/g, " ").trim();
  return { normalized, words: normalized ? normalized.split(" ") : [] };
}

function parseSmartTransactionMessage(message: string): ParsedSmartTransaction | ParsedTransactionError | null {
  // Pertanyaan bertanggal ("berapa jajan 22 November") bukan pencatatan:
  // angka tanggal tidak boleh terbaca nominal transaksi.
  if (/\b(berapa|brp|kapan|total|paling)\b/.test(message.toLowerCase()) &&
    /\b(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b/.test(message.toLowerCase())) return null;
  const parts = message.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;

  const firstToken = normalizeText(parts[0] ?? "");
  if (SMART_TRANSACTION_BLOCKED_COMMANDS.has(firstToken)) return null;

  let txDate = getTodayJakarta();
  let workParts = [...parts];
  const lastToken = workParts[workParts.length - 1];

  if (isDateToken(lastToken)) {
    const parsedDate = parseCustomDateToken(lastToken);
    if (!parsedDate) return { error: "INVALID_DATE" };
    txDate = parsedDate;
    workParts = workParts.slice(0, -1);
  }

  if (workParts.length < 2) return null;

  const amountSpan = findNaturalAmountSpan(workParts, 1);
  if (!amountSpan) return null;
  const amount = amountSpan.amount;

  const originalTitle = workParts.slice(0, amountSpan.start).join(" ").trim();
  if (!originalTitle) return null;
  const trailingTokens = workParts.slice(amountSpan.end);
  const accountName = trailingTokens.length > 0 ? trailingTokens.join(" ") : null;
  const title = cleanTransactionTitle(originalTitle, accountName ? [accountName] : []);
  console.log("[TITLE CLEAN]", { originalTitle, cleanedTitle: title });
  return { title, originalTitle, amount, accountName, date: txDate };
}

function isReservedCommand(message: string): boolean {
  const normalized = normalizeText(message);
  if (!normalized) return true;
  if (NATURAL_RESERVED_COMMANDS.has(normalized)) return true;
  for (const command of NATURAL_RESERVED_COMMANDS) {
    if (normalized.startsWith(`${command} `)) return true;
  }
  return false;
}

function detectNaturalTransactionType(message: string): NaturalTransactionType | null {
  const normalized = normalizeText(message);
  const incomeKeywords = ["gaji", "gajian", "dibayar", "dapat", "bonus", "masuk", "terima", "pemasukan"];
  const expenseKeywords = ["beli", "bayar", "jajan", "makan", "minum", "isi", "topup", "keluar", "pakai", "pake"];
  const transferKeywords = ["pindah", "transfer"];

  if (transferKeywords.some((keyword) => normalized.includes(keyword))) return "transfer";
  if (incomeKeywords.some((keyword) => normalized.includes(keyword))) return "income";
  if (expenseKeywords.some((keyword) => normalized.includes(keyword))) return "expense";
  return null;
}

function extractNaturalAmountFromText(message: string): number {
  const compact = message.toLowerCase().replace(/\s+/g, "");
  const withUnit = compact.match(/rp?(\d+[.,]?\d*)(rb|ribu|k|jt|juta)\b|(\d+[.,]?\d*)(rb|ribu|k|jt|juta)\b/i);
  if (withUnit) {
    const rawNumber = (withUnit[1] || withUnit[3] || "").replace(",", ".");
    const unit = (withUnit[2] || withUnit[4] || "").toLowerCase();
    const base = Number(rawNumber);
    if (!Number.isFinite(base) || base <= 0) return 0;
    if (unit === "rb" || unit === "ribu" || unit === "k") return Math.round(base * 1000);
    if (unit === "jt" || unit === "juta") return Math.round(base * 1000000);
  }

  const numeric = message.match(/rp?\s?(\d{1,3}(?:[.,]\d{3})+|\d+)/i);
  if (!numeric) return 0;
  const cleaned = numeric[1].replace(/[.,]/g, "");
  const amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.floor(amount);
}

const NATURAL_NOISE_WORDS = [
  "tadi",
  "barusan",
  "baru",
  "hari",
  "ini",
  "beli",
  "bayar",
  "jajan",
  "makan",
  "minum",
  "isi",
  "topup",
  "top",
  "up",
  "pakai",
  "pake",
  "pakaiin",
  "dari",
  "via",
  "lewat",
  "ke",
  "masuk",
  "keluar",
  "dibayar",
  "dapat",
  "terima",
  "gaji",
  "gajian",
  "bonus",
  "uang",
  "buat",
  "untuk",
  "di",
  "deh",
  "dong",
  "nih",
];

function normalizeTitleText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s/]/gi, " ").replace(/\s+/g, " ").trim();
}

function isAmountToken(token: string): boolean {
  const normalized = token.toLowerCase().replace(/[()]/g, "").trim();
  if (!normalized) return false;
  return isAmountLike(normalized);
}

function isAmountLike(value: string): boolean {
  const input = String(value ?? "").trim().toLowerCase();
  if (!input || isDateLike(input)) return false;
  if (!/^(?:rp\s*)?\d+(?:[.,]\d+)?\s*(?:rb|rbu|ribu|k|jt|juta|m)?$/.test(input)) return false;
  return parseAmount(input) > 0;
}

type ExplicitCategoryPrefixResult = {
  category: { id: string; name: string; type: string };
  matchedText: string;
  remainingText: string;
} | null;

function findExplicitCategoryPrefix(input: {
  text: string;
  categories: Array<{ id: string; name: string; type: string }>;
}): ExplicitCategoryPrefixResult {
  const normalized = normalizeText(input.text);
  if (!normalized) return null;
  const sortedCategories = [...input.categories]
    .map((category) => ({ ...category, normalizedName: normalizeText(category.name) }))
    .filter((category) => Boolean(category.normalizedName))
    .sort((a, b) => b.normalizedName.length - a.normalizedName.length);

  for (const category of sortedCategories) {
    const escaped = category.normalizedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = normalized.match(new RegExp(`^${escaped}(?:\\s+|$)`, "i"));
    if (!match) continue;
    const matchedText = match[0].trim();
    const remainingText = normalized.slice(match[0].length).trim();
    return {
      category: { id: category.id, name: category.name, type: category.type },
      matchedText,
      remainingText,
    };
  }

  return null;
}

async function getUserCategories(userId: string): Promise<Array<{ id: string; name: string; type: string }>> {
  const { data, error } = await supabase.from("categories").select("id,name,type").eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).map((row: Record<string, JsonValue>) => ({
    id: String(row.id ?? ""),
    name: String(row.name ?? ""),
    type: String(row.type ?? "expense"),
  })).filter((category) => category.id && category.name);
}

function cleanTransactionTitle(originalTitle: string, accountNames: string[]): string {
  const fallbackTitle = normalizeTitleText(originalTitle);
  if (!fallbackTitle) return "";
  let title = ` ${fallbackTitle} `;

  for (const accountName of accountNames.sort((a, b) => b.length - a.length)) {
    const normalizedAccount = normalizeTitleText(accountName);
    if (!normalizedAccount) continue;
    const escaped = normalizedAccount.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    title = title.replace(new RegExp(`\\b${escaped}\\b`, "gi"), " ");
  }

  const tokens = title.split(/\s+/).filter(Boolean);
  const keptTokens = tokens.filter((token) => !isAmountToken(token) && !isDateToken(token) && !NATURAL_NOISE_WORDS.includes(token));
  const cleanedTitle = keptTokens.join(" ")
    .replace(/\b\d{1,2}\/\d{1,2}\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return cleanedTitle || fallbackTitle;
}

function removeCategoryPrefixFromTitle(rawText: string, categoryName: string): string {
  const fallbackTitle = normalizeTitleText(rawText);
  const normalizedCategory = normalizeTitleText(categoryName);
  if (!fallbackTitle || !normalizedCategory) return fallbackTitle;

  const titleWords = fallbackTitle.split(/\s+/).filter(Boolean);
  const categoryWords = normalizedCategory.split(/\s+/).filter(Boolean);
  if (categoryWords.length === 0 || titleWords.length < categoryWords.length) return fallbackTitle;

  const hasCategoryPrefix = categoryWords.every((word, index) => titleWords[index] === word);
  if (!hasCategoryPrefix) return fallbackTitle;

  return titleWords.slice(categoryWords.length).join(" ").trim();
}

function cleanTransactionTitleWithCategoryPrefix(
  originalTitle: string,
  accountNames: string[],
  categoryName: string,
): string {
  const fallbackTitle = cleanTransactionTitle(originalTitle, accountNames);
  const titleWithoutCategory = removeCategoryPrefixFromTitle(originalTitle, categoryName);
  const sourceTitle = titleWithoutCategory || fallbackTitle;
  let title = ` ${sourceTitle} `;

  for (const accountName of accountNames.sort((a, b) => b.length - a.length)) {
    const normalizedAccount = normalizeTitleText(accountName);
    if (!normalizedAccount) continue;
    const escaped = normalizedAccount.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    title = title.replace(new RegExp(`\\b${escaped}\\b`, "gi"), " ");
  }

  const tokens = title.split(/\s+/).filter(Boolean);
  const keptTokens = tokens.filter((token) => !isAmountToken(token) && !isDateToken(token));
  const cleanedTitle = keptTokens.join(" ")
    .replace(/\b\d{1,2}\/\d{1,2}\b/g, " ")
    .replace(/\s+/g, " ")
    .trim() || fallbackTitle;

  console.log("[CATEGORY PREFIX REMOVED]", {
    categoryName,
    originalTitle,
    cleanedTitle,
  });
  return cleanedTitle;
}

function extractAccountFromNaturalText(message: string, accounts: Array<{ id: string; name: string; type: string }>): { id: string; name: string; type: string } | null {
  const normalized = ` ${normalizeText(message)} `;
  const sorted = [...accounts].sort((a, b) => b.name.length - a.name.length);
  for (const account of sorted) {
    const pattern = new RegExp(`\\b${account.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(normalized)) return account;
  }
  return null;
}

function parseNaturalTransactionMessage(
  message: string,
  accounts: Array<{ id: string; name: string; type: string }>,
): ParsedNaturalTransaction | ParsedTransactionError | null {
  if (isReservedCommand(message)) return null;

  let date = getTodayJakarta();
  const parts = message.trim().split(/\s+/).filter(Boolean);
  const lastToken = parts[parts.length - 1] ?? "";
  if (isDateToken(lastToken)) {
    const parsedDate = parseCustomDateToken(lastToken);
    if (!parsedDate) return { error: "INVALID_DATE" };
    date = parsedDate;
  }

  const type = detectNaturalTransactionType(message);
  if (!type || type === "transfer") return null;
  const amount = extractNaturalAmountFromText(message);
  if (amount <= 0) return null;
  const account = extractAccountFromNaturalText(message, accounts);
  const accountNames = accounts.map((a) => a.name);
  const originalTitle = message;
  const title = cleanTransactionTitle(originalTitle, accountNames);
  console.log("[TITLE CLEAN]", { originalTitle, cleanedTitle: title });
  if (!title) return null;
  return { type, accountName: account?.name ?? null, amount, title, originalTitle, date };
}

function findBestCategoryFromHistory(inputTitle: string, rows: Array<Record<string, JsonValue>>): { categoryId: string; score: number } | null {
  const input = normalizeHistoryTitle(inputTitle);
  if (!input.normalized) return null;

  let best: { categoryId: string; score: number } | null = null;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const title = String(row.title ?? "");
    const categoryId = String(row.category_id ?? "").trim();
    if (!title || !categoryId) continue;

    const history = normalizeHistoryTitle(title);
    if (!history.normalized) continue;

    let score = 0;
    if (history.normalized === input.normalized) score = 100;
    else if (history.normalized.includes(input.normalized)) score = 80;
    else if (input.normalized.includes(history.normalized)) score = 70;

    const overlapCount = input.words.filter((word) => history.words.includes(word)).length;
    score += overlapCount * 10;
    score += Math.max(0, 5 - i * 0.05);

    if (!best || score > best.score) {
      best = { categoryId, score };
    }
  }

  if (!best || best.score < 30) return null;
  return best;
}

async function findCategoryByTransactionHistory(userId: string, title: string): Promise<{ id: string; name: string; type: string } | null> {
  const { data, error } = await supabase
    .from("transactions")
    .select("title,category_id,type,inserted_at")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .not("category_id", "is", null)
    .not("title", "is", null)
    .in("type", ["income", "expense"])
    .order("inserted_at", { ascending: false })
    .limit(200);
  if (error) throw error;

  const best = findBestCategoryFromHistory(title, (data ?? []) as Array<Record<string, JsonValue>>);
  if (!best) return null;

  const { data: category, error: categoryError } = await supabase
    .from("categories")
    .select("id,name,type")
    .eq("id", best.categoryId)
    .eq("user_id", userId)
    .maybeSingle();
  if (categoryError) throw categoryError;
  return category;
}

async function findCategoryByKeyword(userId: string, keyword: string): Promise<{ id: string; name: string; type: string } | null> {
  const normalizedKeyword = normalizeText(keyword).trim();
  if (!normalizedKeyword) return null;

  const { data, error } = await supabase
    .from("categories")
    .select("id,name,type")
    .eq("user_id", userId)
    .order("name", { ascending: true });
  if (error) throw error;

  const categories = (data ?? []) as Array<Record<string, JsonValue>>;
  let match: { id: string; name: string; type: string } | null = null;

  for (const category of categories) {
    const categoryName = String(category.name ?? "").trim();
    const normalizedName = normalizeText(categoryName);
    if (!normalizedName) continue;
    if (normalizedName === normalizedKeyword) {
      match = { id: String(category.id), name: categoryName, type: String(category.type ?? "expense") };
      break;
    }
  }

  if (!match) {
    for (const category of categories) {
      const categoryName = String(category.name ?? "").trim();
      const normalizedName = normalizeText(categoryName);
      if (!normalizedName) continue;
      if (normalizedName.includes(normalizedKeyword) || normalizedKeyword.includes(normalizedName)) {
        match = { id: String(category.id), name: categoryName, type: String(category.type ?? "expense") };
        break;
      }
    }
  }

  console.log("[SMART CATEGORY KEYWORD]", {
    keyword: normalizedKeyword,
    matchedCategory: match ? { id: match.id, name: match.name, type: match.type } : null,
  });

  if (!match) {
    const candidate = matchUniqueName(keyword, categories.map(row => ({ id: String(row.id), name: String(row.name), type: String(row.type ?? "expense") })));
    if (candidate) return candidate;
  }
  return match;
}

async function getUserRecentTransactionsForLearning(userId: string): Promise<Array<Record<string, JsonValue>>> {
  const { data, error } = await supabase
    .from("transactions")
    .select("title,category_id,account_id,type,inserted_at")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .not("account_id", "is", null)
    .not("title", "is", null)
    .in("type", ["income", "expense"])
    .order("inserted_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as Array<Record<string, JsonValue>>;
}

async function getUserTitleMatchedTransactionsForLearning(userId: string, title: string): Promise<Array<Record<string, JsonValue>>> {
  const normalizedTitle = normalizeHistoryTitle(title).normalized;
  if (!normalizedTitle) return [];
  const { data, error } = await supabase
    .from("transactions")
    .select("title,category_id,account_id,type,inserted_at")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .not("account_id", "is", null)
    .not("title", "is", null)
    .in("type", ["income", "expense"])
    .ilike("title", `%${normalizedTitle}%`)
    .order("inserted_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as Array<Record<string, JsonValue>>;
}

function mergeLearningRows(...groups: Array<Array<Record<string, JsonValue>>>): Array<Record<string, JsonValue>> {
  const seen = new Set<string>();
  const rows: Array<Record<string, JsonValue>> = [];
  for (const group of groups) {
    for (const row of group) {
      const key = [row.title, row.category_id, row.account_id, row.type, row.inserted_at].map((value) => String(value ?? "")).join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push(row);
    }
  }
  return rows;
}

type AutoAccountPredictionReason = "title_match" | "category_match" | "fallback";
type AutoAccountPrediction = { account: { id: string; name: string; type: string }; reason: AutoAccountPredictionReason; score: number };

function getTitleMatchScore(input: { normalized: string; words: string[] }, history: { normalized: string; words: string[] }): number {
  if (!input.normalized || !history.normalized) return 0;
  if (history.normalized === input.normalized) return 100;
  if (history.normalized.includes(input.normalized) || input.normalized.includes(history.normalized)) return 50;

  const sharedKeywordCount = input.words.filter((word) => word.length >= 3 && history.words.includes(word)).length;
  return sharedKeywordCount > 0 ? sharedKeywordCount * 50 : 0;
}

function findBestAccountFromHistory(
  inputTitle: string,
  categoryId: string | null,
  txType: NaturalTransactionType | null,
  rows: Array<Record<string, JsonValue>>,
): { accountId: string; score: number; reason: AutoAccountPredictionReason; matches: Array<Record<string, JsonValue>>; scores: Map<string, number> } | null {
  const input = normalizeHistoryTitle(inputTitle);
  if (!input.normalized) return null;

  const titleScoreByAccount = new Map<string, number>();
  const categoryScoreByAccount = new Map<string, number>();
  const matches: Array<Record<string, JsonValue>> = [];

  for (const row of rows) {
    const historyTitle = String(row.title ?? "");
    const accountId = String(row.account_id ?? "").trim();
    if (!historyTitle || !accountId) continue;
    if (txType && String(row.type ?? "") !== txType) continue;

    const history = normalizeHistoryTitle(historyTitle);
    if (!history.normalized) continue;

    const titleScore = getTitleMatchScore(input, history);
    const categoryScore = categoryId && String(row.category_id ?? "") === categoryId ? 10 : 0;

    if (titleScore > 0) {
      const score = titleScore + categoryScore;
      titleScoreByAccount.set(accountId, (titleScoreByAccount.get(accountId) ?? 0) + score);
      matches.push({
        title: historyTitle,
        accountId,
        categoryId: String(row.category_id ?? ""),
        titleScore,
        categoryScore,
        score,
      });
    } else if (categoryScore > 0) {
      categoryScoreByAccount.set(accountId, (categoryScoreByAccount.get(accountId) ?? 0) + categoryScore);
    }
  }

  const scores = titleScoreByAccount.size > 0 ? titleScoreByAccount : categoryScoreByAccount;
  const reason: AutoAccountPredictionReason = titleScoreByAccount.size > 0 ? "title_match" : "category_match";
  let best: { accountId: string; score: number; reason: AutoAccountPredictionReason; matches: Array<Record<string, JsonValue>>; scores: Map<string, number> } | null = null;
  for (const [accountId, score] of scores.entries()) {
    if (!best || score > best.score) best = { accountId, score, reason, matches, scores };
  }

  return best;
}

async function findAccountByTransactionHistory(
  userId: string,
  title: string,
  categoryId: string | null,
  txType: NaturalTransactionType | null,
): Promise<{ id: string; name: string; type: string } | null> {
  return (await predictAccountForTransaction(userId, title, categoryId, txType))?.account ?? null;
}

async function predictAccountForTransaction(
  userId: string,
  title: string,
  categoryId: string | null,
  txType: NaturalTransactionType | null,
): Promise<AutoAccountPrediction | null> {
  const preferences = await getRecordingPreferences(userId);
  const correctedId = preferences.learning_enabled ? preferences.learned_accounts[normalizeText(title)] : null;
  const preferredId = correctedId ?? preferences.default_account_id;
  if (preferredId) {
    const preferred = await getAccountById(userId, preferredId);
    if (preferred) return { account: preferred, reason: "fallback", score: 100 };
  }
  if (!preferences.learning_enabled) return null;
  const [titleRows, recentRows] = await Promise.all([
    getUserTitleMatchedTransactionsForLearning(userId, title),
    getUserRecentTransactionsForLearning(userId),
  ]);
  const rows = mergeLearningRows(titleRows, recentRows);
  const best = findBestAccountFromHistory(title, categoryId, txType, rows);
  const accountIds = [...new Set([
    ...(best ? [...best.scores.keys()] : []),
    ...rows.map((row) => String(row.account_id ?? "").trim()).filter(Boolean),
  ])];
  const { data: accountRows, error } = accountIds.length > 0
    ? await getAccountsBaseQuery(userId, "id,name,type,user_id").in("id", accountIds)
    : { data: [], error: null };
  if (error) throw error;

  const accountMap = new Map<string, { id: string; name: string; type: string }>();
  for (const row of (accountRows ?? []) as Array<Record<string, JsonValue>>) {
    accountMap.set(String(row.id), { id: String(row.id), name: String(row.name), type: String(row.type ?? "") });
  }

  const scoreByName = new Map<string, number>();
  if (best) {
    for (const [accountId, score] of best.scores.entries()) {
      const account = accountMap.get(accountId);
      if (account) scoreByName.set(normalizeText(account.name), score);
    }
  }
  console.log("[AUTO ACCOUNT TITLE MATCH]", {
    title,
    matches: best?.matches ?? [],
  });
  console.log("[AUTO ACCOUNT SCORES]", {
    cashScore: scoreByName.get("cash") ?? 0,
    seabankScore: scoreByName.get("seabank") ?? 0,
    scores: Object.fromEntries(scoreByName.entries()),
  });

  if (best) {
    const account = accountMap.get(best.accountId);
    if (account) {
      console.log("[AUTO ACCOUNT SELECTED]", { accountName: account.name, reason: best.reason });
      return { account, reason: best.reason, score: best.score };
    }
  }

  const fallbackAccount = await findAutoAccountFallback(userId);
  if (!fallbackAccount) {
    console.log("[AUTO ACCOUNT SELECTED]", { accountName: null, reason: "fallback" });
    return null;
  }
  console.log("[AUTO ACCOUNT SELECTED]", { accountName: fallbackAccount.name, reason: "fallback" });
  return { account: fallbackAccount, reason: "fallback", score: 0 };
}

async function findAutoAccountFallback(userId: string): Promise<{ id: string; name: string; type: string } | null> {
  const primaryAccount = await findPrimaryAccount(userId);
  if (primaryAccount) return primaryAccount;

  const { data, error } = await getAccountsBaseQuery(userId, "id,name,type,user_id").order("name");
  if (error) throw error;
  const rows = (data ?? []) as Array<Record<string, JsonValue>>;
  const cashRow = rows.find((row) => normalizeText(String(row.name ?? "")) === "cash");
  const row = cashRow ?? rows[0] ?? null;
  if (!row) return null;
  return { id: String(row.id), name: String(row.name), type: String(row.type ?? "") };
}

async function findBestAccountByCategoryHistory(userId: string, categoryId: string): Promise<{ id: string; name: string; type: string } | null> {
  const { data, error } = await supabase
    .from("transactions")
    .select("account_id,inserted_at")
    .eq("user_id", userId)
    .eq("category_id", categoryId)
    .not("account_id", "is", null)
    .is("deleted_at", null)
    .in("type", ["income", "expense"])
    .order("inserted_at", { ascending: false })
    .limit(100);
  if (error) throw error;

  const rows = (data ?? []) as Array<Record<string, JsonValue>>;
  const scoreByAccount = new Map<string, number>();
  for (let i = 0; i < rows.length; i++) {
    const accountId = String(rows[i].account_id ?? "").trim();
    if (!accountId) continue;
    const recencyScore = Math.max(0, 20 - i * 0.2);
    const score = (scoreByAccount.get(accountId) ?? 0) + 100 + recencyScore;
    scoreByAccount.set(accountId, score);
  }

  let selectedAccountId: string | null = null;
  let bestScore = -1;
  for (const [accountId, score] of scoreByAccount.entries()) {
    if (score > bestScore) {
      bestScore = score;
      selectedAccountId = accountId;
    }
  }

  if (!selectedAccountId) {
    console.log("[SMART ACCOUNT CATEGORY HISTORY]", { categoryId, selectedAccount: null });
    return null;
  }

  const { data: account, error: accountError } = await getAccountsBaseQuery(userId, "id,name,type,user_id")
    .eq("id", selectedAccountId)
    .maybeSingle();
  if (accountError) throw accountError;
  const selectedAccount = account
    ? { id: String(account.id), name: String(account.name), type: String(account.type ?? "") }
    : null;

  console.log("[SMART ACCOUNT CATEGORY HISTORY]", { categoryId, selectedAccount });
  return selectedAccount;
}

const NON_AMOUNT_QUANTITY_UNITS = new Set(["pcs", "x", "botol", "bungkus", "pack", "biji", "buah", "cup"]);

function findNaturalAmountSpan(tokens: string[], startIndex: number): { start: number; end: number; amount: number } | null {
  for (let index = startIndex; index < tokens.length; index++) {
    const token = String(tokens[index] ?? "").toLowerCase();
    if (/^\d+(?:[.,]\d+)?(?:pcs|x|botol|bungkus|pack|biji|buah|cup)$/i.test(token)) continue;
    if (/^\d+(?:[.,]\d+)?$/.test(token) && NON_AMOUNT_QUANTITY_UNITS.has(String(tokens[index + 1] ?? "").toLowerCase())) continue;

    const pair = index + 1 < tokens.length ? `${token} ${tokens[index + 1]}` : "";
    if (pair && /^(?:rp\s*)?\d+(?:[.,]\d+)?\s+(?:rb|rbu|ribu|k|jt|juta|m)$/i.test(pair)) {
      const amount = parseAmount(pair);
      if (amount > 0) return { start: index, end: index + 2, amount };
    }
    if (isAmountLike(token)) {
      const amount = parseAmount(token);
      if (amount > 0) return { start: index, end: index + 1, amount };
    }
  }
  return null;
}

function parseTransactionMessage(
  message: string,
  accounts: Array<{ id: string; name: string; type: string }>,
): ParsedTransaction | ParsedTransactionError | null {
  if (/\b(berapa|brp|kapan|total|paling)\b/.test(message.toLowerCase()) &&
    /\b(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b/.test(message.toLowerCase())) return null;
  const parts = message.trim().split(/\s+/);
  if (parts.length < 3) return null;

  let txDate = getTodayJakarta();
  let workParts = [...parts];
  const lastToken = workParts[workParts.length - 1];

  if (isDateToken(lastToken)) {
    const parsedDate = parseCustomDateToken(lastToken);
    if (!parsedDate) return { error: "INVALID_DATE" };
    txDate = parsedDate;
    workParts = workParts.slice(0, -1);
  }

  if (workParts.length < 2) return null;

  const categoryName = workParts[0];
  const amountSpan = findNaturalAmountSpan(workParts, 1);
  if (!amountSpan) return null;
  const amount = amountSpan.amount;
  const remainingParts = workParts.filter((_, index) => index < amountSpan.start || index >= amountSpan.end);
  const remainingText = remainingParts.slice(1).join(" ");
  const account = extractAccountFromNaturalText(remainingText, accounts);
  const accountName = account?.name ?? null;
  const titleParts = account
    ? remainingParts.slice(1).filter((token) => normalizeText(token) !== normalizeText(account.name))
    : remainingParts.slice(1);
  const originalTitle = titleParts.length > 0 ? titleParts.join(" ") : categoryName;
  const title = cleanTransactionTitle(originalTitle, accountName ? [accountName] : []);
  const tokensAfterAmount = workParts.slice(amountSpan.end);
  const explicitAccountName = !account && amountSpan.start > 1 && tokensAfterAmount.length === 1
    ? tokensAfterAmount[0]
    : null;
  console.log("[TITLE CLEAN]", { originalTitle, cleanedTitle: title });
  console.log("[NATURAL PARSER]", {
    originalMessage: message,
    detectedCategory: categoryName,
    detectedAmount: amount,
    detectedAccount: accountName ?? explicitAccountName,
    title,
  });

  return { categoryName, accountName, explicitAccountName, amount, title, date: txDate };
}

function parseTransferMessage(message: string): ParsedTransfer | null {
  const parts = message.trim().split(/\s+/);
  if (parts.length !== 4) return null;
  if (normalizeText(parts[0]) !== "tf") return null;
  const amount = parseAmount(parts[1]);
  if (amount <= 0) return null;
  return { amount, fromAccountName: parts[2], toAccountName: parts[3] };
}

function parseDebtCommand(message: string): ParsedDebtCommand | null {
  const parts = message.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 4) return null;
  const action = normalizeText(parts[0]);
  const debtWord = normalizeText(parts[1]);
  if ((action !== "tambah" && action !== "bayar") || (debtWord !== "hutang" && debtWord !== "piutang")) return null;
  const debtType: DebtType = debtWord === "hutang" ? "debt" : "receivable";

  if (action === "bayar") {
    let date = getTodayJakarta();
    let workParts = [...parts];
    const maybeDate = parseOptionalDateToken(workParts[workParts.length - 1]);
    if (maybeDate) {
      date = maybeDate;
      workParts = workParts.slice(0, -1);
    }

    if (workParts.length < 5) return null;
    const accountName = workParts[workParts.length - 1];
    const core = workParts.slice(2, -1);
    const amountIndex = core.findIndex((p) => parseAmount(p) > 0);
    if (amountIndex <= 0) return null;

    const partyName = core.slice(0, amountIndex).join(" ").trim();
    const amount = parseAmount(core[amountIndex]);
    if (!partyName || amount <= 0) return null;

    return { action, debtType, partyName, amount, accountName, date, dueDate: null };
  }

  const core = parts.slice(2);
  const amountIndex = core.findIndex((part) => parseAmount(part) > 0);
  if (amountIndex <= 0) return null;

  const amount = parseAmount(core[amountIndex]);
  if (amount <= 0) return null;

  let dueDate: string | null = null;
  let dueDateIndex = -1;
  for (let i = 0; i < core.length; i++) {
    if (i === amountIndex) continue;
    const parsedDate = parseFlexibleDate(core[i]);
    if (parsedDate) {
      dueDate = parsedDate;
      dueDateIndex = i;
      break;
    }
  }

  const partyName = core.slice(0, amountIndex).join(" ").trim();
  const accountName = dueDateIndex >= 0
    ? core.slice(dueDateIndex + 1).join(" ").trim() || null
    : core.slice(amountIndex + 1).join(" ").trim() || null;
  if (!partyName) return null;

  return { action, debtType, partyName, amount, accountName, date: getTodayJakarta(), dueDate };
}


function parseDebtPaymentCommand(message: string): ParsedDebtPaymentCommand | null {
  const parts = message.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 4) return null;
  const action = normalizeText(parts[0]);
  const debtWord = normalizeText(parts[1]);
  if (action !== "bayar" || (debtWord !== "hutang" && debtWord !== "piutang")) return null;

  const debtType: DebtType = debtWord === "hutang" ? "debt" : "receivable";
  let date = getTodayJakarta();
  let workParts = [...parts];
  const maybeDate = parseOptionalDateToken(workParts[workParts.length - 1]);
  if (maybeDate) {
    date = maybeDate;
    workParts = workParts.slice(0, -1);
  }

  const core = workParts.slice(2);
  const amountIndex = core.findIndex((part) => parseAmount(part) > 0);
  if (amountIndex <= 0) return null;

  const selector = core.slice(0, amountIndex).join(" ").trim();
  const amount = parseAmount(core[amountIndex]);
  const accountName = core.slice(amountIndex + 1).join(" ").trim() || null;
  if (!selector || amount <= 0) return null;

  const selectorNumber = /^\d+$/.test(selector) ? Number(selector) : null;
  return {
    debtType,
    selector,
    selectorNumber,
    amount,
    accountName,
    date,
    paymentSource: selectorNumber !== null ? "number" : "name",
  };
}

function isDateLike(value: string): boolean {
  const input = String(value ?? "").trim();
  return /^\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?$/.test(input) || /^\d{4}-\d{2}-\d{2}$/.test(input);
}

function parseFlexibleDate(value: string): string | null {
  const input = String(value ?? "").trim();
  if (!input) return null;

  const now = new Date();
  const jakartaNow = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const currentYear = jakartaNow.getFullYear();

  let day = 0;
  let month = 0;
  let year = currentYear;

  const isoMatch = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    const dateMatch = input.match(/^(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?$/);
    if (!dateMatch) return null;
    day = Number(dateMatch[1]);
    month = Number(dateMatch[2]);
    if (dateMatch[3]) {
      year = dateMatch[3].length === 2 ? 2000 + Number(dateMatch[3]) : Number(dateMatch[3]);
    }
  }

  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return null;
  if (year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== (month - 1) ||
    candidate.getUTCDate() !== day
  ) {
    return null;
  }

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseEditDateToken(raw: string): string | null {
  const input = raw.trim();
  if (!input) return null;

  const now = new Date();
  const jakartaNow = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const currentYear = jakartaNow.getFullYear();

  let day = 0;
  let month = 0;
  let year = currentYear;

  const isoMatch = input.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    const slashMatch = input.match(/^(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{4}))?$/);
    if (!slashMatch) return null;
    day = Number(slashMatch[1]);
    month = Number(slashMatch[2]);
    year = slashMatch[3] ? Number(slashMatch[3]) : currentYear;
  }

  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return null;
  if (year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== (month - 1) ||
    candidate.getUTCDate() !== day
  ) {
    return null;
  }

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatEditDateForReply(date: string): string {
  const [year, month, day] = String(date).split("-");
  if (!year || !month || !day) return String(date || "-");
  return `${day}/${month}/${year}`;
}

function parseEditTransactionCommand(rawMessage: string): ParsedEditTransactionCommand | null {
  const trimmed = rawMessage.trim();
  const directFieldMatch = trimmed.match(/^(?:edit|ganti|ubah)\s+(kategori|akun|judul|title|tanggal|nominal)\s+(\d+)\s+(.+)$/i);
  if (directFieldMatch) {
    const directFieldToken = normalizeText(directFieldMatch[1] ?? "");
    const directNumber = Number(directFieldMatch[2]);
    const directValue = String(directFieldMatch[3] ?? "").trim();
    if (!Number.isInteger(directNumber) || directNumber < 1 || !directValue) return null;
    const directField: EditField = directFieldToken === "kategori"
      ? "category"
      : directFieldToken === "akun"
      ? "account"
      : directFieldToken === "tanggal"
      ? "date"
      : directFieldToken === "nominal"
      ? "amount"
      : "title";
    if (directField === "amount") {
      if (!isAmountLike(directValue)) return null;
      const amount = parseAmount(directValue);
      if (amount <= 0) return null;
      return { number: directNumber, field: directField, value: amount };
    }
    return { number: directNumber, field: directField, value: directValue };
  }

  const match = trimmed.match(/^(?:edit|ganti|ubah)\s+(\d+)\s+(.+)$/i);
  if (!match) return null;

  const number = Number(match[1]);
  if (!Number.isInteger(number) || number < 1) return null;

  const rawValue = match[2].trim();
  if (!rawValue) return null;

  const parts = rawValue.split(/\s+/);
  const firstToken = normalizeText(parts[0] ?? "");
  if (firstToken === "judul" || firstToken === "title") {
    const titleValue = parts.slice(1).join(" ").trim();
    if (!titleValue) return null;
    return { number, field: "title", value: titleValue };
  }
  if (firstToken === "kategori") {
    const categoryValue = parts.slice(1).join(" ").trim();
    if (!categoryValue) return null;
    return { number, field: "category", value: categoryValue };
  }
  if (firstToken === "akun") {
    const accountValue = parts.slice(1).join(" ").trim();
    if (!accountValue) return null;
    return { number, field: "account", value: accountValue };
  }
  if (firstToken === "tanggal") {
    const dateValue = parts.slice(1).join(" ").trim();
    if (!dateValue) return null;
    return { number, field: "date", value: dateValue };
  }

  if (isDateLike(rawValue) && parseEditDateToken(rawValue)) return { number, field: "date", value: rawValue };

  if (isAmountLike(rawValue)) {
    const amount = parseAmount(rawValue);
    if (amount > 0) return { number, field: "amount", value: amount };
  }

  return { number, field: "account", value: rawValue };
}

type LastTransactionSession = {
  transactionId: string;
  categoryId: string | null;
  categoryName: string | null;
  accountId: string | null;
  accountName: string | null;
  title: string;
  amount: number;
  date: string;
};

type LastTransactionQuickEditCommand = {
  field: "category" | "account" | "amount" | "date" | "title";
  value: string | number;
};

function buildQuickFixLines(_accountName: string | null): string[] {
  return ["Koreksi: nominal 25rb / ganti akun NAMA_AKUN / kategori NAMA_KATEGORI / undo"];
}

function buildLastTransactionLog(input: LastTransactionSession): Record<string, JsonValue> {
  console.log("[QUICK EDIT SESSION]", {
    transactionId: input.transactionId,
    amount: input.amount,
    title: input.title,
    categoryName: input.categoryName,
    accountName: input.accountName,
  });

  return {
    command: "last_transaction",
    transactionId: input.transactionId,
    categoryId: input.categoryId,
    categoryName: input.categoryName,
    accountId: input.accountId,
    accountName: input.accountName,
    title: input.title,
    amount: input.amount,
    date: input.date,
  };
}

type PendingTransactionReason = "missing_category" | "missing_account" | "missing_category_account";
type PendingTransactionSession = {
  choices?: Array<{ id: string; name: string }>;
  expiresAt?: number;
  reason: PendingTransactionReason;
  title: string;
  amount: number;
  date: string;
  rawText: string;
  categoryId: string | null;
  categoryName: string | null;
  accountId: string | null;
  accountName: string | null;
};
type PendingTransactionLookup = { id: string; session: PendingTransactionSession; expired: boolean } | null;
type PendingTransactionUpdateCommand = { field: "category" | "account"; value: string; entityId?: string };
type PendingDebtPaymentSession = {
  debtType: DebtType;
  debtId: string;
  debtName: string;
  amount: number;
  accountName: string | null;
  date: string;
};
type PendingDebtPaymentLookup = { session: PendingDebtPaymentSession; expired: boolean } | null;

const PENDING_TRANSACTION_TTL_MS = 10 * 60 * 1000;

function getPendingTransactionReason(input: { categoryId: string | null; accountId: string | null }): PendingTransactionReason {
  if (!input.categoryId && !input.accountId) return "missing_category_account";
  if (!input.categoryId) return "missing_category";
  return "missing_account";
}

function pendingTransactionParsed(session: PendingTransactionSession): Record<string, JsonValue> {
  return {
    command: "pending_transaction",
    choices: session.choices ?? [],
    expiresAt: session.expiresAt ?? Date.now() + PENDING_TRANSACTION_TTL_MS,
    reason: session.reason,
    title: session.title,
    amount: session.amount,
    date: session.date,
    rawText: session.rawText,
    categoryId: session.categoryId,
    categoryName: session.categoryName,
    accountId: session.accountId,
    accountName: session.accountName,
  };
}

function buildPendingTransactionLog(session: PendingTransactionSession): Record<string, JsonValue> {
  console.log("[PENDING TRANSACTION CREATED]", {
    reason: session.reason,
    title: session.title,
    amount: session.amount,
    date: session.date,
  });
  return pendingTransactionParsed(session);
}

function buildPendingTransactionUpdateLog(session: PendingTransactionSession): Record<string, JsonValue> {
  console.log("[PENDING TRANSACTION UPDATE]", {
    categoryName: session.categoryName,
    accountName: session.accountName,
  });
  return pendingTransactionParsed({
    ...session,
    reason: getPendingTransactionReason({ categoryId: session.categoryId, accountId: session.accountId }),
  });
}

function parsePendingTransactionUpdateCommand(normalized: string): PendingTransactionUpdateCommand | null {
  normalized = quickEditAlias(normalized);
  const match = normalized.match(/^(kategori|akun)\s+(.+)$/);
  if (!match) return null;
  const value = String(match[2] ?? "").trim();
  if (!value || ["tambah", "edit", "hapus", "list"].includes(value.split(" ")[0] ?? "")) return null;
  return { field: match[1] === "kategori" ? "category" : "account", value };
}

function pendingDebtPaymentParsed(session: PendingDebtPaymentSession): Record<string, JsonValue> {
  return {
    command: "pending_debt_payment",
    debtType: session.debtType === "debt" ? "hutang" : "piutang",
    debtId: session.debtId,
    debtName: session.debtName,
    amount: session.amount,
    accountName: session.accountName,
    date: session.date,
  };
}

function buildPendingDebtPaymentLog(session: PendingDebtPaymentSession): Record<string, JsonValue> {
  console.log("[PENDING DEBT PAYMENT CREATED]", {
    debtType: session.debtType === "debt" ? "hutang" : "piutang",
    debtId: session.debtId,
    debtName: session.debtName,
    amount: session.amount,
  });
  return pendingDebtPaymentParsed(session);
}

function parsePendingDebtPaymentAccountCommand(normalized: string): { accountName: string } | null {
  const match = normalized.match(/^akun\s+(.+)$/);
  if (!match) return null;
  const accountName = String(match[1] ?? "").trim();
  if (!accountName || ["tambah", "edit", "hapus", "list"].includes(accountName.split(" ")[0] ?? "")) return null;
  return { accountName };
}

async function getLatestPendingDebtPaymentSession(userId: string, contextKey: string): Promise<PendingDebtPaymentLookup> {
  const { data, error } = await supabase
    .from("whatsapp_message_logs")
    .select("parsed,created_at")
    .eq("user_id", userId)
    .eq("phone", contextKey)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;

  for (const log of (data ?? []) as Array<Record<string, JsonValue>>) {
    const parsed = readParsedMessageLog(log.parsed);
    if (!parsed) continue;
    const command = String(parsed.command ?? "");
    if (command === "pending_debt_payment_complete" || command === "pending_debt_payment_expired") return null;
    if (command !== "pending_debt_payment") continue;

    const debtWord = String(parsed.debtType ?? "hutang").toLowerCase();
    const createdAt = new Date(String(log.created_at ?? "")).getTime();
    return {
      expired: !Number.isFinite(createdAt) || Date.now() > Number(parsed.expiresAt ?? createdAt + PENDING_TRANSACTION_TTL_MS),
      session: {
        debtType: debtWord === "piutang" || debtWord === "receivable" ? "receivable" : "debt",
        debtId: String(parsed.debtId ?? ""),
        debtName: String(parsed.debtName ?? "-"),
        amount: Number(parsed.amount ?? 0),
        accountName: parsed.accountName == null ? null : String(parsed.accountName),
        date: String(parsed.date ?? getTodayJakarta()),
      },
    };
  }

  return null;
}

async function buildPendingDebtPaymentReply(userId: string, session: PendingDebtPaymentSession): Promise<string> {
  const debtLabel = session.debtType === "debt" ? "Hutang" : "Piutang";
  const accountSuggestions = await getAccountSuggestions(userId, 2);
  const suggestionLines = accountSuggestions.length > 0
    ? buildSuggestionLines("akun", accountSuggestions)
    : ["• *akun cash*", "• *akun seabank*"];
  return [
    "⚠️ *Akun Pembayaran Belum Disebutkan*",
    "",
    `${debtLabel}:`,
    `*${session.debtName}*`,
    "",
    "Nominal:",
    `*${formatIDR(session.amount)}*`,
    "",
    "Sebutkan akun:",
    ...suggestionLines,
  ].join("\n");
}

async function getCategorySuggestions(userId: string, limit = 3): Promise<string[]> {
  const categoriesHasDeletedAt = await hasDeletedAtColumn("categories");
  let query = supabase.from("categories").select("name").eq("user_id", userId).eq("type", "expense").order("name").limit(limit);
  if (categoriesHasDeletedAt) query = query.is("deleted_at", null);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row: Record<string, JsonValue>) => String(row.name ?? "").trim()).filter(Boolean);
}

async function getAccountSuggestions(userId: string, limit = 3): Promise<string[]> {
  const { data, error } = await getAccountsBaseQuery(userId, "name").order("name").limit(limit);
  if (error) throw error;
  return (data ?? []).map((row: Record<string, JsonValue>) => String(row.name ?? "").trim()).filter(Boolean);
}

function buildSuggestionLines(prefix: "kategori" | "akun", names: string[]): string[] {
  return names.map((name) => `• *${prefix} ${name.toLowerCase()}*`);
}

async function buildMissingCategoryReply(userId: string, tx: { title: string; amount: number }): Promise<string> {
  const suggestions = await getCategorySuggestions(userId, 3);
  return ["⚠️ *Kategori Belum Diketahui*", "", "Transaksi:", `*${tx.title} — ${formatIDR(tx.amount)}*`, "", "Sebutkan kategori:", ...buildSuggestionLines("kategori", suggestions)].join("\n");
}

async function buildMissingAccountReply(userId: string, tx: { title: string; amount: number }): Promise<string> {
  const suggestions = await getAccountSuggestions(userId, 3);
  return ["⚠️ *Akun Belum Diketahui*", "", "Transaksi:", `*${tx.title} — ${formatIDR(tx.amount)}*`, "", "Sebutkan akun:", ...buildSuggestionLines("akun", suggestions)].join("\n");
}

async function getLatestPendingTransactionSession(userId: string, phone: string): Promise<PendingTransactionLookup> {
  const { data: logs, error } = await supabase
    .from("whatsapp_message_logs")
    .select("id,created_at,parsed")
    .eq("user_id", userId)
    .eq("phone", phone)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;

  for (const log of (logs ?? []) as Array<Record<string, JsonValue>>) {
    const parsed = (log.parsed ?? null) as Record<string, JsonValue> | null;
    if (parsed?.command === "last_transaction" && Boolean(parsed?.transactionId)) return null;
    if (["pending_transaction_expired", "pending_transaction_cancelled", "batch_rejected", "last_transaction_undone"].includes(String(parsed?.command))) return null;
    if (parsed?.command !== "pending_transaction") continue;
    const createdAt = new Date(String(log.created_at ?? "")).getTime();
    return {
      id: String(log.id ?? ""),
      expired: !Number.isFinite(createdAt) || Date.now() > Number(parsed.expiresAt ?? createdAt + PENDING_TRANSACTION_TTL_MS),
      session: {
        expiresAt: Number(parsed.expiresAt ?? createdAt + PENDING_TRANSACTION_TTL_MS),
        choices: Array.isArray(parsed.choices) ? parsed.choices as Array<{ id: string; name: string }> : [],
        reason: String(parsed.reason ?? "missing_category_account") as PendingTransactionReason,
        title: String(parsed.title ?? "-"),
        amount: Number(parsed.amount ?? 0),
        date: String(parsed.date ?? getTodayJakarta()),
        rawText: String(parsed.rawText ?? ""),
        categoryId: parsed.categoryId == null ? null : String(parsed.categoryId),
        categoryName: parsed.categoryName == null ? null : String(parsed.categoryName),
        accountId: parsed.accountId == null ? null : String(parsed.accountId),
        accountName: parsed.accountName == null ? null : String(parsed.accountName),
      },
    };
  }
  return null;
}

async function getCategoryById(userId: string, categoryId: string): Promise<{ id: string; name: string; type: string } | null> {
  const { data, error } = await supabase.from("categories").select("id,name,type").eq("user_id", userId).eq("id", categoryId).maybeSingle();
  if (error) throw error;
  return data;
}

async function getAccountById(userId: string, accountId: string): Promise<{ id: string; name: string; type: string } | null> {
  const { data, error } = await getAccountsBaseQuery(userId, "id,name,type").eq("id", accountId).maybeSingle();
  if (error) throw error;
  return data;
}

async function completePendingTransaction(userId: string, session: PendingTransactionSession, sourceMessage: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  if (!session.categoryId || !session.accountId) throw new Error("PENDING_TRANSACTION_INCOMPLETE");
  const [category, account] = await Promise.all([getCategoryById(userId, session.categoryId), getAccountById(userId, session.accountId)]);
  if (!category) return { reply: ["❌ *Kategori Tidak Ditemukan*", "", "Kategori:", `*${session.categoryName ?? "-"}*`, "", "Ketik *kategori* untuk melihat daftar."].join("\n"), parsedLog: { command: "pending_transaction_failed", reason: "category_not_found", categoryName: session.categoryName } };
  if (!account) return { reply: ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${session.accountName ?? "-"}*`, "", "Ketik *akun* untuk melihat daftar."].join("\n"), parsedLog: { command: "pending_transaction_failed", reason: "account_not_found", accountName: session.accountName } };

  const type = category.type === "income" ? "income" : "expense";
  const { data: insertedTx, error } = await supabase.from("transactions").insert({ user_id: userId, date: session.date, type, category_id: category.id, account_id: account.id, amount: session.amount, title: session.title, notes: `WhatsApp: ${session.rawText}${sourceMessage && sourceMessage !== session.rawText ? ` | Pilihan: ${sourceMessage}` : ""}` }).select("id").single();
  if (error) throw error;

  console.log("[PENDING TRANSACTION COMPLETED]", {
    title: session.title,
    categoryName: category.name,
    amount: session.amount,
  });

  const parsedLog = buildLastTransactionLog({ transactionId: String(insertedTx.id), categoryId: category.id, categoryName: category.name, accountId: account.id, accountName: account.name, title: session.title, amount: session.amount, date: session.date });
  const balanceSection = "";
  const budgetSection = null;
  const reply = await buildTransactionSuccessMessage({ userId,
    type,
    categoryName: category.name,
    title: session.title,
    amount: session.amount,
    accountName: account.name,
    date: session.date,
    balanceSection,
    budgetSection,
  });
  return { reply, parsedLog };
}

async function handlePendingTransactionUpdate(userId: string, phone: string, command: PendingTransactionUpdateCommand, sourceMessage: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> } | null> {
  const pendingLookup = await getLatestPendingTransactionSession(userId, phone);
  if (!pendingLookup) return null;
  if (pendingLookup.expired) return { reply: ["⚠️ *Sesi Transaksi Habis*", "", "Kirim ulang transaksi kamu."].join("\n"), parsedLog: { command: "pending_transaction_expired" } };

  const session = { ...pendingLookup.session };
  if (command.field === "category") {
    const category = command.entityId ? await getCategoryById(userId, command.entityId) : await findCategory(userId, command.value);
    if (!category) return { reply: ["❌ *Kategori Tidak Ditemukan*", "", "Kategori:", `*${command.value}*`, "", "Ketik *kategori* untuk melihat daftar."].join("\n"), parsedLog: { command: "pending_transaction_failed", reason: "category_not_found", categoryName: command.value } };
    session.categoryId = category.id;
    session.categoryName = category.name;
  } else {
    const account = command.entityId ? await getAccountById(userId, command.entityId) : await findAccount(userId, command.value);
    if (!account) return { reply: ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${command.value}*`, "", "Ketik *akun* untuk melihat daftar."].join("\n"), parsedLog: { command: "pending_transaction_failed", reason: "account_not_found", accountName: command.value } };
    session.accountId = account.id;
    session.accountName = account.name;
  }

  if (session.categoryId && session.accountId) return await completePendingTransaction(userId, session, sourceMessage);

  return await pendingPrompt(userId, session);
}

async function createPendingTransactionResponse(userId: string, pending: Omit<PendingTransactionSession, "reason">): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const session: PendingTransactionSession = {
    ...pending,
    reason: getPendingTransactionReason({ categoryId: pending.categoryId, accountId: pending.accountId }),
  };
  return await pendingPrompt(userId, session);
}

async function getLastTransactionSession(userId: string, phone: string): Promise<LastTransactionSession | null> {
  const { data: logs, error } = await supabase
    .from("whatsapp_message_logs")
    .select("id,created_at,parsed")
    .eq("user_id", userId)
    .eq("phone", phone)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;

  const sessionLog = (logs ?? []).find((log) => {
    const parsed = (log.parsed ?? null) as Record<string, JsonValue> | null;
    return parsed?.command === "last_transaction" || parsed?.command === "last_transaction_undone" || parsed?.command === "pending_transaction_cancelled" || parsed?.command === "hapus_history";
  }) as Record<string, JsonValue> | undefined;
  const parsed = (sessionLog?.parsed ?? null) as Record<string, JsonValue> | null;
  if (!parsed?.transactionId || parsed.command === "last_transaction_undone") return null;

  return {
    transactionId: String(parsed.transactionId),
    categoryId: parsed.categoryId == null ? null : String(parsed.categoryId),
    categoryName: parsed.categoryName == null ? null : String(parsed.categoryName),
    accountId: parsed.accountId == null ? null : String(parsed.accountId),
    accountName: parsed.accountName == null ? null : String(parsed.accountName),
    title: String(parsed.title ?? "-"),
    amount: Number(parsed.amount ?? 0),
    date: String(parsed.date ?? getTodayJakarta()),
  };
}

function parseLastTransactionQuickEditCommand(normalized: string): LastTransactionQuickEditCommand | null {
  normalized = quickEditAlias(normalized);
  const categoryMatch = normalized.match(/^kategori\s+(.+)$/);
  if (categoryMatch) {
    const value = String(categoryMatch[1] ?? "").trim();
    if (!value || ["tambah", "edit", "hapus", "list"].includes(value.split(" ")[0] ?? "")) return null;
    return { field: "category", value };
  }

  const accountMatch = normalized.match(/^akun\s+(.+)$/);
  if (accountMatch) {
    const value = String(accountMatch[1] ?? "").trim();
    if (!value || ["tambah", "edit", "hapus", "list"].includes(value.split(" ")[0] ?? "")) return null;
    return { field: "account", value };
  }

  const editMatch = normalized.match(/^edit\s+([^\s]+)$/i);
  if (editMatch) {
    const value = String(editMatch[1] ?? "").trim();
    if (isDateLike(value) || !isAmountLike(value)) return null;
    const amount = parseAmount(value);
    if (amount > 0) return { field: "amount", value: amount };
    return null;
  }

  const dateMatch = normalized.match(/^tanggal\s+(.+)$/);
  if (dateMatch) {
    const value = String(dateMatch[1] ?? "").trim();
    if (!value) return null;
    // Hanya perintah input tanggal eksplisit ("tanggal 01/06",
    // "tanggal 2026-06-01", termasuk percobaan format angka yang salah
    // seperti "tanggal 32/13") yang masuk edit tanggal. Pertanyaan
    // follow-up ("tanggal brp aja", "tanggal berapa saja") BUKAN perintah
    // edit — dulu ditelan parser ini dan dibalas error format tanggal
    // (laporan 2026-12-25 17.20); sekarang jatuh ke jalur konteks/AI.
    if (!isDateLike(value) && !/^[\d][\d\s\/-]*$/.test(value)) return null;
    return { field: "date", value };
  }

  const titleMatch = normalized.match(/^judul\s+(.+)$/);
  if (titleMatch) {
    const value = String(titleMatch[1] ?? "").trim();
    if (!value) return null;
    return { field: "title", value };
  }

  return null;
}

function parseQuickFixCommand(normalized: string): { field: "category" | "account"; value: string } | null {
  const match = normalized.match(/^(kategori|akun)\s+(.+)$/);
  if (!match) return null;
  const field = match[1] === "kategori" ? "category" : "account";
  const value = String(match[2] ?? "").trim();
  if (!value) return null;
  if (["tambah", "edit", "hapus", "list"].includes(value.split(" ")[0] ?? "")) return null;
  return { field, value };
}

async function handleQuickFixCommand(
  userId: string,
  phone: string,
  command: LastTransactionQuickEditCommand,
): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const session = await getLastTransactionSession(userId, phone);
  if (!session) {
    return {
      reply: ["⚠️ Tidak ada transaksi terakhir yang bisa diedit.", "", "Gunakan:", "history"].join("\n"),
      parsedLog: { command: "quick_fix_failed", field: command.field, reason: "last_transaction_not_found" },
    };
  }

  const { data: txRow, error: txError } = await supabase
    .from("transactions")
    .select("id,title,amount,date,category_id,account_id,to_account_id,type")
    .eq("id", session.transactionId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (txError) throw txError;
  if (!txRow) {
    return {
      reply: ["⚠️ Tidak ada transaksi terakhir yang bisa diedit.", "", "Gunakan:", "history"].join("\n"),
      parsedLog: { command: "quick_fix_failed", field: command.field, reason: "transaction_not_found", transactionId: session.transactionId },
    };
  }

  const title = String(txRow.title ?? session.title ?? "-");
  const amount = Number(txRow.amount ?? session.amount ?? 0);
  const date = String(txRow.date ?? session.date ?? getTodayJakarta());
  console.log("[QUICK EDIT ACTION]", {
    action: command.field,
    value: command.value,
  });

  if (command.field === "amount") {
    const newAmount = Number(command.value);
    console.log("[QUICK NOMINAL EDIT ROUTE]", {
      rawValue: command.value,
      parsedAmount: newAmount,
      transactionId: session.transactionId,
    });
    await updateTransactionRequiredFields(session.transactionId, userId, { amount: newAmount });

    return {
      reply: [
        "✏️ Nominal Berhasil Diubah",
        "",
        "━━━━━━━━━━━━━━",
        "📌 Transaksi:",
        title,
        "",
        "🏷️ Kategori:",
        session.categoryName ?? "-",
        "",
        "💰 Sebelum:",
        formatIDR(amount),
        "",
        "💰 Sesudah:",
        formatIDR(newAmount),
        "",
        "🏦 Akun:",
        session.accountName ?? "-",
      ].join("\n"),
      parsedLog: buildLastTransactionLog({
        transactionId: session.transactionId,
        categoryId: txRow.category_id == null ? session.categoryId : String(txRow.category_id),
        categoryName: session.categoryName,
        accountId: txRow.account_id == null ? session.accountId : String(txRow.account_id),
        accountName: session.accountName,
        title,
        amount: newAmount,
        date,
      }),
    };
  }

  if (command.field === "date") {
    const newDate = parseEditDateToken(String(command.value));
    if (!newDate) {
      return {
        reply: "⚠️ Format tanggal tidak valid.\n\nGunakan format:\n01/06\n01/06/2026\n2026-06-01",
        parsedLog: { command: "quick_date_fix_failed", reason: "invalid_date", transactionId: session.transactionId, value: String(command.value) },
      };
    }
    await updateTransactionDateField(session.transactionId, userId, newDate);

    return {
      reply: [
        "✏️ *Tanggal Berhasil Diubah*",
        "",
        "━━━━━━━━━━━━━━",
        "Sebelum:",
        `*${formatEditDateForReply(date)}*`,
        "",
        "Sesudah:",
        `*${formatEditDateForReply(newDate)}*`,
      ].join("\n"),
      parsedLog: buildLastTransactionLog({
        transactionId: session.transactionId,
        categoryId: txRow.category_id == null ? session.categoryId : String(txRow.category_id),
        categoryName: session.categoryName,
        accountId: txRow.account_id == null ? session.accountId : String(txRow.account_id),
        accountName: session.accountName,
        title,
        amount,
        date: newDate,
      }),
    };
  }

  if (command.field === "title") {
    const newTitle = String(command.value).trim();
    await updateTransactionRequiredFields(session.transactionId, userId, { title: newTitle });

    return {
      reply: [
        "✏️ *Judul Berhasil Diubah*",
        "",
        "━━━━━━━━━━━━━━",
        "Sebelum:",
        `*${title}*`,
        "",
        "Sesudah:",
        `*${newTitle}*`,
      ].join("\n"),
      parsedLog: buildLastTransactionLog({
        transactionId: session.transactionId,
        categoryId: txRow.category_id == null ? session.categoryId : String(txRow.category_id),
        categoryName: session.categoryName,
        accountId: txRow.account_id == null ? session.accountId : String(txRow.account_id),
        accountName: session.accountName,
        title: newTitle,
        amount,
        date,
      }),
    };
  }

  if (command.field === "category" && txRow.type === "transfer") return { reply: "⚠️ Transfer tidak memakai kategori. Gunakan undo lalu catat ulang jika tujuan transfer salah.", parsedLog: { command: "quick_fix_failed" } };
  if (command.field === "category") {
    const newCategory = await findCategory(userId, String(command.value));
    if (!newCategory) {
      return {
        reply: ["❌ Kategori Tidak Ditemukan", "", "Kategori:", `*${String(command.value)}*`].join("\n"),
        parsedLog: { command: "quick_category_fix_failed", reason: "category_not_found", transactionId: session.transactionId, categoryName: String(command.value) },
      };
    }

    const oldCategoryId = String(txRow.category_id ?? session.categoryId ?? "");
    const { data: oldCategoryRow } = oldCategoryId
      ? await supabase.from("categories").select("name").eq("id", oldCategoryId).eq("user_id", userId).maybeSingle()
      : { data: null };
    const oldCategory = String(oldCategoryRow?.name ?? session.categoryName ?? "-");
    await updateTransactionRequiredFields(session.transactionId, userId, { category_id: newCategory.id, type: newCategory.type });
    await updateTransactionOptionalField(session.transactionId, userId, "category_name", newCategory.name);
    await updateTransactionOptionalField(session.transactionId, userId, "category", newCategory.name);
    console.log("[QUICK CATEGORY FIX]", {
      transactionId: session.transactionId,
      oldCategory,
      newCategory: newCategory.name,
    });
    console.log("[LAST TRANSACTION CATEGORY EDIT]", {
      transactionId: session.transactionId,
    });

    return {
      reply: [
        "✏️ *Kategori Berhasil Diubah*",
        "",
        "━━━━━━━━━━━━━━",
        "Sebelum:",
        `*${oldCategory}*`,
        "",
        "Sesudah:",
        `*${newCategory.name}*`,
        "",
        "Judul:",
        `*${title}*`,
      ].join("\n"),
      parsedLog: buildLastTransactionLog({
        transactionId: session.transactionId,
        categoryId: newCategory.id,
        categoryName: newCategory.name,
        accountId: txRow.account_id == null ? session.accountId : String(txRow.account_id),
        accountName: session.accountName,
        title,
        amount,
        date,
      }),
    };
  }

  const newAccount = await findAccount(userId, String(command.value));
  if (!newAccount) {
    return {
      reply: `❌ Akun *${String(command.value)}* tidak ditemukan.`,
      parsedLog: { command: "quick_account_fix_failed", reason: "account_not_found", transactionId: session.transactionId, accountName: String(command.value) },
    };
  }

  if (txRow.type === "transfer" && newAccount.id === txRow.to_account_id) return { reply: "⚠️ Akun asal dan tujuan transfer tidak boleh sama.", parsedLog: { command: "quick_fix_failed" } };
  const oldAccountId = String(txRow.account_id ?? session.accountId ?? "");
  const { data: oldAccountRow } = oldAccountId
    ? await supabase.from("accounts").select("name").eq("id", oldAccountId).eq("user_id", userId).maybeSingle()
    : { data: null };
  const oldAccount = String(oldAccountRow?.name ?? session.accountName ?? "-");
  await updateTransactionRequiredFields(session.transactionId, userId, { account_id: newAccount.id });
  await updateTransactionOptionalField(session.transactionId, userId, "account_name", newAccount.name);
  await updateTransactionOptionalField(session.transactionId, userId, "account", newAccount.name);
  console.log("[QUICK ACCOUNT FIX]", {
    transactionId: session.transactionId,
    oldAccount,
    newAccount: newAccount.name,
  });

  await learnCorrectedAccount(userId, title, newAccount.id);
  return {
    reply: [
      "✏️ *Akun Berhasil Diubah*",
      "",
      "━━━━━━━━━━━━━━",
      "Sebelum:",
      `*${oldAccount}*`,
      "",
      "Sesudah:",
      `*${newAccount.name}*`,
    ].join("\n"),
    parsedLog: buildLastTransactionLog({
      transactionId: session.transactionId,
      categoryId: txRow.category_id == null ? session.categoryId : String(txRow.category_id),
      categoryName: session.categoryName,
      accountId: newAccount.id,
      accountName: newAccount.name,
      title,
      amount,
      date,
    }),
  };
}

async function getLastHistoryLog(userId: string, phone: string): Promise<Record<string, JsonValue> | null> {
  const { data: logs, error } = await supabase
    .from("whatsapp_message_logs")
    .select("id,created_at,parsed")
    .eq("user_id", userId)
    .eq("phone", phone)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;

  const historyLog = (logs ?? []).find((log) => {
    const parsed = (log.parsed ?? null) as Record<string, JsonValue> | null;
    return (parsed?.command === "history_list" || parsed?.command === "history") &&
      Array.isArray(parsed?.displayedTransactions);
  }) as Record<string, JsonValue> | undefined;

  console.log("[LAST HISTORY LOG FOUND]", {
    found: Boolean(historyLog),
    count: Array.isArray((historyLog?.parsed as Record<string, JsonValue> | null)?.displayedTransactions)
      ? (((historyLog?.parsed as Record<string, JsonValue>).displayedTransactions as JsonValue[]).length)
      : 0,
  });

  return historyLog ?? null;
}


type HistoryNavigationCommand = { action: "next" | "prev" | "page"; targetPage?: number; shortcut?: boolean };

function parseHistoryNavigationCommand(normalized: string): HistoryNavigationCommand | null {
  if (normalized === "next" || normalized === "lanjut") return { action: "next" };
  if (normalized === "prev" || normalized === "sebelumnya" || normalized === "back") return { action: "prev" };
  const pageMatch = normalized.match(/^(?:page|halaman)\s+(\d+)$/);
  if (pageMatch) return { action: "page", targetPage: Number(pageMatch[1]) };
  if (/^\d+$/.test(normalized)) {
    const page = Number(normalized);
    if (page > 0) return { action: "page", targetPage: page, shortcut: true };
  }
  return null;
}

function getHistoryQueryFromParsed(parsed: Record<string, JsonValue> | null): HistoryQuery | null {
  const historyQuery = (parsed?.historyQuery ?? null) as Record<string, JsonValue> | null;
  if (!historyQuery) return null;
  return {
    filterType: String(historyQuery.filterType ?? "all"),
    filterValue: historyQuery.filterValue == null ? null : String(historyQuery.filterValue),
    startDate: historyQuery.startDate == null ? null : String(historyQuery.startDate),
    endDate: historyQuery.endDate == null ? null : String(historyQuery.endDate),
    periodLabel: historyQuery.periodLabel == null ? null : String(historyQuery.periodLabel),
    page: historyQuery.page == null ? null : Number(historyQuery.page),
    pageSize: historyQuery.pageSize == null ? null : Number(historyQuery.pageSize),
    entityType: historyQuery.entityType === "category" || historyQuery.entityType === "account" ? historyQuery.entityType : null,
    entityName: historyQuery.entityName == null ? null : String(historyQuery.entityName),
    categoryId: historyQuery.categoryId == null ? null : String(historyQuery.categoryId),
    accountId: historyQuery.accountId == null ? null : String(historyQuery.accountId),
  };
}

async function handleHistoryNavigationCommand(
  userId: string,
  phone: string,
  command: HistoryNavigationCommand,
): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const historyLog = await getLastHistoryLog(userId, phone);
  const parsed = (historyLog?.parsed ?? null) as Record<string, JsonValue> | null;
  const historyQuery = getHistoryQueryFromParsed(parsed);
  if (!historyQuery) {
    return { reply: "⚠️ Belum ada history terakhir.\n\nKetik:\nhistory", parsedLog: { command: "history_navigation_failed", reason: "history_not_found", action: command.action } };
  }

  const currentPage = Math.max(1, Number(parsed?.page ?? 1));
  const totalPages = Math.max(1, Number(parsed?.totalPages ?? 1));
  const pageSize = Math.max(1, Number(parsed?.pageSize ?? 10));
  let targetPage = currentPage;
  if (command.action === "next") targetPage = currentPage + 1;
  if (command.action === "prev") targetPage = currentPage - 1;
  if (command.action === "page") targetPage = Math.max(1, Number(command.targetPage ?? 1));

  console.log("[HISTORY NAVIGATION]", {
    action: command.action,
    currentPage,
    targetPage,
  });

  if (command.action === "next" && currentPage >= totalPages) {
    return {
      reply: [`ℹ️ *Sudah Halaman Terakhir*`, "", "Halaman:", `*${totalPages} dari ${totalPages}*`].join("\n"),
      parsedLog: { command: "history_navigation", action: command.action, currentPage, targetPage: currentPage, totalPages, historyQuery },
    };
  }

  if (command.action === "prev" && currentPage <= 1) {
    return {
      reply: "ℹ️ *Sudah Halaman Pertama*",
      parsedLog: { command: "history_navigation", action: command.action, currentPage, targetPage: currentPage, totalPages, historyQuery },
    };
  }

  if (targetPage < 1 || targetPage > totalPages) {
    return {
      reply: [`⚠️ *Halaman Tidak Ditemukan*`, "", "Total halaman:", `*${totalPages}*`].join("\n"),
      parsedLog: { command: "history_navigation", action: command.action, currentPage, targetPage, totalPages, historyQuery },
    };
  }

  return await buildHistoryPageReply(userId, historyQuery, targetPage, pageSize);
}


type LatestInteractiveSession = {
  type: "history" | "ai" | "budget" | "category_daily_report" | null;
  page: number | null;
  historyQuery: HistoryQuery | null;
  categoryDailyQuery?: CategoryDailyReportQuery | null;
  totalPages?: number;
  pageSize?: number;
};

function isAiSuggestionLogForContext(
  parsed: Record<string, JsonValue> | null,
  createdAt: string,
  input: { isGroup: boolean; chatTarget: string },
): boolean {
  if (parsed?.command !== "ai_suggestion" || parsed?.active === false) return false;
  if (Date.now() - new Date(createdAt).getTime() > AI_SUGGESTION_SESSION_TTL_MS) return false;
  if (input.isGroup) {
    return parsed?.context === "group" && String(parsed?.chatTarget ?? "") === input.chatTarget;
  }
  return parsed?.context === "personal" || !parsed?.context;
}

async function getLatestInteractiveSession(
  userId: string,
  phone: string,
  options: { isGroup?: boolean; chatTarget?: string } = {},
): Promise<LatestInteractiveSession> {
  const { data: logs, error } = await supabase
    .from("whatsapp_message_logs")
    .select("id,created_at,parsed")
    .eq("user_id", userId)
    .eq("phone", phone)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;

  for (const log of (logs ?? []) as Array<Record<string, JsonValue>>) {
    const parsed = (log.parsed ?? null) as Record<string, JsonValue> | null;
    const command = String(parsed?.command ?? "");

    if (command === "history_list" || command === "history") {
      const historyQuery = getHistoryQueryFromParsed(parsed);
      if (historyQuery) {
        return {
          type: "history",
          page: Math.max(1, Number(parsed?.page ?? 1)),
          historyQuery,
          totalPages: Math.max(1, Number(parsed?.totalPages ?? 1)),
          pageSize: Math.max(1, Number(parsed?.pageSize ?? 10)),
        };
      }
    }

    if (command === "category_daily_report") {
      const rawQuery = (parsed?.categoryDailyQuery ?? null) as Record<string, JsonValue> | null;
      if (rawQuery) {
        return {
          type: "category_daily_report",
          page: Math.max(1, Number(parsed?.page ?? 1)),
          historyQuery: null,
          categoryDailyQuery: {
            categoryId: String(rawQuery.categoryId ?? ""),
            categoryName: String(rawQuery.categoryName ?? ""),
            startDate: String(rawQuery.startDate ?? ""),
            endDate: String(rawQuery.endDate ?? ""),
            periodLabel: String(rawQuery.periodLabel ?? ""),
            pageSize: Math.max(1, Number(rawQuery.pageSize ?? parsed?.pageSize ?? 30)),
          },
          totalPages: Math.max(1, Number(parsed?.totalPages ?? 1)),
          pageSize: Math.max(1, Number(parsed?.pageSize ?? rawQuery.pageSize ?? 30)),
        };
      }
    }

    if (command === "ai_suggestion" && isAiSuggestionLogForContext(parsed, String(log.created_at ?? ""), {
      isGroup: Boolean(options.isGroup),
      chatTarget: String(options.chatTarget ?? ""),
    })) {
      return { type: "ai", page: null, historyQuery: null };
    }

    if (command === "budget_period") {
      return { type: "budget", page: null, historyQuery: null };
    }
  }

  return { type: null, page: null, historyQuery: null };
}

async function handleInteractiveNavigationCommand(
  userId: string,
  phone: string,
  command: HistoryNavigationCommand,
  options: { isGroup?: boolean; chatTarget?: string } = {},
): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const activeSession = await getLatestInteractiveSession(userId, phone, options);
  console.log("[NEXT COMMAND]", { activeSession });

  if (activeSession.type === "history" && activeSession.historyQuery) {
    const currentPage = Math.max(1, Number(activeSession.page ?? 1));
    const totalPages = Math.max(1, Number(activeSession.totalPages ?? 1));
    const pageSize = Math.max(1, Number(activeSession.pageSize ?? 10));
    let targetPage = currentPage;
    if (command.action === "next") targetPage = currentPage + 1;
    if (command.action === "prev") targetPage = currentPage - 1;
    if (command.action === "page") targetPage = Math.max(1, Number(command.targetPage ?? 1));

    console.log("[HISTORY PAGE NAVIGATION]", {
      currentPage,
      targetPage,
    });

    if (command.action === "next" && currentPage >= totalPages) {
      return {
        reply: [`ℹ️ *Sudah Halaman Terakhir*`, "", "Halaman:", `*${totalPages} dari ${totalPages}*`].join("\n"),
        parsedLog: { command: "history_navigation", action: command.action, currentPage, targetPage: currentPage, totalPages, historyQuery: activeSession.historyQuery },
      };
    }

    if (command.action === "prev" && currentPage <= 1) {
      return {
        reply: "ℹ️ *Sudah Halaman Pertama*",
        parsedLog: { command: "history_navigation", action: command.action, currentPage, targetPage: currentPage, totalPages, historyQuery: activeSession.historyQuery },
      };
    }

    if (targetPage < 1 || targetPage > totalPages) {
      return {
        reply: [`⚠️ *Halaman Tidak Ditemukan*`, "", "Total halaman:", `*${totalPages}*`].join("\n"),
        parsedLog: { command: "history_navigation", action: command.action, currentPage, targetPage, totalPages, historyQuery: activeSession.historyQuery },
      };
    }

    return await buildHistoryPageReply(userId, activeSession.historyQuery, targetPage, pageSize);
  }

  if (activeSession.type === "category_daily_report" && activeSession.categoryDailyQuery) {
    const currentPage = Math.max(1, Number(activeSession.page ?? 1));
    const totalPages = Math.max(1, Number(activeSession.totalPages ?? 1));
    let targetPage = currentPage;
    if (command.action === "next") targetPage = currentPage + 1;
    if (command.action === "prev") targetPage = currentPage - 1;
    if (command.action === "page") targetPage = Math.max(1, Number(command.targetPage ?? 1));

    if (command.action === "next" && currentPage >= totalPages) {
      return {
        reply: [`ℹ️ *Sudah Halaman Terakhir*`, "", "Halaman:", `*${totalPages} dari ${totalPages}*`].join("\n"),
        parsedLog: { command: "category_daily_report", action: command.action, page: currentPage, totalPages, pageSize: activeSession.pageSize ?? 30, categoryDailyQuery: activeSession.categoryDailyQuery },
      };
    }

    if (command.action === "prev" && currentPage <= 1) {
      return {
        reply: "ℹ️ *Sudah Halaman Pertama*",
        parsedLog: { command: "category_daily_report", action: command.action, page: currentPage, totalPages, pageSize: activeSession.pageSize ?? 30, categoryDailyQuery: activeSession.categoryDailyQuery },
      };
    }

    if (targetPage < 1 || targetPage > totalPages) {
      return {
        reply: [`⚠️ *Halaman Tidak Ditemukan*`, "", "Total halaman:", `*${totalPages}*`].join("\n"),
        parsedLog: { command: "category_daily_report", action: command.action, page: currentPage, targetPage, totalPages, pageSize: activeSession.pageSize ?? 30, categoryDailyQuery: activeSession.categoryDailyQuery },
      };
    }

    return await buildCategoryDailyReportReply(userId, activeSession.categoryDailyQuery, targetPage);
  }

  if (activeSession.type === "budget") {
    return {
      reply: "⚠️ Tidak ada pagination untuk budget.",
      parsedLog: { command: "budget_navigation_failed", reason: "pagination_not_available", action: command.action },
    };
  }

  if (activeSession.type === "ai") {
    return {
      reply: "⚠️ Tidak ada pagination untuk AI.\n\nPilih nomor 1-10 dari daftar AI.",
      parsedLog: { command: "ai_navigation_failed", reason: "pagination_not_available", action: command.action },
    };
  }

  return {
    reply: "⚠️ Tidak ada sesi aktif.\n\nGunakan:\n• history\n• ai",
    parsedLog: { command: "interactive_navigation_failed", reason: "no_active_session", action: command.action },
  };
}

type LastHistorySelection = {
  displayedTransactions: Array<Record<string, JsonValue>>;
  filterType: string | null;
  filterValue: string | null;
  page: number | null;
};

async function getLastHistorySelection(userId: string, phone: string): Promise<LastHistorySelection> {
  const historyLog = await getLastHistoryLog(userId, phone);
  const parsed = (historyLog?.parsed ?? null) as Record<string, JsonValue> | null;
  const historyQuery = getHistoryQueryFromParsed(parsed);
  return {
    displayedTransactions: (parsed?.displayedTransactions ?? []) as Array<Record<string, JsonValue>>,
    filterType: parsed?.filterType == null ? (historyQuery?.filterType ?? null) : String(parsed.filterType),
    filterValue: parsed?.filterValue == null ? (historyQuery?.filterValue ?? historyQuery?.entityName ?? null) : String(parsed.filterValue),
    page: parsed?.page == null ? null : Number(parsed.page),
  };
}

async function getLastHistoryTransactions(userId: string, phone: string): Promise<Array<Record<string, JsonValue>>> {
  const selection = await getLastHistorySelection(userId, phone);
  return selection.displayedTransactions;
}

function findDisplayedTransactionByNumber(displayedTransactions: Array<Record<string, JsonValue>>, number: number): Record<string, JsonValue> | null {
  return displayedTransactions.find((item) => Number(item.no ?? 0) === number) ?? null;
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const message = String(error.message ?? "").toLowerCase();
  return error.code === "42703" || error.code === "PGRST204" || message.includes("column") || message.includes("schema cache");
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const message = String(error.message ?? "").toLowerCase();
  return error.code === "42P01" || message.includes("relation") || message.includes("table") || message.includes("does not exist");
}

function isSchemaColumnError(error: any) {
  const message = String(error?.message ?? error ?? "").toLowerCase();
  return (
    message.includes("could not find") ||
    message.includes("schema cache") ||
    message.includes("column") ||
    message.includes("does not exist")
  );
}

async function updateTransactionDateField(transactionId: string, userId: string, newDate: string): Promise<string> {
  const dateFields = ["transaction_date", "date", "trx_date", "created_date"];
  let lastError: { message?: string } | null = null;

  for (const field of dateFields) {
    const { error } = await supabase
      .from("transactions")
      .update({ [field]: newDate })
      .eq("id", transactionId)
      .eq("user_id", userId);
    if (!error) return field;
    lastError = error;
    if (!isMissingColumnError(error)) throw error;
  }

  throw new Error(`TRANSACTION_DATE_FIELD_NOT_FOUND: ${lastError?.message ?? "No supported date field found"}`);
}

async function updateTransactionRequiredFields(transactionId: string, userId: string, payload: Record<string, JsonValue>): Promise<void> {
  const { error } = await supabase
    .from("transactions")
    .update(payload)
    .eq("id", transactionId)
    .eq("user_id", userId);
  if (error) throw error;
}

async function updateTransactionOptionalField(transactionId: string, userId: string, field: string, value: JsonValue): Promise<boolean> {
  const { error } = await supabase
    .from("transactions")
    .update({ [field]: value })
    .eq("id", transactionId)
    .eq("user_id", userId);
  if (!error) return true;
  if (isMissingColumnError(error)) return false;
  throw error;
}

type CategoryLookupResult =
  | { status: "found"; category: { id: string; name: string; type: string } }
  | { status: "not_found" }
  | { status: "ambiguous"; categories: Array<{ id: string; name: string; type: string }> };

function normalizeCategoryLookupText(value: string): string {
  return normalizeText(value).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

async function findCategoryForHistoryEdit(userId: string, categoryName: string): Promise<CategoryLookupResult> {
  const requestedLower = String(categoryName ?? "").trim().toLowerCase();
  const requestedNormalized = normalizeCategoryLookupText(categoryName);
  if (!requestedLower || !requestedNormalized) return { status: "not_found" };

  const { data, error } = await supabase
    .from("categories")
    .select("id,name,type")
    .eq("user_id", userId);
  if (error) throw error;

  const categories = ((data ?? []) as Array<Record<string, JsonValue>>)
    .map((row) => ({
      id: String(row.id ?? ""),
      name: String(row.name ?? "").trim(),
      type: String(row.type ?? "expense"),
      lowerName: String(row.name ?? "").trim().toLowerCase(),
      normalizedName: normalizeCategoryLookupText(String(row.name ?? "")),
    }))
    .filter((row) => row.id && row.name);

  const exactLower = categories.find((row) => row.lowerName === requestedLower);
  if (exactLower) return { status: "found", category: { id: exactLower.id, name: exactLower.name, type: exactLower.type } };

  const normalizedExact = categories.find((row) => row.normalizedName === requestedNormalized);
  if (normalizedExact) return { status: "found", category: { id: normalizedExact.id, name: normalizedExact.name, type: normalizedExact.type } };

  const partialMatches = categories.filter((row) => row.normalizedName.includes(requestedNormalized) || requestedNormalized.includes(row.normalizedName));
  if (partialMatches.length === 1) {
    const match = partialMatches[0];
    return { status: "found", category: { id: match.id, name: match.name, type: match.type } };
  }
  if (partialMatches.length > 1) {
    return {
      status: "ambiguous",
      categories: partialMatches.map((row) => ({ id: row.id, name: row.name, type: row.type })),
    };
  }

  return { status: "not_found" };
}

async function handleHistoryCategoryEditCommand(
  userId: string,
  phone: string,
  normalized: string,
): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const categoryEditMatch = normalized.match(/^(?:edit|ganti|ubah)\s+kategori\s+(\d+)\s+(.+)$/i);
  if (!categoryEditMatch) {
    return { reply: "⚠️ Format edit kategori tidak valid.\n\nContoh:\nganti kategori 5 jajan", parsedLog: { command: "edit_transaction_failed", reason: "invalid_category_edit_format" } };
  }

  const number = Number(categoryEditMatch[1]);
  const categoryName = String(categoryEditMatch[2] ?? "").trim();
  console.log("[HISTORY CATEGORY EDIT ROUTE]", {
    command: normalized,
    number,
    categoryName,
  });

  const historySelection = await getLastHistorySelection(userId, phone);
  const selectedTransaction = findDisplayedTransactionByNumber(historySelection.displayedTransactions, number);
  if (!selectedTransaction) {
    return { reply: "⚠️ *Nomor History Tidak Ditemukan*\n\nGunakan:\n*history*", parsedLog: { command: "edit_transaction_failed", reason: historySelection.displayedTransactions.length === 0 ? "history_not_found" : "number_not_found", number, field: "category" } };
  }

  const transactionId = String(selectedTransaction.id ?? "");
  const { data: txRow, error: txError } = await supabase
    .from("transactions")
    .select("id,title,amount,type,category_id,account_id,date")
    .eq("id", transactionId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (txError) throw txError;
  if (!txRow) return { reply: "⚠️ Transaksi ini sudah tidak aktif atau sudah dihapus.", parsedLog: { command: "edit_transaction_failed", reason: "transaction_not_found", transactionId, field: "category" } };

  const title = String(txRow.title ?? selectedTransaction.title ?? "-");
  const amount = Number(txRow.amount ?? selectedTransaction.amount ?? 0);
  const oldCategoryId = String(txRow.category_id ?? "");
  const { data: oldCategoryRow } = oldCategoryId
    ? await supabase.from("categories").select("name").eq("id", oldCategoryId).eq("user_id", userId).maybeSingle()
    : { data: null };
  const oldCategoryName = String(oldCategoryRow?.name ?? selectedTransaction.categoryName ?? "-");
  const accountId = String(txRow.account_id ?? selectedTransaction.accountId ?? "");
  const { data: accountRow } = accountId
    ? await supabase.from("accounts").select("name").eq("id", accountId).eq("user_id", userId).maybeSingle()
    : { data: null };
  const accountName = String(accountRow?.name ?? selectedTransaction.accountName ?? "-");

  console.log("[HISTORY CATEGORY EDIT SELECTED]", {
    transactionId,
    title,
    oldCategoryName,
  });

  const categoryLookup = await findCategoryForHistoryEdit(userId, categoryName);
  const selectedCategory = categoryLookup.status === "found" ? categoryLookup.category : null;
  console.log("[HISTORY CATEGORY EDIT CATEGORY]", {
    requestedCategory: categoryName,
    selectedCategoryId: selectedCategory?.id,
    selectedCategoryName: selectedCategory?.name,
  });

  if (categoryLookup.status === "not_found") {
    return {
      reply: ["❌ Kategori Tidak Ditemukan", "", "Kategori:", categoryName, "", "Ketik kategori untuk melihat daftar."].join("\n"),
      parsedLog: { command: "edit_transaction_failed", reason: "category_not_found", transactionId, field: "category", value: categoryName },
    };
  }
  if (categoryLookup.status === "ambiguous") {
    return {
      reply: ["⚠️ Kategori Ditemukan Lebih Dari Satu", "", ...categoryLookup.categories.map((category) => `• ${category.name}`), "", "Ketik nama kategori lengkap."].join("\n"),
      parsedLog: { command: "edit_transaction_failed", reason: "category_ambiguous", transactionId, field: "category", value: categoryName },
    };
  }

  if (!selectedCategory) throw new Error("CATEGORY_SELECTION_MISSING");
  await updateTransactionRequiredFields(transactionId, userId, { category_id: selectedCategory.id });

  console.log("[HISTORY CATEGORY EDIT SUCCESS]", {
    transactionId,
    oldCategoryName,
    newCategoryName: selectedCategory.name,
  });

  return {
    reply: [
      "✏️ Kategori Berhasil Diubah",
      "",
      "━━━━━━━━━━━━━━",
      "📌 Transaksi:",
      title,
      "",
      "🏷️ Sebelum:",
      oldCategoryName,
      "",
      "🏷️ Sesudah:",
      selectedCategory.name,
      "",
      "💰 Nominal:",
      formatIDR(amount),
      "",
      "🏦 Akun:",
      accountName,
    ].join("\n"),
    parsedLog: { command: "edit_transaction_category", transactionId, oldCategory: oldCategoryName, newCategory: selectedCategory.name, selectedNo: number },
  };
}

async function handleEditTransaction(userId: string, phone: string, rawMessage: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const parsedEdit = parseEditTransactionCommand(rawMessage);
  if (!parsedEdit) {
    return { reply: "⚠️ Format edit tidak valid.\n\nContoh:\nedit 1 15000", parsedLog: { command: "edit_transaction_failed", reason: "invalid_format" } };
  }

  const detectionValue = String(parsedEdit.value);
  const matchedAccountForDetection = parsedEdit.field === "account" ? await findAccount(userId, detectionValue) : null;
  console.log("[GENERIC HISTORY EDIT DETECTION]", {
    number: parsedEdit.number,
    value: detectionValue,
    isDate: isDateLike(detectionValue),
    isAmount: isAmountLike(detectionValue),
    matchedAccount: matchedAccountForDetection?.name ?? null,
  });
  console.log("[EDIT HISTORY COMMAND]", {
    number: parsedEdit.number,
    value: parsedEdit.value,
    detectedType: parsedEdit.field,
  });

  const historySelection = await getLastHistorySelection(userId, phone);
  const displayedTransactions = historySelection.displayedTransactions;
  if (displayedTransactions.length === 0) {
    return { reply: "⚠️ *Nomor History Tidak Ditemukan*\n\nGunakan:\n*history*", parsedLog: { command: "edit_transaction_failed", reason: "history_not_found" } };
  }
  const selectedTransaction = findDisplayedTransactionByNumber(displayedTransactions, parsedEdit.number);
  if (!selectedTransaction) {
    return { reply: "⚠️ *Nomor History Tidak Ditemukan*\n\nGunakan:\n*history*", parsedLog: { command: "edit_transaction_failed", reason: "number_not_found", number: parsedEdit.number } };
  }

  const transactionId = String(selectedTransaction.id ?? "");
  const { data: txRow, error: txError } = await supabase
    .from("transactions")
    .select("id,title,amount,type,category_id,account_id,to_account_id,date")
    .eq("id", transactionId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (txError) throw txError;
  if (!txRow) return { reply: "⚠️ Transaksi ini sudah tidak aktif atau sudah dihapus.", parsedLog: { command: "edit_transaction_failed", reason: "transaction_not_found", transactionId } };

  console.log("[EDIT HISTORY SELECTED]", {
    transactionId,
    categoryName: selectedTransaction.categoryName ?? null,
    title: txRow.title ?? selectedTransaction.title ?? null,
    oldAmount: txRow.amount ?? selectedTransaction.amount ?? null,
  });

  const txType = String(txRow.type ?? "expense");
  if (txType === "transfer" && parsedEdit.field === "account") {
    return { reply: "⚠️ Edit akun transfer belum didukung.", parsedLog: { command: "edit_transaction_failed", reason: "transfer_account_not_supported", transactionId } };
  }

  if (parsedEdit.field === "amount") {
    const oldValue = Number(txRow.amount ?? 0);
    const newValue = Number(parsedEdit.value);
    const { error } = await supabase.from("transactions").update({ amount: newValue }).eq("id", transactionId).eq("user_id", userId);
    if (error) throw error;
    console.log("[HISTORY NOMINAL EDIT]", {
      number: parsedEdit.number,
      transactionId,
      oldAmount: oldValue,
      newAmount: newValue,
    });
    const categoryLabel = String(selectedTransaction.categoryName ?? "-");
    const titleLabel = String(txRow.title ?? selectedTransaction.title ?? "-");
    const budgetSection = txType === "expense"
      ? await buildTransactionBudgetSection({ userId, categoryId: String(txRow.category_id ?? "") || null, amount: newValue, transactionDate: String(txRow.date ?? getTodayJakarta()) })
      : "";
    const accountLabel = String(selectedTransaction.accountName ?? "-");
    const replyLines = [
      "✏️ Nominal Berhasil Diubah",
      "",
      "━━━━━━━━━━━━━━",
      "📌 Transaksi:",
      titleLabel,
      "",
      "🏷️ Kategori:",
      categoryLabel,
      "",
      "💰 Sebelum:",
      formatIDR(oldValue),
      "",
      "💰 Sesudah:",
      formatIDR(newValue),
      "",
      "🏦 Akun:",
      accountLabel,
    ];
    if (budgetSection) replyLines.push("", budgetSection);
    return {
      reply: replyLines.join("\n"),
      parsedLog: { command: "edit_transaction", transactionId, field: "amount", oldValue, newValue, historyFilter: historySelection.filterValue, selectedNo: parsedEdit.number },
    };
  }
  if (parsedEdit.field === "title") {
    const oldValue = String(txRow.title ?? selectedTransaction.title ?? "-");
    const newValue = String(parsedEdit.value);
    await updateTransactionRequiredFields(transactionId, userId, { title: newValue });
    return {
      reply: [
        "✏️ *Judul Transaksi Berhasil Diubah*",
        "",
        "━━━━━━━━━━━━━━",
        `No: *${parsedEdit.number}*`,
        "",
        "Sebelum:",
        `*${oldValue}*`,
        "",
        "Sesudah:",
        `*${newValue}*`,
      ].join("\n"),
      parsedLog: { command: "edit_transaction_title", transactionId, oldTitle: oldValue, newTitle: newValue },
    };
  }
  if (parsedEdit.field === "category") {
    const categoryInput = String(parsedEdit.value);
    const category = await findCategory(userId, categoryInput);
    if (!category) {
      return {
        reply: [
          "❌ *Kategori Tidak Ditemukan*",
          "",
          "Kategori:",
          `*${categoryInput}*`,
          "",
          "Gunakan:",
          "*kategori*",
          "",
          "untuk melihat daftar kategori.",
        ].join("\n"),
        parsedLog: { command: "edit_transaction_failed", reason: "category_not_found", transactionId, field: "category", value: categoryInput },
      };
    }
    const oldValue = String(selectedTransaction.categoryName ?? "-");
    await updateTransactionRequiredFields(transactionId, userId, { category_id: category.id, type: category.type });
    await updateTransactionOptionalField(transactionId, userId, "category_name", category.name);
    await updateTransactionOptionalField(transactionId, userId, "category", category.name);
    const amount = Number(txRow.amount ?? selectedTransaction.amount ?? 0);
    const budgetSection = category.type === "expense"
      ? await buildTransactionBudgetSection({ userId, categoryId: category.id, amount, transactionDate: String(txRow.date ?? getTodayJakarta()) })
      : "";
    const replyLines = [
      "✏️ *Kategori Transaksi Berhasil Diubah*",
      "",
      "━━━━━━━━━━━━━━",
      `No: *${parsedEdit.number}*`,
      "",
      "Sebelum:",
      `*${oldValue}*`,
      "",
      "Sesudah:",
      `*${category.name}*`,
      "",
      "Judul:",
      `*${String(txRow.title ?? selectedTransaction.title ?? "-")}*`,
      "",
      "Nominal:",
      `*${formatIDR(amount)}*`,
    ];
    if (budgetSection) replyLines.push("", budgetSection);
    return {
      reply: replyLines.join("\n"),
      parsedLog: { command: "edit_transaction_category", transactionId, oldCategory: oldValue, newCategory: category.name },
    };
  }
  if (parsedEdit.field === "account") {
    const accountInput = String(parsedEdit.value);
    const account = matchedAccountForDetection ?? await findAccount(userId, accountInput);
    if (!account) return { reply: `❌ Akun *${accountInput}* tidak ditemukan.`, parsedLog: { command: "edit_transaction_failed", reason: "account_not_found", transactionId, field: "account", value: accountInput } };
    const oldValue = String(selectedTransaction.accountName ?? "-");
    await updateTransactionRequiredFields(transactionId, userId, { account_id: account.id });
    await updateTransactionOptionalField(transactionId, userId, "account_name", account.name);
    await updateTransactionOptionalField(transactionId, userId, "account", account.name);
    return {
      reply: [
        "✏️ *Akun Transaksi Berhasil Diubah*",
        "",
        "━━━━━━━━━━━━━━",
        `No: *${parsedEdit.number}*`,
        "",
        "Sebelum:",
        `*${oldValue}*`,
        "",
        "Sesudah:",
        `*${account.name}*`,
      ].join("\n"),
      parsedLog: { command: "edit_transaction_account", transactionId, oldAccount: oldValue, newAccount: account.name },
    };
  }
  const dateInput = String(parsedEdit.value);
  const newDate = parseEditDateToken(dateInput);
  console.log("[EDIT DATE PARSED]", {
    input: dateInput,
    parsedDate: newDate,
  });
  if (!newDate) return { reply: "⚠️ Format tanggal tidak valid.\n\nGunakan format:\n01/06\n01/06/2026\n2026-06-01", parsedLog: { command: "edit_transaction_failed", reason: "invalid_date", transactionId, value: dateInput } };
  const oldValue = String(selectedTransaction.date ?? "-");
  const updatedField = await updateTransactionDateField(transactionId, userId, newDate);
  return {
    reply: [
      "✏️ Transaksi Berhasil Diedit",
      "",
      "━━━━━━━━━━━━━━",
      `No: ${parsedEdit.number}`,
      `Kategori: ${String(selectedTransaction.categoryName ?? "-")}`,
      `Judul: ${String(txRow.title ?? selectedTransaction.title ?? "-")}`,
      "",
      "📅 Tanggal Baru:",
      formatEditDateForReply(newDate),
    ].join("\n"),
    parsedLog: { command: "edit_transaction", transactionId, field: "date", updatedField, oldValue, newValue: newDate },
  };
}

async function handleEditLastTransactionAccount(userId: string, normalized: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const accountNameInput = normalized.replace(/^edit akun\s+/, "").trim();
  if (!accountNameInput) {
    return { reply: "⚠️ Nama akun belum diisi.\n\nContoh:\nedit akun cash", parsedLog: { command: "edit_account_failed", reason: "missing_account_name" } };
  }

  const { data: lastTx, error: lastTxError } = await supabase
    .from("transactions")
    .select("id,title,type,account_id,notes")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .ilike("notes", "%WhatsApp%")
    .order("inserted_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastTxError) throw lastTxError;
  if (!lastTx) {
    return { reply: "⚠️ Tidak ada transaksi WhatsApp yang bisa diubah.", parsedLog: { command: "edit_account_failed", reason: "last_transaction_not_found" } };
  }

  if (String(lastTx.type ?? "") === "transfer") {
    return { reply: "⚠️ Edit akun belum mendukung transaksi transfer.", parsedLog: { command: "edit_account_failed", reason: "transfer_not_supported" } };
  }

  const newAccount = await findAccount(userId, accountNameInput);
  if (!newAccount) {
    return { reply: `❌ Akun *${accountNameInput}* tidak ditemukan.`, parsedLog: { command: "edit_account_failed", reason: "account_not_found", accountName: accountNameInput } };
  }

  const oldAccountId = String(lastTx.account_id ?? "");
  const { data: oldAccount } = await supabase.from("accounts").select("name").eq("id", oldAccountId).eq("user_id", userId).maybeSingle();
  const oldAccountName = String(oldAccount?.name ?? "-");

  const { error: updateError } = await supabase
    .from("transactions")
    .update({ account_id: newAccount.id })
    .eq("id", String(lastTx.id))
    .eq("user_id", userId);
  if (updateError) throw updateError;

  return {
    reply: [
      "✅ Akun transaksi terakhir diperbarui",
      "",
      `Judul: ${String(lastTx.title ?? "-")}`,
      `Akun lama: ${oldAccountName}`,
      `Akun baru: ${newAccount.name}`,
    ].join("\n"),
    parsedLog: { command: "edit_account", transactionId: String(lastTx.id), oldAccountName, newAccountName: newAccount.name },
  };
}

function isDebtRowOpen(row: Record<string, JsonValue>): boolean {
  const status = getDebtStatus(row);
  if (["paid", "lunas", "deleted", "hapus", "cancelled", "canceled", "closed"].includes(status)) return false;
  if (row.is_paid === true || row.deleted_at || row.is_active === false) return false;
  return true;
}

function rowHasDebtTypeField(row: Record<string, JsonValue>): boolean {
  return row.type !== undefined || row.kind !== undefined || row.debt_type !== undefined;
}

function isDebtTypeRow(row: Record<string, JsonValue>, type: "hutang" | "piutang"): boolean {
  const kind = getDebtKind(row);
  if (type === "hutang") return kind.includes("hutang") || kind.includes("debt") || kind.includes("payable");
  return kind.includes("piutang") || kind.includes("receivable");
}

async function getOpenDebts(userId: string): Promise<Array<Record<string, JsonValue>>> {
  const { data, error } = await supabase
    .from("debts")
    .select("*")
    .eq("user_id", userId);
  if (error) throw error;
  return ((data ?? []) as Array<Record<string, JsonValue>>).filter(isDebtRowOpen);
}

async function findOpenDebtByParty(userId: string, debtType: DebtType, partyName: string): Promise<Record<string, JsonValue> | null> {
  const { data, error } = await supabase
    .from("debts")
    .select("*")
    .eq("user_id", userId);
  if (error) throw error;

  const normalizedParty = normalizeText(partyName);
  const rows = ((data ?? []) as Array<Record<string, JsonValue>>).filter(isDebtRowOpen);
  return rows.find((row) => {
    const hasTypeField = rowHasDebtTypeField(row);
    if (hasTypeField && !isDebtTypeRow(row, debtType === "debt" ? "hutang" : "piutang")) return false;
    if (!hasTypeField && debtType !== "debt") return false;
    const names = [
      getDebtName(row),
      row.party_name,
      row.person_name,
      row.counterparty_name,
    ].map((value) => normalizeText(String(value ?? ""))).filter(Boolean);
    return names.some((name) => name.includes(normalizedParty) || normalizedParty.includes(name));
  }) ?? null;
}

async function findOpenDebtsByParty(userId: string, debtType: DebtType, partyName: string): Promise<Array<Record<string, JsonValue>>> {
  const { data, error } = await supabase
    .from("debts")
    .select("*")
    .eq("user_id", userId);
  if (error) throw error;

  const normalizedParty = normalizeText(partyName);
  const rows = ((data ?? []) as Array<Record<string, JsonValue>>).filter(isDebtRowOpen);
  return rows.filter((row) => {
    const hasTypeField = rowHasDebtTypeField(row);
    if (hasTypeField && !isDebtTypeRow(row, debtType === "debt" ? "hutang" : "piutang")) return false;
    if (!hasTypeField && debtType !== "debt") return false;
    const names = [
      getDebtName(row),
      row.party_name,
      row.person_name,
      row.counterparty_name,
    ].map((value) => normalizeText(String(value ?? ""))).filter(Boolean);
    return names.some((name) => name.includes(normalizedParty) || normalizedParty.includes(name));
  });
}

async function findOpenDebtById(userId: string, debtId: string, debtType: DebtType): Promise<Record<string, JsonValue> | null> {
  const { data, error } = await supabase
    .from("debts")
    .select("*")
    .eq("id", debtId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as Record<string, JsonValue>;
  if (!isDebtRowOpen(row)) return null;
  const hasTypeField = rowHasDebtTypeField(row);
  if (hasTypeField && !isDebtTypeRow(row, debtType === "debt" ? "hutang" : "piutang")) return null;
  if (!hasTypeField && debtType !== "debt") return null;
  return row;
}


function accountHasPrimaryFlag(row: Record<string, JsonValue>): boolean {
  return row.is_default === true ||
    row.default === true ||
    row.is_primary === true ||
    row.primary === true ||
    row.is_main === true ||
    row.main === true ||
    row.is_utama === true ||
    normalizeText(String(row.name ?? "")) === "utama";
}

async function findPrimaryAccount(userId: string): Promise<{ id: string; name: string; type: string } | null> {
  const { data, error } = await getAccountsBaseQuery(userId, "*");
  if (error) throw error;
  const rows = (data ?? []) as Array<Record<string, JsonValue>>;
  const row = rows.find(accountHasPrimaryFlag) ?? (rows.length === 1 ? rows[0] : null);
  if (!row) return null;
  return { id: String(row.id), name: String(row.name), type: String(row.type ?? "") };
}

async function findLastDebtPaymentAccount(userId: string, debtType: DebtType): Promise<{ id: string; name: string; type: string } | null> {
  const rows = await getOpenDebts(userId);
  const debtIds = rows
    .filter((row) => {
      const hasTypeField = rowHasDebtTypeField(row);
      if (hasTypeField) return isDebtTypeRow(row, debtType === "debt" ? "hutang" : "piutang");
      return debtType === "debt";
    })
    .map((row) => String(row.id ?? ""))
    .filter(Boolean);
  if (debtIds.length === 0) return null;

  const { data, error } = await supabase
    .from("debt_payments")
    .select("account_id,date")
    .eq("user_id", userId)
    .in("debt_id", debtIds)
    .not("account_id", "is", null)
    .order("date", { ascending: false })
    .limit(1);
  if (error) throw error;
  const accountId = String(((data ?? []) as Array<Record<string, JsonValue>>)[0]?.account_id ?? "");
  if (!accountId) return null;
  return await getAccountById(userId, accountId);
}

async function resolveDebtPaymentAccount(userId: string, debtType: DebtType, accountName: string | null): Promise<{ account: { id: string; name: string; type: string } | null; status: string; requestedName: string | null }> {
  if (accountName) {
    const account = await findAccount(userId, accountName);
    return { account, status: account ? "explicit" : "not_found", requestedName: accountName };
  }

  const lastPaymentAccount = await findLastDebtPaymentAccount(userId, debtType);
  if (lastPaymentAccount) return { account: lastPaymentAccount, status: "last_payment", requestedName: null };

  const primaryAccount = await findPrimaryAccount(userId);
  if (primaryAccount) return { account: primaryAccount, status: "primary", requestedName: null };

  return { account: null, status: "needs_account", requestedName: null };
}

function getDebtPaidField(row: Record<string, JsonValue>): string | null {
  return "paid_amount" in row
    ? "paid_amount"
    : "paid" in row
    ? "paid"
    : "amount_paid" in row
    ? "amount_paid"
    : "total_paid" in row
    ? "total_paid"
    : "paid_total" in row
    ? "paid_total"
    : null;
}

function getDebtDisplayName(row: Record<string, JsonValue>, fallback: string): string {
  const name = getDebtName(row);
  if (name && name !== "-") return name;
  return String(row.party_name ?? fallback);
}

async function processDebtPayment(input: {
  userId: string;
  rawMessage: string;
  debtType: DebtType;
  debt: Record<string, JsonValue>;
  amount: number;
  account: { id: string; name: string; type: string };
  date: string;
  paymentSource: "number" | "name";
  selectorName: string;
}): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const { userId, rawMessage, debtType, debt, amount, account, date, paymentSource, selectorName } = input;
  const totalAmount = getDebtTotalAmount(debt);
  const paidTotal = getDebtPaidAmount(debt);
  const remaining = Math.max(0, totalAmount - paidTotal);
  const debtId = String(debt.id ?? "");
  const debtName = getDebtDisplayName(debt, selectorName);

  if (amount > remaining) {
    return {
      reply: `⚠️ Nominal melebihi sisa hutang.\n\nSisa hutang: ${formatIDR(remaining)}`,
      parsedLog: { command: "debt_payment", status: "amount_exceeds_remaining", debtId, amount, accountId: account.id, paymentSource },
    };
  }

  const txType = debtType === "debt" ? "expense" : "income";
  const paymentCategory = await findPaymentCategory(userId, debtType);
  console.log("[PAY DEBT CATEGORY]", {
    categoryName: paymentCategory?.name ?? null,
    categoryId: paymentCategory?.id ?? null,
  });
  const { data: paymentTx, error: paymentTxErr } = await supabase.from("transactions").insert({
    user_id: userId,
    date,
    type: txType,
    category_id: paymentCategory?.id ?? null,
    account_id: account.id,
    amount,
    title: `${debtType === "debt" ? "Bayar hutang" : "Bayar piutang"} ${debtName}`,
    notes: debtType === "debt" ? "WhatsApp bayar hutang" : "WhatsApp bayar piutang",
  }).select("id").single();
  if (paymentTxErr) throw paymentTxErr;

  await createDebtPayment({
    userId,
    debtId,
    accountId: account.id,
    transactionId: String(paymentTx.id),
    amount,
    date,
    notes: `WhatsApp: ${rawMessage}`,
  });

  const newPaidTotal = paidTotal + amount;
  const newRemaining = Math.max(0, totalAmount - newPaidTotal);
  const nextStatus = newRemaining === 0 ? "paid" : "ongoing";
  const paidField = getDebtPaidField(debt);
  if (!paidField) {
    return { reply: "❌ Kolom pembayaran hutang tidak ditemukan di schema.", parsedLog: { command: "debt_payment", status: "payment_field_not_found", debtId, amount, accountId: account.id, paymentSource } };
  }
  console.log("[DEBT UPDATE FIELD]", { field: paidField, value: newPaidTotal });
  const debtUpdate: Record<string, JsonValue> = { [paidField]: newPaidTotal };
  if ("status" in debt) debtUpdate.status = nextStatus;
  const { error: updateDebtErr } = await supabase.from("debts").update(debtUpdate).eq("id", debtId).eq("user_id", userId);
  if (updateDebtErr) throw updateDebtErr;

  console.log("[DEBT PAYMENT]", {
    debtId,
    amount,
    paymentSource,
    accountName: account.name,
  });

  const balanceSection = await buildBalanceSection(userId);
  const debtLabel = debtType === "debt" ? "Hutang" : "Piutang";
  const paidLabel = debtType === "debt" ? "Dibayar" : "Diterima";
  const warnings = [
    `${debtLabel}: ${debtName}`,
    `${paidLabel}: ${formatIDR(amount)}`,
    `Sisa: ${formatIDR(newRemaining)}`,
  ];
  if (!paymentCategory?.name) warnings.push("⚠️ Kategori Hutang/Piutang atau Lainnya belum ditemukan, transaksi dicatat tanpa kategori.");

  return {
    reply: await buildTransactionSuccessMessage({ userId,
      type: txType,
      categoryName: paymentCategory?.name ?? null,
      title: `${debtType === "debt" ? "Bayar hutang" : "Bayar piutang"} ${debtName}`,
      amount,
      accountName: account.name,
      date,
      balanceSection,
      warnings,
    }),
    parsedLog: { command: "debt_payment", debtId, amount, accountId: account.id, accountName: account.name, categoryId: paymentCategory?.id ?? null, categoryName: paymentCategory?.name ?? null, paymentSource },
  };
}

async function handlePendingDebtPaymentAccount(userId: string, contextKey: string, accountName: string, rawMessage: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> } | null> {
  const pendingLookup = await getLatestPendingDebtPaymentSession(userId, contextKey);
  if (!pendingLookup) return null;
  if (pendingLookup.expired) {
    return {
      reply: ["⚠️ *Sesi Pembayaran Habis*", "", "Kirim ulang:", "*bayar hutang 1 522010 seabank*"].join("\n"),
      parsedLog: { command: "pending_debt_payment_expired" },
    };
  }

  const account = await findAccount(userId, accountName);
  if (!account) {
    return {
      reply: ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${accountName}*`, "", "Ketik:", "*akun*"].join("\n"),
      parsedLog: { command: "pending_debt_payment_failed", reason: "account_not_found", accountName },
    };
  }

  const session = pendingLookup.session;
  const debt = await findOpenDebtById(userId, session.debtId, session.debtType);
  if (!debt) {
    return {
      reply: "⚠️ Data hutang/piutang tidak ditemukan.",
      parsedLog: { command: "pending_debt_payment_failed", reason: "debt_not_found", debtId: session.debtId, accountName },
    };
  }

  console.log("[PENDING DEBT PAYMENT COMPLETE]", {
    debtType: session.debtType === "debt" ? "hutang" : "piutang",
    debtId: session.debtId,
    accountName,
  });

  const result = await processDebtPayment({
    userId,
    rawMessage,
    debtType: session.debtType,
    debt,
    amount: session.amount,
    account,
    date: session.date,
    paymentSource: "number",
    selectorName: session.debtName,
  });

  return {
    reply: result.reply,
    parsedLog: { ...result.parsedLog, command: "pending_debt_payment_complete" },
  };
}

async function createDebtPayment(input: {
  userId: string;
  debtId: string;
  accountId: string;
  transactionId: string;
  amount: number;
  date: string;
  notes: string;
}): Promise<void> {
  const { error } = await supabase.from("debt_payments").insert({
    debt_id: input.debtId,
    user_id: input.userId,
    account_id: input.accountId,
    transaction_id: input.transactionId,
    amount: input.amount,
    date: input.date,
    notes: input.notes,
  });
  if (error) throw error;
}

function getDebtTotalAmount(row: any): number {
  return Number(
    row.total_amount ??
    row.amount ??
    row.nominal ??
    row.total ??
    row.value ??
    0,
  );
}

function getDebtPaidAmount(row: any): number {
  return Number(
    row.paid_amount ??
    row.paid ??
    row.amount_paid ??
    row.total_paid ??
    row.paid_total ??
    0,
  );
}

function getDebtRemainingAmount(row: any): number {
  const explicit = row.remaining_amount ?? row.remaining ?? row.sisa ?? row.balance;
  if (explicit !== undefined && explicit !== null) return Number(explicit);

  return Math.max(getDebtTotalAmount(row) - getDebtPaidAmount(row), 0);
}

function getDebtName(row: any): string {
  return String(
    row.name ??
    row.title ??
    row.label ??
    row.description ??
    row.note ??
    row.party_name ??
    row.person_name ??
    row.counterparty_name ??
    "-",
  );
}

function getDebtDueDate(row: any): string | null {
  return (
    row.due_date ??
    row.due_at ??
    row.dueDate ??
    row.jatuh_tempo ??
    row.deadline ??
    null
  );
}

function getDebtKind(row: any): string {
  return String(
    row.kind ??
    row.type ??
    row.debt_type ??
    row.category ??
    "",
  ).toLowerCase();
}

function getDebtStatus(row: any): string {
  return String(row.status ?? row.state ?? "").toLowerCase();
}

function formatDebtDateLocal(value: string): string {
  const raw = String(value ?? "").trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw || "-";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = String(date.getFullYear());
  return `${day}/${month}/${year}`;
}

function formatDebtDueDate(row: any): string {
  const due = getDebtDueDate(row);
  if (!due) return "-";
  return formatDebtDateLocal(String(due));
}

function getDebtDueDateField(row: Record<string, JsonValue>): string | null {
  if ("due_date" in row) return "due_date";
  if ("due_at" in row) return "due_at";
  if ("jatuh_tempo" in row) return "jatuh_tempo";
  if ("deadline" in row) return "deadline";
  return null;
}

async function getDebtInsertSchemaSample(userId: string): Promise<Record<string, JsonValue> | null> {
  const { data, error } = await supabase
    .from("debts")
    .select("*")
    .eq("user_id", userId)
    .limit(1);
  if (error) throw error;
  return ((data ?? []) as Array<Record<string, JsonValue>>)[0] ?? null;
}

async function insertDebtSchemaSafe(input: {
  userId: string;
  debtType: DebtType;
  name: string;
  amount: number;
  dueDate: string;
  accountId: string | null;
  rawMessage: string;
}): Promise<{ dueField: string; accountSaved: boolean }> {
  const dueFields = ["due_date", "due_at", "jatuh_tempo", "deadline"];
  const sample = await getDebtInsertSchemaSample(input.userId);
  const hintedDueField = sample ? getDebtDueDateField(sample) : null;
  const dueFieldCandidates = hintedDueField ? [hintedDueField] : dueFields;
  const canSaveAccountBySample = Boolean(sample && "account_id" in sample);
  let lastError: { code?: string; message?: string } | null = null;

  for (const dueField of dueFieldCandidates) {
    const accountModes = input.accountId && (!sample || canSaveAccountBySample) ? [true, false] : [false];
    for (const saveAccount of accountModes) {
      const payload: Record<string, JsonValue> = {
        user_id: input.userId,
        type: input.debtType,
        party_name: input.name,
        title: `${input.debtType === "debt" ? "Hutang" : "Piutang"} ${input.name}`,
        date: getTodayJakarta(),
        [dueField]: input.dueDate,
        amount: input.amount,
        paid_total: 0,
        status: "ongoing",
        notes: `WhatsApp: ${input.rawMessage}`,
      };
      if (saveAccount && input.accountId) payload.account_id = input.accountId;

      const { error } = await supabase.from("debts").insert(payload);
      if (!error) return { dueField, accountSaved: saveAccount && Boolean(input.accountId) };
      lastError = error;
      if (!isMissingColumnError(error)) throw error;
    }
  }

  throw new Error(lastError?.message || "Kolom jatuh tempo hutang tidak ditemukan di schema.");
}

function buildMissingDebtDueDateReply(): string {
  return [
    "⚠️ *Jatuh Tempo Belum Disebutkan*",
    "",
    "Contoh:",
    "",
    "• tambah hutang paylater tiktok 45115 01/07",
    "• tambah hutang kredivo 999000 15/07",
    "• tambah piutang andi 500000 10/07",
  ].join("\n");
}

function buildAddDebtSuccessReply(input: { debtType: DebtType; name: string; amount: number; dueDate: string; accountName: string | null }): string {
  const isDebt = input.debtType === "debt";
  const debtLabel = isDebt ? "Hutang" : "Piutang";
  const lines = [
    `✅ *${debtLabel} Berhasil Dicatat*`,
    "",
    "━━━━━━━━━━━━━━",
    "📌 Nama:",
    `*${toTitleCase(input.name)}*`,
    "",
    "💰 Nominal:",
    `*${formatIDR(input.amount)}*`,
    "",
    "📅 Jatuh Tempo:",
    `*${formatEditDateForReply(input.dueDate)}*`,
  ];

  lines.push("", "🏦 Akun:", `*${input.accountName ? toTitleCase(input.accountName) : "-"}*`);

  lines.push(
    "",
    "Catatan:",
    isDebt
      ? "_Hutang tidak dihitung sebagai pengeluaran sampai kamu membayarnya._"
      : "_Piutang tidak dihitung sebagai pemasukan sampai dibayar._",
  );

  return lines.join("\n");
}

async function findLastDisplayedDebtList(userId: string, debtType?: DebtType): Promise<Array<Record<string, JsonValue>> | null> {
  const { data, error } = await supabase
    .from("whatsapp_message_logs")
    .select("parsed,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  const expectedLegacyCommand = debtType === "receivable" ? "piutang_list" : "hutang_list";
  const expectedType = debtType === "receivable" ? "piutang" : debtType === "debt" ? "hutang" : null;
  for (const row of (data ?? []) as Array<Record<string, JsonValue>>) {
    const parsed = row.parsed as Record<string, JsonValue> | null;
    if (!parsed) continue;
    const command = String(parsed.command ?? "");
    const parsedType = String(parsed.debtType ?? parsed.type ?? "");
    const matchesCommand = command === "debt_list"
      ? !expectedType || parsedType === expectedType || parsedType === debtType
      : command === expectedLegacyCommand || (!debtType && (command === "hutang_list" || command === "piutang_list"));
    if (!matchesCommand) continue;
    const displayedDebts = parsed.displayedDebts as JsonValue;
    if (Array.isArray(displayedDebts)) return displayedDebts as Array<Record<string, JsonValue>>;
  }
  return null;
}


function readParsedMessageLog(value: JsonValue | undefined): Record<string, JsonValue> | null {
  if (!value) return null;
  if (typeof value === "object" && !Array.isArray(value)) return value as Record<string, JsonValue>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, JsonValue>;
    } catch {
      return null;
    }
  }
  return null;
}

async function findLastDisplayedDebtListByContext(userId: string, contextKey: string, debtWord: "hutang" | "piutang"): Promise<Array<Record<string, JsonValue>> | null> {
  const { data, error } = await supabase
    .from("whatsapp_message_logs")
    .select("parsed,created_at")
    .eq("user_id", userId)
    .eq("phone", contextKey)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;

  const expectedCommand = debtWord === "hutang" ? "hutang_list" : "piutang_list";
  for (const row of (data ?? []) as Array<Record<string, JsonValue>>) {
    const parsed = readParsedMessageLog(row.parsed);
    if (!parsed) continue;
    const command = String(parsed.command ?? "");
    const parsedType = String(parsed.debtType ?? parsed.type ?? "");
    const matchesCommand = command === expectedCommand || (command === "debt_list" && (parsedType === debtWord || parsedType === (debtWord === "hutang" ? "debt" : "receivable")));
    if (!matchesCommand) continue;

    const displayedDebts = parsed.displayedDebts as JsonValue;
    if (Array.isArray(displayedDebts)) return displayedDebts as Array<Record<string, JsonValue>>;
  }

  return null;
}

function parsePayDebtByNumberRest(rest: string): { amount: number; accountName: string | null } | null {
  const tokens = rest.trim().split(/\s+/).filter(Boolean);
  const amountIndex = tokens.findIndex((token) => parseAmount(token) > 0);
  if (amountIndex < 0) return null;

  const amount = parseAmount(tokens[amountIndex]);
  const accountName = tokens.slice(amountIndex + 1).join(" ").trim() || null;
  return { amount, accountName };
}

async function handlePayDebtByNumberCommand(userId: string, contextKey: string, rawMessage: string, normalized: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> } | null> {
  const match = normalized.match(/^bayar\s+(hutang|piutang)\s+(\d+)\s+(.+)$/i);
  if (!match) return null;

  const debtWord = match[1].toLowerCase() as "hutang" | "piutang";
  const debtType: DebtType = debtWord === "hutang" ? "debt" : "receivable";
  const number = Number(match[2]);
  const rest = match[3].trim();
  const debtLabel = debtWord === "hutang" ? "Hutang" : "Piutang";
  console.log("[PAY DEBT NUMBER ROUTE]", { debtType: debtWord, number, rest });

  const parsedRest = parsePayDebtByNumberRest(rest);
  const amount = parsedRest?.amount ?? 0;
  const accountName = parsedRest?.accountName ?? null;
  console.log("[PAY DEBT NUMBER PARSED]", { amount, accountName });
  if (!parsedRest || amount <= 0) {
    return {
      reply: "⚠️ Nominal tidak valid.",
      parsedLog: { command: "debt_payment_number", status: "invalid_amount", debtType: debtWord, number, rest },
    };
  }

  const list = await findLastDisplayedDebtListByContext(userId, contextKey, debtWord);
  const displayedDebts = list ?? [];
  console.log("[PAY DEBT LAST LIST]", { found: Boolean(list), count: displayedDebts.length });
  if (!list) {
    return {
      reply: [`⚠️ Belum Ada List ${debtLabel}`, "", `Ketik: ${debtWord}`].join("\n"),
      parsedLog: { command: "debt_payment_number", status: "list_not_found", debtType: debtWord, number, amount, accountName },
    };
  }

  const selected = displayedDebts.find((item) => Number((item as Record<string, JsonValue>).no ?? 0) === number) as Record<string, JsonValue> | undefined;
  if (!selected) {
    return {
      reply: `❌ Nomor ${debtLabel} Tidak Ditemukan`,
      parsedLog: { command: "debt_payment_number", status: "number_not_found", debtType: debtWord, number, amount, accountName },
    };
  }

  const debtId = String(selected.id ?? "");
  const { data: debtRow, error: debtError } = await supabase
    .from("debts")
    .select("*")
    .eq("id", debtId)
    .eq("user_id", userId)
    .maybeSingle();
  if (debtError) throw debtError;
  if (!debtRow) {
    return {
      reply: "⚠️ Data hutang/piutang tidak ditemukan.",
      parsedLog: { command: "debt_payment_number", status: "debt_not_found", debtType: debtWord, number, debtId, amount, accountName },
    };
  }

  const debt = debtRow as Record<string, JsonValue>;
  const debtName = getDebtDisplayName(debt, String(selected.name ?? selected.title ?? selected.party_name ?? debtLabel));

  if (!accountName) {
    const pendingSession: PendingDebtPaymentSession = {
      debtType,
      debtId,
      debtName,
      amount,
      accountName: null,
      date: getTodayJakarta(),
    };
    return {
      reply: await buildPendingDebtPaymentReply(userId, pendingSession),
      parsedLog: buildPendingDebtPaymentLog(pendingSession),
    };
  }

  const account = await findAccount(userId, accountName);
  if (!account) {
    return {
      reply: ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${accountName}*`, "", "Ketik:", "*akun*"].join("\n"),
      parsedLog: { command: "debt_payment_number", status: "account_not_found", debtType: debtWord, number, debtId, amount, accountName },
    };
  }

  return await processDebtPayment({
    userId,
    rawMessage,
    debtType,
    debt,
    amount,
    account,
    date: getTodayJakarta(),
    paymentSource: "number",
    selectorName: debtName,
  });

}

async function updateDebtAmount(userId: string, debtId: string, amount: number): Promise<void> {
  const { data: row, error: rowError } = await supabase.from("debts").select("*").eq("id", debtId).eq("user_id", userId).maybeSingle();
  if (rowError) throw rowError;
  if (!row) throw new Error("Debt not found");
  const debtRow = row as Record<string, JsonValue>;
  const field = "total_amount" in debtRow
    ? "total_amount"
    : "amount" in debtRow
    ? "amount"
    : "nominal" in debtRow
    ? "nominal"
    : "total" in debtRow
    ? "total"
    : "value" in debtRow
    ? "value"
    : null;
  if (!field) throw new Error("DEBT_AMOUNT_FIELD_NOT_FOUND");
  console.log("[DEBT UPDATE FIELD]", { field, value: amount });
  const { error } = await supabase.from("debts").update({ [field]: amount }).eq("id", debtId).eq("user_id", userId);
  if (error) throw error;
}

async function updateDebtDueDate(userId: string, debtId: string, parsedDate: string): Promise<string> {
  const { data: row, error: rowError } = await supabase.from("debts").select("*").eq("id", debtId).eq("user_id", userId).maybeSingle();
  if (rowError) throw rowError;
  if (!row) throw new Error("Debt not found");
  const debtRow = row as Record<string, JsonValue>;
  const field = "due_date" in debtRow
    ? "due_date"
    : "due_at" in debtRow
    ? "due_at"
    : "jatuh_tempo" in debtRow
    ? "jatuh_tempo"
    : "deadline" in debtRow
    ? "deadline"
    : null;
  if (!field) throw new Error("DEBT_DUE_DATE_FIELD_NOT_FOUND");
  console.log("[EDIT DEBT DUE DATE FIELD]", {
    field,
    parsedDate,
  });
  const { error } = await supabase.from("debts").update({ [field]: parsedDate }).eq("id", debtId).eq("user_id", userId);
  if (error) throw error;
  return field;
}

async function softDeleteDebt(userId: string, debtId: string): Promise<void> {
  const { data: row, error: rowError } = await supabase.from("debts").select("*").eq("id", debtId).eq("user_id", userId).maybeSingle();
  if (rowError) throw rowError;
  if (!row) throw new Error("Debt not found");
  const debtRow = row as Record<string, JsonValue>;
  if ("deleted_at" in debtRow) {
    const { error } = await supabase.from("debts").update({ deleted_at: new Date().toISOString() }).eq("id", debtId).eq("user_id", userId);
    if (error) throw error;
    return;
  }
  if ("status" in debtRow) {
    const { error } = await supabase.from("debts").update({ status: "deleted" }).eq("id", debtId).eq("user_id", userId);
    if (error) throw error;
    return;
  }
  if ("is_active" in debtRow) {
    const { error } = await supabase.from("debts").update({ is_active: false }).eq("id", debtId).eq("user_id", userId);
    if (error) throw error;
    return;
  }
  throw new Error("DEBT_SAFE_DELETE_NOT_SUPPORTED");
}

async function handleDebtCommand(userId: string, rawMessage: string, normalized: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  if (normalized === "hutang" || normalized === "piutang") {
    const type = normalized === "hutang" ? "hutang" : "piutang";
    let rows: Array<Record<string, JsonValue>> = [];
    try {
      rows = await getOpenDebts(userId);
    } catch (error) {
      console.error("[DEBT QUERY ERROR]", error);
      const message = error instanceof Error ? error.message : String(error);
      return { reply: `❌ *Gagal Mengambil Hutang*\n${message}`, parsedLog: { command: `${type}_list`, status: "query_error", error: message } };
    }

    console.log("[DEBT ROW SAMPLE]", rows?.[0]);
    const hasTypeField = rows.some(rowHasDebtTypeField);
    const filteredRows = type === "hutang"
      ? hasTypeField ? rows.filter((row) => isDebtTypeRow(row, "hutang")) : rows
      : hasTypeField ? rows.filter((row) => isDebtTypeRow(row, "piutang")) : [];

    console.log("[DEBT LIST BUILT]", { type, count: filteredRows.length });

    const title = type === "hutang" ? "💳 *Hutang Aktif*" : "📒 *Piutang Aktif*";
    const emptyText = type === "hutang" ? "ℹ️ Tidak ada hutang aktif." : "ℹ️ Tidak ada piutang aktif.";
    const command = "debt_list";
    if (filteredRows.length === 0) return { reply: `${title}\n\n━━━━━━━━━━━━━━\n${emptyText}`, parsedLog: { command, debtType: type, displayedDebts: [] } };

    const displayedDebts = filteredRows.map((row, i) => {
      const totalAmount = getDebtTotalAmount(row);
      const paidAmount = getDebtPaidAmount(row);
      const remainingAmount = getDebtRemainingAmount(row);
      const dueDate = formatDebtDueDate(row);
      const rawDueDate = getDebtDueDate(row);
      console.log("[DEBT SCHEMA SAFE]", { totalAmount, paidAmount, remainingAmount, dueDate });
      return { no: i + 1, id: String(row.id ?? ""), name: getDebtName(row), totalAmount, paidAmount, remainingAmount, dueDate, rawDueDate };
    });

    const totalDebt = filteredRows.reduce((sum, row) => sum + getDebtTotalAmount(row), 0);
    const totalPaid = filteredRows.reduce((sum, row) => sum + getDebtPaidAmount(row), 0);
    const totalRemaining = filteredRows.reduce((sum, row) => sum + getDebtRemainingAmount(row), 0);
    const count = filteredRows.length;
    console.log("[DEBT SUMMARY]", {
      totalDebt,
      totalPaid,
      totalRemaining,
      count,
    });

    const today = new Date(`${getTodayJakarta()}T00:00:00+07:00`);
    const dueSoonDebts = displayedDebts.filter((item) => {
      if (!item.rawDueDate) return false;
      const parsedDueDate = parseFlexibleDate(String(item.rawDueDate).slice(0, 10));
      if (!parsedDueDate) return false;
      const due = new Date(`${parsedDueDate}T00:00:00+07:00`);
      const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 7;
    });
    console.log("[DUE SOON DEBTS]", { count: dueSoonDebts.length });

    const summaryLabel = type === "hutang" ? "Hutang" : "Piutang";
    const paidLabel = type === "hutang" ? "Dibayar" : "Diterima";
    const summaryLines = [
      "📊 Ringkasan",
      "",
      `💰 Total ${summaryLabel}:`,
      formatIDR(totalDebt),
      "",
      `💸 Total ${paidLabel}:`,
      formatIDR(totalPaid),
      "",
      "🧾 Total Sisa:",
      formatIDR(totalRemaining),
      "",
      `📋 Jumlah ${summaryLabel}:`,
      `${count} data`,
    ];
    const dueSoonLines = dueSoonDebts.length > 0
      ? [
        "",
        "⚠️ Jatuh Tempo Dekat",
        "",
        ...dueSoonDebts.map((item) => `• ${toTitleCase(String(item.name))} — ${item.dueDate}`),
      ]
      : [];
    const lines = displayedDebts.map((item) => `${item.no}. *${item.name}*\n   💰 Total: *${formatIDR(item.totalAmount)}*\n   💸 ${paidLabel}: *${formatIDR(item.paidAmount)}*\n   🧾 Sisa: *${formatIDR(item.remainingAmount)}*\n   📅 Jatuh Tempo: *${item.dueDate}*`);
    const paymentHint = type === "hutang"
      ? `\n\n━━━━━━━━━━━━━━\n💸 Bayar:\n• bayar hutang 1 100000\n• bayar hutang 1 100000 seabank`
      : `\n\n━━━━━━━━━━━━━━\n💸 Bayar:\n• bayar piutang 1 100000\n• bayar piutang 1 100000 cash`;
    const editHint = type === "hutang" ? `\n\n✏️ Edit:\n• edit hutang 1 200rb\n• edit hutang 1 01/07\n\n🗑️ Hapus:\n• hapus hutang 1` : "";
    return { reply: `${title}\n\n━━━━━━━━━━━━━━\n${[...summaryLines, ...dueSoonLines].join("\n")}\n\n━━━━━━━━━━━━━━\n\n${lines.join("\n\n")}${paymentHint}${editHint}`, parsedLog: { command, debtType: type, displayedDebts, totalDebt, totalPaid, totalRemaining, count, dueSoonCount: dueSoonDebts.length } };
  }

  const editMatch = normalized.match(/^edit\s+hutang\s+(\d+)\s+(.+)$/);
  if (editMatch) {
    const number = Number(editMatch[1]);
    const rawValue = editMatch[2].trim();
    const isDate = isDateLike(rawValue);
    const parsedDate = isDate ? parseFlexibleDate(rawValue) : null;
    const parsedAmount = isDate ? null : parseAmount(rawValue);
    console.log("[EDIT DEBT VALUE DETECT]", {
      rawValue,
      isDate,
      parsedDate,
      parsedAmount,
    });
    console.log("[EDIT DEBT]", { number, amount: parsedAmount, parsedDate });
    if (isDate && !parsedDate) return { reply: "⚠️ Format tanggal tidak valid.\n\nGunakan format:\n01/06\n01/06/2026\n2026-06-01", parsedLog: { command: "edit_hutang", status: "invalid_date", number, rawValue } };
    if (!isDate && (parsedAmount === null || !Number.isFinite(parsedAmount) || parsedAmount <= 0)) return { reply: "⚠️ Nominal tidak valid.", parsedLog: { command: "edit_hutang", status: "invalid_amount" } };
    const displayedDebts = await findLastDisplayedDebtList(userId);
    if (!displayedDebts) return { reply: "⚠️ *Belum Ada List Hutang*\n\nKetik:\n*hutang*", parsedLog: { command: "edit_hutang", status: "list_not_found" } };
    const selected = displayedDebts.find((item) => Number((item as Record<string, JsonValue>).no ?? 0) === number) as Record<string, JsonValue> | undefined;
    if (!selected) return { reply: "❌ *Nomor Hutang Tidak Ditemukan*", parsedLog: { command: "edit_hutang", status: "number_not_found", number } };
    if (isDate && parsedDate) {
      try {
        const field = await updateDebtDueDate(userId, String(selected.id ?? ""), parsedDate);
        return {
          reply: `✏️ *Jatuh Tempo Hutang Diedit*\n\n━━━━━━━━━━━━━━\n📌 Nama: *${String(selected.name ?? "-")}*\n📅 Jatuh Tempo Baru: *${formatEditDateForReply(parsedDate)}*`,
          parsedLog: { command: "edit_hutang", status: "success", field, number, dueDate: parsedDate },
        };
      } catch (error) {
        if (error instanceof Error && error.message === "DEBT_DUE_DATE_FIELD_NOT_FOUND") {
          return { reply: "❌ *Kolom Jatuh Tempo Tidak Ditemukan*\n\nSchema hutang belum punya kolom jatuh tempo.", parsedLog: { command: "edit_hutang", status: "due_date_field_not_found", number } };
        }
        throw error;
      }
    }
    const amount = parsedAmount ?? 0;
    try {
      await updateDebtAmount(userId, String(selected.id ?? ""), amount);
    } catch (error) {
      if (error instanceof Error && error.message === "DEBT_AMOUNT_FIELD_NOT_FOUND") {
        return { reply: "❌ Kolom nominal hutang tidak ditemukan.", parsedLog: { command: "edit_hutang", status: "field_not_found", number } };
      }
      throw error;
    }
    return { reply: `✏️ *Hutang Berhasil Diedit*\n\n━━━━━━━━━━━━━━\n📌 Nama: *${String(selected.name ?? "-")}*\n💰 Nominal Baru: *${formatIDR(amount)}*\n📅 Jatuh Tempo: *${String(selected.dueDate ?? "-")}*`, parsedLog: { command: "edit_hutang", status: "success", number, amount } };
  }

  const deleteMatch = normalized.match(/^hapus\s+hutang\s+(\d+)$/);
  if (deleteMatch) {
    const number = Number(deleteMatch[1]);
    console.log("[DELETE DEBT]", { number });
    const displayedDebts = await findLastDisplayedDebtList(userId);
    if (!displayedDebts) return { reply: "⚠️ *Belum Ada List Hutang*\n\nKetik:\n*hutang*", parsedLog: { command: "hapus_hutang", status: "list_not_found" } };
    const selected = displayedDebts.find((item) => Number((item as Record<string, JsonValue>).no ?? 0) === number) as Record<string, JsonValue> | undefined;
    if (!selected) return { reply: "❌ *Nomor Hutang Tidak Ditemukan*", parsedLog: { command: "hapus_hutang", status: "number_not_found", number } };
    try {
      await softDeleteDebt(userId, String(selected.id ?? ""));
    } catch (error) {
      if (error instanceof Error && error.message === "DEBT_SAFE_DELETE_NOT_SUPPORTED") {
        return { reply: "❌ Schema hutang belum mendukung hapus aman.", parsedLog: { command: "hapus_hutang", status: "schema_not_supported", number } };
      }
      throw error;
    }
    return { reply: `🗑️ *Hutang Berhasil Dihapus*\n\n━━━━━━━━━━━━━━\n📌 Nama: *${String(selected.name ?? "-")}*\n💰 Nominal: *${formatIDR(Number(selected.totalAmount ?? 0))}*`, parsedLog: { command: "hapus_hutang", status: "success", number } };
  }

  const parsedPayment = parseDebtPaymentCommand(rawMessage);
  if (parsedPayment) {
    let debt: Record<string, JsonValue> | null = null;
    if (parsedPayment.paymentSource === "number") {
      const displayedDebts = await findLastDisplayedDebtList(userId, parsedPayment.debtType);
      console.log("[DISPLAYED DEBTS]", displayedDebts);
      if (!displayedDebts) {
        const typeWord = parsedPayment.debtType === "debt" ? "hutang" : "piutang";
        return { reply: `⚠️ *Belum Ada List ${typeWord === "hutang" ? "Hutang" : "Piutang"}*\n\nKetik:\n*${typeWord}*`, parsedLog: { command: "debt_payment", status: "list_not_found", amount: parsedPayment.amount, paymentSource: "number" } };
      }
      const selected = displayedDebts.find((item) => Number((item as Record<string, JsonValue>).no ?? 0) === parsedPayment.selectorNumber) as Record<string, JsonValue> | undefined;
      if (!selected) {
        return { reply: `❌ *Nomor ${parsedPayment.debtType === "debt" ? "Hutang" : "Piutang"} Tidak Ditemukan*`, parsedLog: { command: "debt_payment", status: "number_not_found", number: parsedPayment.selectorNumber, amount: parsedPayment.amount, paymentSource: "number" } };
      }
      debt = await findOpenDebtById(userId, String(selected.id ?? ""), parsedPayment.debtType);
      if (!debt) {
        return { reply: "⚠️ Data hutang/piutang tidak ditemukan.", parsedLog: { command: "debt_payment", status: "debt_not_found", debtId: String(selected.id ?? ""), amount: parsedPayment.amount, paymentSource: "number" } };
      }
    } else {
      const matches = await findOpenDebtsByParty(userId, parsedPayment.debtType, parsedPayment.selector);
      if (matches.length === 0) {
        return { reply: "⚠️ Data hutang/piutang tidak ditemukan.", parsedLog: { command: "debt_payment", status: "debt_not_found", amount: parsedPayment.amount, paymentSource: "name" } };
      }
      if (matches.length > 1) {
        const displayedDebts = await findLastDisplayedDebtList(userId, parsedPayment.debtType);
        console.log("[DISPLAYED DEBTS]", displayedDebts);
        const typeWord = parsedPayment.debtType === "debt" ? "hutang" : "piutang";
        const suggestions = (displayedDebts ?? [])
          .filter((item) => matches.some((match) => String(match.id ?? "") === String((item as Record<string, JsonValue>).id ?? "")))
          .map((item) => `• bayar ${typeWord} ${Number((item as Record<string, JsonValue>).no ?? 0)} ${parsedPayment.amount}`)
          .filter((line) => !line.includes(" 0 "));
        const fallbackSuggestions = matches.map((_, index) => `• bayar ${typeWord} ${index + 1} ${parsedPayment.amount}`);
        return {
          reply: ["⚠️ *Ditemukan Lebih Dari Satu Hutang*", "", "Gunakan nomor:", "", ...(suggestions.length > 0 ? suggestions : fallbackSuggestions)].join("\n"),
          parsedLog: { command: "debt_payment", status: "ambiguous_name", amount: parsedPayment.amount, paymentSource: "name" },
        };
      }
      debt = matches[0];
    }

    if (!debt) {
      return { reply: "⚠️ Data hutang/piutang tidak ditemukan.", parsedLog: { command: "debt_payment", status: "debt_not_found", amount: parsedPayment.amount, paymentSource: parsedPayment.paymentSource } };
    }

    const debtId = String(debt.id ?? "");
    const debtName = getDebtDisplayName(debt, parsedPayment.selector);
    if (!parsedPayment.accountName) {
      const pendingSession: PendingDebtPaymentSession = {
        debtType: parsedPayment.debtType,
        debtId,
        debtName,
        amount: parsedPayment.amount,
        accountName: null,
        date: parsedPayment.date,
      };
      return {
        reply: await buildPendingDebtPaymentReply(userId, pendingSession),
        parsedLog: buildPendingDebtPaymentLog(pendingSession),
      };
    }

    const account = await findAccount(userId, parsedPayment.accountName);
    if (!account) {
      return {
        reply: ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${parsedPayment.accountName}*`, "", "Ketik:", "*akun*"].join("\n"),
        parsedLog: { command: "debt_payment", status: "account_not_found", amount: parsedPayment.amount, paymentSource: parsedPayment.paymentSource, accountName: parsedPayment.accountName },
      };
    }

    return await processDebtPayment({
      userId,
      rawMessage,
      debtType: parsedPayment.debtType,
      debt,
      amount: parsedPayment.amount,
      account,
      date: parsedPayment.date,
      paymentSource: parsedPayment.paymentSource,
      selectorName: parsedPayment.selector,
    });
  }


  const parsed = parseDebtCommand(rawMessage);
  if (!parsed) {
    return {
      reply: ["⚠️ Format hutang/piutang salah.", "", "Contoh:", "• tambah hutang paylater tiktok 45115 01/07", "• tambah hutang kredivo 999000 15/07", "• tambah piutang andi 500000 10/07", "• bayar hutang 1 100000 seabank", "• bayar piutang 1 50000 cash"].join("\n"),
      parsedLog: { command: "debt", action: "invalid" },
    };
  }


  if (parsed.action === "tambah") {
    if (!parsed.dueDate) {
      return {
        reply: buildMissingDebtDueDateReply(),
        parsedLog: { command: "debt", action: "tambah", status: "missing_due_date", debtType: parsed.debtType, partyName: parsed.partyName, amount: parsed.amount, accountName: parsed.accountName },
      };
    }

    let account: { id: string; name: string; type: string } | null = null;
    if (parsed.accountName) {
      account = await findAccount(userId, parsed.accountName);
      if (!account) {
        return {
          reply: ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${parsed.accountName}*`, "", "Ketik:", "*akun*"].join("\n"),
          parsedLog: { command: "debt", action: "tambah", status: "account_not_found", debtType: parsed.debtType, partyName: parsed.partyName, amount: parsed.amount, dueDate: parsed.dueDate, accountName: parsed.accountName },
        };
      }
    }

    console.log("[ADD DEBT PARSED]", {
      debtType: parsed.debtType,
      name: parsed.partyName,
      amount: parsed.amount,
      dueDate: parsed.dueDate,
      accountName: account?.name ?? parsed.accountName ?? null,
    });

    const insertResult = await insertDebtSchemaSafe({
      userId,
      debtType: parsed.debtType,
      name: parsed.partyName,
      amount: parsed.amount,
      dueDate: parsed.dueDate,
      accountId: account?.id ?? null,
      rawMessage,
    });

    console.log("[ADD DEBT NO TRANSACTION]", {
      debtType: parsed.debtType,
      name: parsed.partyName,
      amount: parsed.amount,
      dueDate: parsed.dueDate,
      accountName: account?.name ?? parsed.accountName ?? null,
    });

    return {
      reply: buildAddDebtSuccessReply({
        debtType: parsed.debtType,
        name: parsed.partyName,
        amount: parsed.amount,
        dueDate: parsed.dueDate,
        accountName: account?.name ?? null,
      }),
      parsedLog: { command: "debt", action: "tambah", debtType: parsed.debtType, partyName: parsed.partyName, amount: parsed.amount, dueDate: parsed.dueDate, dueField: insertResult.dueField, accountName: account?.name ?? parsed.accountName, accountSaved: insertResult.accountSaved },
    };
  }

  if (!parsed.accountName) {
    return {
      reply: ["❌ *Akun Belum Disebutkan*", "", "Contoh:", "• bayar hutang shopee 25000 seabank", "• bayar piutang andi 50000 cash"].join("\n"),
      parsedLog: { command: "debt", action: "bayar", status: "missing_account", debtType: parsed.debtType, partyName: parsed.partyName, amount: parsed.amount },
    };
  }

  const account = await findAccount(userId, parsed.accountName);
  if (!account) {
    return {
      reply: ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${parsed.accountName}*`, "", "Ketik:", "*akun*"].join("\n"),
      parsedLog: { command: "debt", action: parsed.action, debtType: parsed.debtType, partyName: parsed.partyName, amount: parsed.amount, accountName: parsed.accountName },
    };
  }

  const debt = await findOpenDebtByParty(userId, parsed.debtType, parsed.partyName);
  if (!debt) {
    return {
      reply: "⚠️ Data hutang/piutang tidak ditemukan.",
      parsedLog: { command: "debt", action: "bayar", debtType: parsed.debtType, partyName: parsed.partyName, amount: parsed.amount, accountName: parsed.accountName },
    };
  }

  return await processDebtPayment({
    userId,
    rawMessage,
    debtType: parsed.debtType,
    debt,
    amount: parsed.amount,
    account,
    date: parsed.date,
    paymentSource: "name",
    selectorName: parsed.partyName,
  });

}
async function getMonthlyBudgetInfo(userId: string, categoryName: string, date?: string): Promise<BudgetInfo | null> {
  const category = await findCategory(userId, categoryName);
  if (!category) return null;

  const dateRef = date ? new Date(`${date}T00:00:00+07:00`) : new Date();
  const monthStart = getMonthStart(dateRef);
  const nextMonthStart = getNextMonthStart(dateRef);
  const periodRows = await getMonthlyBudgetRowsForPeriod(userId, monthStart);

  let budgetId: string | null = null;
  let planned = 0;
  let categoryIds: string[] = [category.id];

  const directBudget = periodRows.find((row) => String(row.category_id ?? "") === category.id) ?? null;
  if (directBudget) {
    budgetId = String(directBudget.id ?? "");
    planned = getBudgetAmount(directBudget);
  } else {
    const periodBudgetIds = periodRows.map((row) => String(row.id ?? "")).filter(Boolean);
    if (periodBudgetIds.length === 0) return null;

    const { data: links, error: linkErr } = await supabase
      .from("budget_categories")
      .select("budget_id")
      .eq("category_id", category.id)
      .in("budget_id", periodBudgetIds);
    if (linkErr) {
      if (isMissingTableError(linkErr)) return null;
      throw linkErr;
    }

    const linkedBudgetId = String(((links ?? []) as Array<Record<string, JsonValue>>)[0]?.budget_id ?? "");
    const mappedBudget = linkedBudgetId ? periodRows.find((row) => String(row.id ?? "") === linkedBudgetId) ?? null : null;
    if (!mappedBudget) return null;

    budgetId = String(mappedBudget.id ?? "");
    planned = getBudgetAmount(mappedBudget);
  }

  if (!budgetId) return null;

  const { data: multiCats, error: multiErr } = await supabase
    .from("budget_categories")
    .select("category_id")
    .eq("budget_id", budgetId);
  if (multiErr && !isMissingTableError(multiErr)) throw multiErr;

  const linked = (!multiErr ? (multiCats ?? []) : []).map((v: Record<string, JsonValue>) => String(v.category_id));
  if (linked.length > 0) categoryIds = [...new Set([...categoryIds, ...linked])];

  const { data: catNamesData } = await supabase.from("categories").select("name").in("id", categoryIds);
  const categoryNames = (catNamesData ?? []).map((v: Record<string, JsonValue>) => String(v.name));

  const { data: txs, error: txErr } = await supabase
    .from("transactions")
    .select("amount")
    .eq("user_id", userId)
    .eq("type", "expense")
    .is("to_account_id", null)
    .is("deleted_at", null)
    .gte("date", monthStart)
    .lt("date", nextMonthStart)
    .in("category_id", categoryIds);
  if (txErr) throw txErr;

  const used = (txs ?? []).reduce((acc, item: Record<string, JsonValue>) => acc + Number(item.amount ?? 0), 0);
  const remaining = planned - used;
  const percentage = planned > 0 ? (used / planned) * 100 : 0;

  return { categoryNames, planned, used, remaining, percentage };
}

async function getWeeklyBudgetUsageFresh(input: {
  userId: string;
  categoryId: string;
  transactionDate?: string;
}): Promise<WeeklyBudgetUsageFresh | null> {
  const { userId, categoryId, transactionDate } = input;
  const category = await getCategoryById(userId, categoryId);
  if (!category) return null;

  const dateRef = transactionDate ? new Date(`${transactionDate}T00:00:00+07:00`) : new Date();
  const { weekStart, weekEnd } = getWeekRangeJakarta(dateRef);

  console.log("[WEEKLY BUDGET RANGE]", {
    transactionDate,
    weekStart,
    weekEnd,
  });

  let budgetId: string | null = null;
  let planned = 0;
  const { data: directBudget, error: directErr } = await supabase
    .from("budgets_weekly")
    .select("id,user_id,category_id,name,planned_amount,week_start,month_start,created_at")
    .eq("user_id", userId)
    .eq("category_id", categoryId)
    .eq("week_start", weekStart)
    .maybeSingle();
  if (directErr && !isMissingTableError(directErr)) throw directErr;

  if (!directErr && directBudget) {
    budgetId = String((directBudget as Record<string, JsonValue>).id ?? "");
    planned = Number((directBudget as Record<string, JsonValue>).planned_amount ?? 0);
  }

  if (!budgetId) {
    const { data: mappedRows, error: mappedErr } = await supabase
      .from("weekly_budget_categories")
      .select("budget_weekly_id,category_id")
      .eq("user_id", userId)
      .eq("category_id", categoryId);
    if (mappedErr && !isMissingTableError(mappedErr)) throw mappedErr;

    const mappedBudgetIds = [...new Set((!mappedErr ? (mappedRows ?? []) : [])
      .map((row: Record<string, JsonValue>) => String(row.budget_weekly_id ?? ""))
      .filter(Boolean))];

    if (mappedBudgetIds.length > 0) {
      const { data: mappedBudget, error: mappedBudgetErr } = await supabase
        .from("budgets_weekly")
        .select("id,user_id,category_id,name,planned_amount,week_start,month_start,created_at")
        .eq("user_id", userId)
        .eq("week_start", weekStart)
        .in("id", mappedBudgetIds)
        .maybeSingle();
      if (mappedBudgetErr && !isMissingTableError(mappedBudgetErr)) throw mappedBudgetErr;

      if (!mappedBudgetErr && mappedBudget) {
        budgetId = String((mappedBudget as Record<string, JsonValue>).id ?? "");
        planned = Number((mappedBudget as Record<string, JsonValue>).planned_amount ?? 0);
      }
    }
  }

  if (!budgetId) return null;

  let txQuery = supabase
    .from("transactions")
    .select("id,amount,date,category_id,type")
    .eq("user_id", userId)
    .eq("type", "expense")
    .eq("category_id", categoryId)
    .gte("date", weekStart)
    .lte("date", weekEnd);
  if (await hasDeletedAtColumn("transactions")) txQuery = txQuery.is("deleted_at", null);

  const { data: txRows, error: txErr } = await txQuery;
  if (txErr) throw txErr;

  const transactions = (txRows ?? []) as Array<Record<string, JsonValue>>;
  const used = transactions.reduce(
    (sum: number, tx: Record<string, JsonValue>) => sum + Number(tx.amount ?? 0),
    0,
  );

  const remaining = planned - used;
  const percentage = planned > 0 ? (used / planned) * 100 : 0;

  console.log("[WEEKLY BUDGET USED FRESH]", {
    userId,
    categoryId,
    planned,
    used,
    remaining,
    percentage,
  });

  console.log("[WEEKLY BUDGET TX]", {
    count: transactions.length,
    ids: transactions.map((t) => t.id),
    total: used,
  });

  return {
    categoryNames: [category.name],
    planned,
    used,
    remaining,
    percentage,
    weekStart,
    weekEnd,
  };
}

async function getWeeklyBudgetInfo(userId: string, categoryName: string, date?: string): Promise<BudgetInfo | null> {
  const category = await findCategory(userId, categoryName);
  if (!category) return null;

  const weeklyUsage = await getWeeklyBudgetUsageFresh({
    userId,
    categoryId: category.id,
    transactionDate: date,
  });

  if (!weeklyUsage) return null;

  return {
    categoryNames: weeklyUsage.categoryNames,
    planned: weeklyUsage.planned,
    used: weeklyUsage.used,
    remaining: weeklyUsage.remaining,
    percentage: weeklyUsage.percentage,
  };
}

function buildCombinedBudgetLines(monthlyBudget: BudgetInfo | null, weeklyBudget: BudgetInfo | null): string[] {
  const lines: string[] = [];

  if (monthlyBudget) {
    lines.push("📆 Budget Bulanan");
    lines.push(`• Terpakai: ${formatIDR(monthlyBudget.used)} / ${formatIDR(monthlyBudget.planned)}`);
    lines.push(`• Sisa: ${formatIDR(monthlyBudget.remaining)}`);
    if (monthlyBudget.percentage >= 80) lines.push(`⚠️ Budget bulanan hampir habis (${monthlyBudget.percentage.toFixed(1)}%)`);
  }

  if (weeklyBudget) {
    if (lines.length > 0) lines.push("");
    lines.push("🗓️ Budget Mingguan");
    lines.push(`• Terpakai: ${formatIDR(weeklyBudget.used)} / ${formatIDR(weeklyBudget.planned)}`);
    lines.push(`• Sisa: ${formatIDR(weeklyBudget.remaining)}`);
    if (weeklyBudget.remaining < 0) {
      lines.push("🚨 Budget mingguan sudah melewati limit");
    } else if (weeklyBudget.percentage >= 80) {
      lines.push(`⚠️ Budget mingguan hampir habis (${weeklyBudget.percentage.toFixed(1)}%)`);
    }
  }

  return lines;
}

async function buildTransactionBudgetSection(input: {
  userId: string;
  categoryId: string | null;
  amount: number;
  transactionDate: string;
}): Promise<string> {
  const { userId, categoryId, transactionDate } = input;
  void input.amount;
  let section = "";
  let weeklyBudget: WeeklyBudgetUsageFresh | null = null;

  if (categoryId) {
    const category = await getCategoryById(userId, categoryId);
    if (category) {
      const [monthlyBudget, freshWeeklyBudget] = await Promise.all([
        getMonthlyBudgetInfo(userId, category.name, transactionDate),
        getWeeklyBudgetUsageFresh({ userId, categoryId, transactionDate }),
      ]);
      weeklyBudget = freshWeeklyBudget;
      section = buildCombinedBudgetLines(monthlyBudget, weeklyBudget).join("\n");
    }
  }

  console.log("[TRANSACTION BUDGET SECTION]", {
    categoryId,
    hasWeeklyBudget: Boolean(weeklyBudget && weeklyBudget.planned > 0),
    weeklyUsed: weeklyBudget?.used ?? 0,
  });

  return section;
}

const BUDGET_AMOUNT_FIELDS = ["limit_amount", "budget_limit", "budget_amount", "target_amount", "planned_amount", "amount_planned", "planned", "amount", "total", "value"];
const BUDGET_PERIOD_FIELDS = ["period_month", "month", "period", "budget_month"];
const BUDGET_NAME_FIELDS = ["name", "title", "label"];
const BUDGET_CATEGORY_FIELDS = ["category_id"];

function getBudgetAmount(row: Record<string, JsonValue>): number {
  return Number(
    row.limit_amount ??
    row.budget_limit ??
    row.budget_amount ??
    row.target_amount ??
    row.planned_amount ??
    row.amount_planned ??
    row.planned ??
    row.amount ??
    row.total ??
    row.value ??
    0
  );
}

function getBudgetPeriod(row: Record<string, JsonValue>): string {
  return String(row.period_month ?? row.month ?? row.period ?? row.budget_month ?? "");
}

function normalizeBudgetPeriodValue(value: JsonValue | string | undefined): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";

  const ymd = raw.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if (ymd) return `${ymd[1]}-${ymd[2]}-01`;

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return getMonthStart(parsed);

  return raw;
}

function getRelativeMonthStartJakarta(offset: -1 | 0 | 1 | 2, date = new Date()): string {
  const currentMonthStart = getMonthStart(date);
  const [year, month] = currentMonthStart.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + offset, 1));
  return `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function getBudgetName(row: Record<string, JsonValue>): string {
  return String(row.name ?? row.title ?? row.label ?? "-");
}

function detectField(row: Record<string, JsonValue> | null, candidates: string[]): string | null {
  if (!row) return null;
  return candidates.find((field) => Object.prototype.hasOwnProperty.call(row, field)) ?? null;
}

async function detectBudgetSchema(userId: string): Promise<BudgetSchema> {
  const { data: row, error } = await supabase
    .from("budgets")
    .select("*")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;

  const sample = (row ?? null) as Record<string, JsonValue> | null;
  const keys = Object.keys(sample ?? {});
  const amountField = detectField(sample, BUDGET_AMOUNT_FIELDS);
  const periodField = detectField(sample, BUDGET_PERIOD_FIELDS);
  const nameField = detectField(sample, BUDGET_NAME_FIELDS);
  const categoryField = detectField(sample, BUDGET_CATEGORY_FIELDS);

  console.log("[BUDGET SCHEMA DETECT]", {
    keys,
    amountField,
    periodField,
    nameField,
    categoryField,
  });

  return { keys, amountField, periodField, nameField, categoryField };
}

function budgetSchemaUndetectedMessage(): string {
  return [
    "❌ *Budget Gagal Ditambahkan*",
    "",
    "Kolom nominal budget tidak bisa dideteksi.",
    "",
    "Kirim ke saya hasil:",
    "*budget debug schema*",
  ].join("\n");
}

function buildBudgetSchemaDebugMessage(schema: BudgetSchema): string {
  return [
    "🛠️ *Budget Schema Debug*",
    "",
    "Keys:",
    schema.keys.length > 0 ? schema.keys.join(", ") : "-",
    "",
    "Detected:",
    `Amount: ${schema.amountField ?? "-"}`,
    `Period: ${schema.periodField ?? "-"}`,
    `Name: ${schema.nameField ?? "-"}`,
    `Category: ${schema.categoryField ?? "-"}`,
  ].join("\n");
}

function parseBudgetPeriodKey(text: string): BudgetPeriodKey | null {
  const normalized = normalizeText(text);
  if (["bulan ini", "bulan sekarang", "sekarang", "now"].includes(normalized)) return "current";
  if (["bulan lalu", "bulan kemarin", "kemarin", "prev", "previous"].includes(normalized)) return "previous";
  if (["bulan depan", "bulan besok", "bulan berikutnya", "besok", "berikutnya", "next"].includes(normalized)) return "next";
  return null;
}

function parseBudgetPeriodCommand(text: string): BudgetPeriodCommand | null {
  const normalized = normalizeText(text);
  const hasBudgetPrefix = normalized.startsWith("budget ");
  const type = normalized === "budget" ? "current" : hasBudgetPrefix ? parseBudgetPeriodKey(normalized.replace(/^budget\s+/, "").trim()) : null;
  if (!type) return null;

  const label = getBudgetPeriodDisplayName(type);
  const monthStart = getRelativeMonthStartJakarta(type === "previous" ? -1 : type === "next" ? 1 : 0);
  console.log("[BUDGET PERIOD PARSE]", {
    normalized,
    type,
    label,
    monthStart,
  });

  return { type, label, monthStart };
}

function getBudgetPeriodSource(text: string): "shortcut" | "explicit" {
  return normalizeText(text) === "budget" ? "shortcut" : "explicit";
}

function getBudgetPeriodDisplayName(period: BudgetPeriodKey): string {
  const labels: Record<BudgetPeriodKey, string> = { current: "Bulan Ini", previous: "Bulan Lalu", next: "Bulan Depan" };
  return labels[period];
}

function extractBudgetPeriodFromText(text: string): { period: BudgetPeriodKey; rest: string } {
  const normalized = normalizeText(text);
  const aliases: Array<{ phrase: string; period: BudgetPeriodKey }> = [
    { phrase: "bulan berikutnya", period: "next" },
    { phrase: "bulan sekarang", period: "current" },
    { phrase: "bulan kemarin", period: "previous" },
    { phrase: "bulan besok", period: "next" },
    { phrase: "bulan depan", period: "next" },
    { phrase: "bulan lalu", period: "previous" },
    { phrase: "bulan ini", period: "current" },
    { phrase: "berikutnya", period: "next" },
    { phrase: "sekarang", period: "current" },
    { phrase: "kemarin", period: "previous" },
    { phrase: "besok", period: "next" },
    { phrase: "next", period: "next" },
    { phrase: "prev", period: "previous" },
  ];
  for (const alias of aliases) {
    const re = new RegExp(`(?:^|\\s)${alias.phrase.replace(/ /g, "\\s+")}(?:$|\\s)`, "i");
    if (re.test(normalized)) {
      return { period: alias.period, rest: normalized.replace(re, " ").replace(/\s+/g, " ").trim() };
    }
  }
  return { period: "current", rest: normalized };
}

function getBudgetPeriodRange(periodType: BudgetPeriodType, period: BudgetPeriodKey): BudgetPeriodRange {
  const start = getRelativeMonthStartJakarta(period === "previous" ? -1 : period === "next" ? 1 : 0);
  const end = getRelativeMonthStartJakarta(period === "previous" ? 0 : period === "next" ? 2 : 1);
  return { start, end, periodMonth: start, periodType, period };
}

async function getMonthlyBudgetRowsForPeriod(userId: string, periodMonth: string): Promise<Array<Record<string, JsonValue>>> {
  const { data, error } = await supabase.from("budgets")
    .select("*")
    .eq("user_id", userId);
  if (error) throw error;

  const rows = ((data ?? []) as Array<Record<string, JsonValue>>).filter((row) => !row.deleted_at);
  console.log("[BUDGET RAW ROWS]", {
    count: rows.length,
    periods: rows.map((row) => getBudgetPeriod(row)),
  });

  const filtered = rows.filter((row) => normalizeBudgetPeriodValue(getBudgetPeriod(row)) === periodMonth);
  console.log("[BUDGET FILTERED ROWS]", {
    monthStart: periodMonth,
    count: filtered.length,
  });

  return filtered;
}

async function getMonthlyBudgetsByPeriod(userId: string, range: BudgetPeriodRange): Promise<BudgetPeriodItem[]> {
  const rows = await getMonthlyBudgetRowsForPeriod(userId, range.periodMonth);
  if (rows.length === 0) return [];

  const budgetIds = rows.map((r) => String(r.id ?? "")).filter(Boolean);
  const { data: links, error: linkErr } = await supabase.from("budget_categories").select("budget_id,category_id").in("budget_id", budgetIds);
  if (linkErr && !isMissingTableError(linkErr)) throw linkErr;
  const linkMap = new Map<string, string[]>();
  for (const row of (!linkErr ? (links ?? []) : []) as Array<Record<string, JsonValue>>) {
    const bid = String(row.budget_id ?? "");
    const cid = String(row.category_id ?? "");
    if (!bid || !cid) continue;
    linkMap.set(bid, [...(linkMap.get(bid) ?? []), cid]);
  }

  const allCategoryIds = new Set<string>();
  const budgetCategoryMap = new Map<string, string[]>();
  for (const row of rows) {
    const bid = String(row.id ?? "");
    const direct = String(row.category_id ?? "");
    const linked = linkMap.get(bid) ?? [];
    const merged = [...new Set([...(direct ? [direct] : []), ...linked])];
    budgetCategoryMap.set(bid, merged);
    for (const cid of merged) allCategoryIds.add(cid);
  }

  const categoryIdList = [...allCategoryIds];
  const { data: categories } = categoryIdList.length > 0
    ? await supabase.from("categories").select("id,name").in("id", categoryIdList)
    : { data: [] as Array<Record<string, JsonValue>> };
  const categoryNameMap = new Map((categories ?? []).map((c: Record<string, JsonValue>) => [String(c.id), String(c.name)]));

  const { data: txs, error: txErr } = categoryIdList.length > 0
    ? await supabase.from("transactions").select("amount,category_id")
      .eq("user_id", userId).eq("type", "expense").is("deleted_at", null).is("to_account_id", null)
      .gte("date", range.start).lt("date", range.end).in("category_id", categoryIdList)
    : { data: [], error: null };
  if (txErr) throw txErr;
  const txSumByCategory = new Map<string, number>();
  for (const tx of (txs ?? []) as Array<Record<string, JsonValue>>) {
    const cid = String(tx.category_id ?? "");
    if (!cid) continue;
    txSumByCategory.set(cid, (txSumByCategory.get(cid) ?? 0) + Number(tx.amount ?? 0));
  }

  return rows
    .map((row): BudgetPeriodItem | null => {
      const planned = getBudgetAmount(row);
      if (planned <= 0) return null;
      const bid = String(row.id ?? "");
      const categoryIds = budgetCategoryMap.get(bid) ?? [];
      const used = categoryIds.reduce((sum, cid) => sum + (txSumByCategory.get(cid) ?? 0), 0);
      return {
        id: bid,
        categoryId: categoryIds[0] ?? null,
        categoryNames: categoryIds.length > 0 ? categoryIds.map((cid) => categoryNameMap.get(cid) ?? "-").filter(Boolean) : [getBudgetName(row)],
        planned,
        used,
        remaining: planned - used,
        percentage: planned > 0 ? Math.round((used / planned) * 100) : 0,
        periodMonth: getBudgetPeriod(row),
        createdAt: String(row.created_at ?? ""),
      };
    })
    .filter((v): v is BudgetPeriodItem => Boolean(v))
    .sort((a, b) => (b.planned - a.planned) || (new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
}

function getBudgetPeriodLabel(command: BudgetPeriodCommand): string {
  return `📊 *Budget ${command.label}*`;
}

function buildBudgetPeriodMessage(command: BudgetPeriodCommand, monthly: BudgetPeriodItem[]): string {
  const label = getBudgetPeriodLabel(command);
  if (monthly.length === 0) return [label, "", line(), "ℹ️ Belum ada budget untuk periode ini."].join("\n");

  const totalBudget = monthly.reduce((sum, b) => sum + b.planned, 0);
  const totalUsed = monthly.reduce((sum, b) => sum + b.used, 0);
  const totalRemaining = monthly.reduce((sum, b) => sum + b.remaining, 0);

  console.log("[BUDGET PERIOD SUMMARY]", {
    totalBudget,
    totalUsed,
    totalRemaining,
  });

  const lines: string[] = [
    label,
    "",
    line(),
    "💰 *Ringkasan*",
    `• Total Budget: ${money(totalBudget)}`,
    `• Terpakai: ${money(totalUsed)}`,
    `• Sisa: ${money(totalRemaining)}`,
    "",
    line(),
  ];
  monthly.forEach((b, i) => {
    lines.push(`${i + 1}. ${bold(b.categoryNames.join(", "))}`);
    lines.push(`   Budget: ${money(b.planned)}`);
    lines.push(`   Terpakai: ${money(b.used)}`);
    lines.push(`   Sisa: ${money(b.remaining)}`);
    lines.push(`   Progress: ${bold(`${b.percentage}%`)}`);
    if (b.percentage >= 100) lines.push("🚨 Budget terlampaui");
    else if (b.percentage >= 80) lines.push("⚠️ Hampir habis");
    lines.push("");
  });
  return lines.join("\n").trim();
}

function budgetDisplayItems(items: BudgetPeriodItem[]): JsonValue[] {
  return items.map((b, i) => ({
    no: i + 1,
    id: b.id,
    categoryId: b.categoryId,
    categoryName: b.categoryNames[0] ?? getBudgetName({}),
    categoryNames: b.categoryNames,
    planned: b.planned,
    used: b.used,
    remaining: b.remaining,
    percentage: b.percentage,
    periodMonth: b.periodMonth,
  }));
}

async function getLastBudgetLog(userId: string, phone: string): Promise<Record<string, JsonValue> | null> {
  const { data: logs, error } = await supabase
    .from("whatsapp_message_logs")
    .select("id,created_at,parsed")
    .eq("user_id", userId)
    .eq("phone", phone)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;

  return ((logs ?? []) as Array<Record<string, JsonValue>>).find((log) => {
    const parsed = (log.parsed ?? null) as Record<string, JsonValue> | null;
    return parsed?.command === "budget_period" && Array.isArray(parsed?.displayedBudgets) && parsed.displayedBudgets.length > 0;
  }) ?? null;
}

async function getLastDisplayedBudgets(userId: string, phone: string): Promise<Array<Record<string, JsonValue>>> {
  const log = await getLastBudgetLog(userId, phone);
  const parsed = (log?.parsed ?? null) as Record<string, JsonValue> | null;
  return (parsed?.displayedBudgets ?? []) as Array<Record<string, JsonValue>>;
}

function findDisplayedBudgetByNumber(displayedBudgets: Array<Record<string, JsonValue>>, number: number): Record<string, JsonValue> | null {
  return displayedBudgets.find((item) => Number(item.no ?? 0) === number) ?? null;
}

function parseAddBudgetCommand(normalized: string): { categoryName: string; amount: number; period: BudgetPeriodKey } | null {
  if (!normalized.startsWith("tambah budget ")) return null;
  const body = normalized.replace(/^tambah\s+budget\s+/, "").trim();
  const extracted = extractBudgetPeriodFromText(body);
  const parts = extracted.rest.split(/\s+/).filter(Boolean);
  const amountIndex = parts.findIndex((part) => parseAmount(part) > 0);
  if (amountIndex <= 0) return { categoryName: parts.filter((_, i) => i !== amountIndex).join(" ").trim(), amount: 0, period: extracted.period };
  return { categoryName: parts.slice(0, amountIndex).join(" ").trim(), amount: parseAmount(parts[amountIndex]), period: extracted.period };
}

function parseEditBudgetCommand(normalized: string): { number: number | null; categoryName: string | null; amount: number } | null {
  if (!normalized.startsWith("edit budget ")) return null;
  const body = normalized.replace(/^edit\s+budget\s+/, "").trim();
  const parts = body.split(/\s+/).filter(Boolean);
  const amountIndex = parts.findIndex((part) => parseAmount(part) > 0);
  if (amountIndex < 0) return { number: null, categoryName: parts.join(" ").trim() || null, amount: 0 };
  const amount = parseAmount(parts[amountIndex]);
  const target = parts.slice(0, amountIndex).join(" ").trim();
  const number = /^\d+$/.test(target) ? Number(target) : null;
  return { number, categoryName: number ? null : target, amount };
}

function parseDeleteBudgetCommand(normalized: string): { number: number | null; categoryName: string | null } | null {
  if (!normalized.startsWith("hapus budget ")) return null;
  const target = normalized.replace(/^hapus\s+budget\s+/, "").trim();
  if (!target) return { number: null, categoryName: null };
  return /^\d+$/.test(target) ? { number: Number(target), categoryName: null } : { number: null, categoryName: target };
}

async function findBudgetByCategoryAndPeriod(userId: string, categoryId: string, periodMonth: string): Promise<Record<string, JsonValue> | null> {
  const rows = await getMonthlyBudgetRowsForPeriod(userId, periodMonth);
  const direct = rows.find((row) => String(row.category_id ?? "") === categoryId);
  if (direct) return direct;

  const budgetIds = rows.map((row) => String(row.id ?? "")).filter(Boolean);
  if (budgetIds.length === 0) return null;
  const { data: links, error } = await supabase
    .from("budget_categories")
    .select("budget_id")
    .eq("category_id", categoryId)
    .in("budget_id", budgetIds);
  if (error) throw error;
  const linkedBudgetId = String(((links ?? []) as Array<Record<string, JsonValue>>)[0]?.budget_id ?? "");
  return linkedBudgetId ? rows.find((row) => String(row.id ?? "") === linkedBudgetId) ?? null : null;
}

async function insertBudgetCategoryMappingSafe(userId: string, budgetId: string, categoryId: string): Promise<void> {
  const withUser: Record<string, JsonValue> = { budget_id: budgetId, category_id: categoryId, user_id: userId };
  const { error } = await supabase.from("budget_categories").insert(withUser);
  if (!error) return;
  if (!isSchemaColumnError(error)) throw error;

  const withoutUser: Record<string, JsonValue> = { budget_id: budgetId, category_id: categoryId };
  const { error: fallbackError } = await supabase.from("budget_categories").insert(withoutUser);
  if (fallbackError) throw fallbackError;
}

async function insertBudgetSafe(input: { userId: string; categoryId: string; categoryName: string; amount: number; periodMonth: string }): Promise<Record<string, JsonValue>> {
  const { userId, categoryId, categoryName, amount, periodMonth } = input;
  const schema = await detectBudgetSchema(userId);
  if (!schema.amountField) throw new Error("BUDGET_SCHEMA_AMOUNT_NOT_DETECTED");

  const payload: Record<string, JsonValue> = {
    user_id: userId,
    [schema.amountField]: amount,
  };
  if (schema.categoryField) payload[schema.categoryField] = categoryId;
  if (schema.periodField) payload[schema.periodField] = periodMonth;
  if (schema.nameField) payload[schema.nameField] = categoryName;

  console.log("[BUDGET INSERT TRY]", {
    keys: Object.keys(payload),
    periodMonth,
    amount,
  });

  const { data, error } = await supabase.from("budgets").insert(payload).select("*").single();
  if (error) {
    console.error("[BUDGET INSERT ERROR]", {
      keys: Object.keys(payload),
      message: error?.message,
    });
    throw error;
  }

  const budget = data as Record<string, JsonValue>;
  if (!schema.categoryField) await insertBudgetCategoryMappingSafe(userId, String(budget.id ?? ""), categoryId);

  console.log("[BUDGET INSERT SUCCESS]", {
    keys: Object.keys(payload),
  });
  return budget;
}

async function updateBudgetAmountSafe(userId: string, budgetId: string, amount: number): Promise<string> {
  const schema = await detectBudgetSchema(userId);
  if (!schema.amountField) throw new Error("BUDGET_SCHEMA_AMOUNT_NOT_DETECTED");
  const { error } = await supabase.from("budgets").update({ [schema.amountField]: amount }).eq("id", budgetId).eq("user_id", userId);
  if (error) throw error;
  return schema.amountField;
}

async function deleteBudgetSafe(userId: string, budgetId: string): Promise<"soft" | "hard"> {
  if (await hasDeletedAtColumn("budgets")) {
    const { error } = await supabase.from("budgets").update({ deleted_at: new Date().toISOString() }).eq("id", budgetId).eq("user_id", userId);
    if (!error) return "soft";
    if (!isMissingColumnError(error)) throw error;
  }
  const { error: hardError } = await supabase.from("budgets").delete().eq("id", budgetId).eq("user_id", userId);
  if (hardError) throw hardError;
  return "hard";
}

async function handleAddBudgetCommand(userId: string, normalized: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const parsed = parseAddBudgetCommand(normalized);
  const categoryName = parsed?.categoryName ?? "";
  const amount = parsed?.amount ?? 0;
  const period = parsed?.period ?? "current";
  const periodMonth = getBudgetPeriodRange("monthly", period).periodMonth;
  console.log("[BUDGET CRUD]", { action: "add", categoryName, amount, periodMonth });

  if (!categoryName) return { reply: "⚠️ Format budget tidak valid.\n\nContoh:\n*tambah budget jajan 500rb bulan ini*", parsedLog: { command: "budget_crud", action: "add", status: "invalid_format" } };
  if (amount <= 0) return { reply: "⚠️ *Nominal Budget Tidak Valid*\n\nContoh:\n*tambah budget jajan 500rb bulan ini*", parsedLog: { command: "budget_crud", action: "add", status: "invalid_amount", categoryName } };
  const category = await findCategory(userId, categoryName);
  if (!category) return { reply: `❌ *Kategori Tidak Ditemukan*\n\nKategori: *${categoryName}*`, parsedLog: { command: "budget_crud", action: "add", status: "category_not_found", categoryName, amount, periodMonth } };
  const existing = await findBudgetByCategoryAndPeriod(userId, category.id, periodMonth);
  if (existing) return { reply: "⚠️ *Budget Sudah Ada*\n\nGunakan:\n*edit budget jajan 600rb*", parsedLog: { command: "budget_crud", action: "add", status: "already_exists", categoryName: category.name, amount, periodMonth } };
  try {
    await insertBudgetSafe({ userId, categoryId: category.id, categoryName: category.name, amount, periodMonth });
  } catch (error: any) {
    const message = String(error?.message ?? error);
    return {
      reply: message === "BUDGET_SCHEMA_AMOUNT_NOT_DETECTED"
        ? budgetSchemaUndetectedMessage()
        : [`❌ *Budget Gagal Ditambahkan*`, "", `Detail:`, message].join("\n"),
      parsedLog: { command: "budget_crud", action: "add", status: "insert_failed", categoryName: category.name, amount, periodMonth, error: message },
    };
  }
  return {
    reply: [`✅ *Budget Berhasil Ditambahkan*`, "", line(), `Kategori: *${category.name}*`, `Periode: *${getBudgetPeriodDisplayName(period)}*`, `Nominal: *${formatIDR(amount)}*`].join("\n"),
    parsedLog: { command: "budget_crud", action: "add", status: "success", categoryName: category.name, amount, periodMonth },
  };
}

async function resolveBudgetTarget(userId: string, phone: string, parsed: { number: number | null; categoryName: string | null }): Promise<{ budget: Record<string, JsonValue>; categoryName: string; period: BudgetPeriodKey; periodMonth: string } | null> {
  if (parsed.number) {
    const displayed = await getLastDisplayedBudgets(userId, phone);
    const selected = findDisplayedBudgetByNumber(displayed, parsed.number);
    if (!selected) return null;
    const budgetId = String(selected.id ?? "");
    const { data, error } = await supabase.from("budgets").select("*").eq("id", budgetId).eq("user_id", userId).maybeSingle();
    if (error) throw error;
    if (!data || (data as Record<string, JsonValue>).deleted_at) return null;
    const budgetRow = data as Record<string, JsonValue>;
    const periodMonth = String(selected.periodMonth ?? getBudgetPeriod(budgetRow));
    const period = periodMonth === getBudgetPeriodRange("monthly", "previous").periodMonth
      ? "previous"
      : periodMonth === getBudgetPeriodRange("monthly", "next").periodMonth
      ? "next"
      : "current";
    return { budget: budgetRow, categoryName: String(selected.categoryName ?? "-"), period, periodMonth };
  }
  const categoryName = parsed.categoryName ?? "";
  const category = categoryName ? await findCategory(userId, categoryName) : null;
  if (!category) return null;
  const period = "current";
  const periodMonth = getBudgetPeriodRange("monthly", period).periodMonth;
  const budget = await findBudgetByCategoryAndPeriod(userId, category.id, periodMonth);
  return budget ? { budget, categoryName: category.name, period, periodMonth } : null;
}

async function handleEditBudgetCommand(userId: string, phone: string, normalized: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const parsed = parseEditBudgetCommand(normalized);
  const categoryName = parsed?.categoryName ?? "";
  const amount = parsed?.amount ?? 0;
  const periodMonth = getBudgetPeriodRange("monthly", "current").periodMonth;
  console.log("[BUDGET CRUD]", { action: "edit", categoryName, amount, periodMonth });
  if (!parsed || amount <= 0) return { reply: "⚠️ *Nominal Budget Tidak Valid*\n\nContoh:\n*tambah budget jajan 500rb bulan ini*", parsedLog: { command: "budget_crud", action: "edit", status: "invalid_amount", categoryName } };
  const resolved = await resolveBudgetTarget(userId, phone, parsed);
  if (!resolved) return { reply: "ℹ️ *Budget Tidak Ditemukan*\n\nGunakan:\n*tambah budget jajan 500rb bulan ini*", parsedLog: { command: "budget_crud", action: "edit", status: "not_found", categoryName, amount, periodMonth } };
  try {
    await updateBudgetAmountSafe(userId, String(resolved.budget.id ?? ""), amount);
  } catch (error: any) {
    const message = String(error?.message ?? error);
    return {
      reply: message === "BUDGET_SCHEMA_AMOUNT_NOT_DETECTED"
        ? budgetSchemaUndetectedMessage()
        : [`❌ *Budget Gagal Diubah*`, "", `Detail:`, message].join("\n"),
      parsedLog: { command: "budget_crud", action: "edit", status: "update_failed", categoryName: resolved.categoryName, amount, periodMonth: resolved.periodMonth, error: message },
    };
  }
  return {
    reply: [`✏️ *Budget Berhasil Diubah*`, "", line(), `Kategori: *${resolved.categoryName}*`, `Nominal Baru: *${formatIDR(amount)}*`].join("\n"),
    parsedLog: { command: "budget_crud", action: "edit", status: "success", categoryName: resolved.categoryName, amount, periodMonth: resolved.periodMonth },
  };
}

async function handleDeleteBudgetCommand(userId: string, phone: string, normalized: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const parsed = parseDeleteBudgetCommand(normalized);
  const categoryName = parsed?.categoryName ?? "";
  const periodMonth = getBudgetPeriodRange("monthly", "current").periodMonth;
  console.log("[BUDGET CRUD]", { action: "delete", categoryName, amount: 0, periodMonth });
  if (!parsed) return { reply: "ℹ️ *Budget Tidak Ditemukan*\n\nGunakan:\n*tambah budget jajan 500rb bulan ini*", parsedLog: { command: "budget_crud", action: "delete", status: "invalid_format" } };
  const resolved = await resolveBudgetTarget(userId, phone, parsed);
  if (!resolved) return { reply: "ℹ️ *Budget Tidak Ditemukan*\n\nGunakan:\n*tambah budget jajan 500rb bulan ini*", parsedLog: { command: "budget_crud", action: "delete", status: "not_found", categoryName, periodMonth } };
  await deleteBudgetSafe(userId, String(resolved.budget.id ?? ""));
  return {
    reply: [`🗑️ *Budget Berhasil Dihapus*`, "", line(), `Kategori: *${resolved.categoryName}*`, `Periode: *${getBudgetPeriodDisplayName(resolved.period)}*`].join("\n"),
    parsedLog: { command: "budget_crud", action: "delete", status: "success", categoryName: resolved.categoryName, periodMonth: resolved.periodMonth },
  };
}


type WishlistStatus = "planned" | "deferred" | "purchased" | "archived";
type WishlistItem = {
  id: string;
  title: string;
  estimated_price: number | string | null;
  priority: number | null;
  status: WishlistStatus;
  created_at?: string | null;
};
type DisplayedWishlistItem = {
  no: number;
  id: string;
  title: string;
  estimatedPrice: number;
  priority: number | null;
  status: string;
};

const WISHLIST_STATUSES: WishlistStatus[] = ["planned", "deferred", "purchased", "archived"];
const ACTIVE_WISHLIST_STATUSES: WishlistStatus[] = ["planned", "deferred"];

function isWishlistCommand(normalized: string): boolean {
  return normalized === "wishlist" ||
    normalized.startsWith("wishlist ") ||
    normalized.startsWith("tambah wishlist ") ||
    /^edit\s+wishlist\s+\d+\s+.+$/.test(normalized) ||
    /^hapus\s+wishlist\s+\d+$/.test(normalized) ||
    /^beli\s+wishlist\s+\d+$/.test(normalized) ||
    /^arsip\s+wishlist\s+\d+$/.test(normalized);
}

function toTitleCase(text: string): string {
  return text.trim().replace(/\s+/g, " ").split(" ").map((word) => {
    if (!word) return word;
    if (/^[A-Z0-9]+$/.test(word)) return word;
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join(" ");
}

function parseWishlistPriority(raw: string): number | null {
  const match = raw.match(/(?:^|\s)prioritas\s+([1-5])(?:\s|$)/i);
  return match ? Number(match[1]) : null;
}

function parseWishlistNote(raw: string): string | null {
  const match = raw.match(/(?:^|\s)catatan\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function isWishlistAmountText(text: string): boolean {
  const input = text.trim();
  return /^(?:rp\s*)?\d[\d.,]*\s*(?:rb|rbu|ribu|k|jt|juta|m)?$/i.test(input);
}

function parseAddWishlistCommand(rawMessage: string): { title: string; amount: number; priority: number; note: string | null } | null {
  const remainder = rawMessage.trim().replace(/^tambah\s+wishlist\s+/i, "").trim();
  if (!remainder) return null;
  const tokens = remainder.split(/\s+/).filter(Boolean);
  const optionalIndex = tokens.findIndex((token) => /^(prioritas|catatan)$/i.test(token));
  const mainTokens = optionalIndex >= 0 ? tokens.slice(0, optionalIndex) : tokens;
  let amountIndex = -1;
  for (let i = mainTokens.length - 1; i >= 0; i--) {
    if (isWishlistAmountText(mainTokens[i]) && parseAmount(mainTokens[i]) > 0) {
      amountIndex = i;
      break;
    }
  }
  if (amountIndex <= 0) return null;
  const amount = parseAmount(mainTokens[amountIndex]);
  const title = mainTokens.slice(0, amountIndex).join(" ").trim();
  if (!title || amount <= 0) return null;
  const priority = parseWishlistPriority(remainder) ?? 3;
  const note = parseWishlistNote(remainder);
  return { title: toTitleCase(title), amount, priority, note };
}

function parseWishlistNumber(normalized: string, action: "edit" | "hapus" | "beli" | "arsip"): number | null {
  const match = normalized.match(new RegExp(`^${action}\\s+wishlist\\s+(\\d+)(?:\\s|$)`));
  if (!match) return null;
  const no = Number(match[1]);
  return Number.isInteger(no) && no > 0 ? no : null;
}

function wishlistRowToDisplay(row: WishlistItem, index: number): DisplayedWishlistItem {
  return {
    no: index + 1,
    id: String(row.id),
    title: String(row.title ?? "-"),
    estimatedPrice: Number(row.estimated_price ?? 0),
    priority: row.priority == null ? null : Number(row.priority),
    status: String(row.status ?? "planned"),
  };
}

function buildWishlistListMessage(title: string, items: DisplayedWishlistItem[], includeTotal = true): string {
  if (items.length === 0) return `ℹ️ Belum ada wishlist.`;
  const total = items.reduce((sum, item) => sum + item.estimatedPrice, 0);
  const itemLines = items.map((item) => [
    `${item.no}. *${item.title}*`,
    `💰 Harga: *${formatIDR(item.estimatedPrice)}*`,
    `🔥 Prioritas: *${item.priority ?? "-"}*`,
    `📌 Status: *${item.status}*`,
  ].join("\n")).join("\n\n");
  const lines = [
    title,
    "",
    line(),
    itemLines,
  ];
  if (includeTotal) {
    lines.push("", line(), "💵 *Total Wishlist*", `*${formatIDR(total)}*`);
  }
  lines.push("", "Ketik:", "• *edit wishlist 1 5jt*", "• *beli wishlist 1*", "• *hapus wishlist 1*");
  return lines.join("\n");
}

async function getWishlistRows(userId: string, statuses: WishlistStatus[]): Promise<WishlistItem[]> {
  const { data, error } = await supabase
    .from("wishlist_items")
    .select("id,title,estimated_price,priority,status,created_at")
    .eq("user_id", userId)
    .in("status", statuses)
    .order("priority", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as WishlistItem[];
}

async function getLastWishlistDisplayLog(userId: string, phone: string): Promise<Record<string, JsonValue> | null> {
  const { data: logs, error } = await supabase
    .from("whatsapp_message_logs")
    .select("id,created_at,parsed")
    .eq("user_id", userId)
    .eq("phone", phone)
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  const wishlistLog = (logs ?? []).find((log) => {
    const parsed = (log.parsed ?? null) as Record<string, JsonValue> | null;
    return parsed?.command === "wishlist_list" && Array.isArray(parsed?.displayedWishlist) && parsed.displayedWishlist.length > 0;
  }) as Record<string, JsonValue> | undefined;
  return wishlistLog ?? null;
}

async function resolveDisplayedWishlistItem(userId: string, phone: string, no: number): Promise<{ item: DisplayedWishlistItem | null; missingList: boolean }> {
  const log = await getLastWishlistDisplayLog(userId, phone);
  const parsed = (log?.parsed ?? null) as Record<string, JsonValue> | null;
  const displayed = (parsed?.displayedWishlist ?? null) as JsonValue[] | null;
  if (!Array.isArray(displayed) || displayed.length === 0) return { item: null, missingList: true };
  const found = displayed.find((entry) => Number((entry as Record<string, JsonValue>).no ?? 0) === no) as Record<string, JsonValue> | undefined;
  if (!found) return { item: null, missingList: false };
  return {
    item: {
      no: Number(found.no),
      id: String(found.id),
      title: String(found.title ?? "-"),
      estimatedPrice: Number(found.estimatedPrice ?? 0),
      priority: found.priority == null ? null : Number(found.priority),
      status: String(found.status ?? "planned"),
    },
    missingList: false,
  };
}

function wishlistMissingListReply(): string {
  return ["⚠️ *Belum Ada List Wishlist*", "", "Ketik:", "*wishlist*"].join("\n");
}

function wishlistInvalidPriceReply(): string {
  return ["⚠️ *Harga Wishlist Tidak Valid*", "", "Contoh:", "*tambah wishlist helm 750rb*"].join("\n");
}

async function handleAddWishlistCommand(userId: string, rawMessage: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const parsed = parseAddWishlistCommand(rawMessage);
  if (!parsed) return { reply: wishlistInvalidPriceReply(), parsedLog: { command: "wishlist_add", status: "invalid_price" } };
  console.log("[WISHLIST CRUD]", { action: "add", title: parsed.title, amount: parsed.amount, priority: parsed.priority, status: "planned" });
  const { data, error } = await supabase.from("wishlist_items").insert({
    user_id: userId,
    title: parsed.title,
    estimated_price: parsed.amount,
    priority: parsed.priority,
    note: parsed.note,
    status: "planned",
  }).select("id").single();
  if (error) throw error;
  return {
    reply: [
      "✅ *Wishlist Ditambahkan*",
      "",
      line(),
      `🎯 Item: *${parsed.title}*`,
      `💰 Harga: *${formatIDR(parsed.amount)}*`,
      `🔥 Prioritas: *${parsed.priority}*`,
      "📌 Status: *planned*",
    ].join("\n"),
    parsedLog: { command: "wishlist_add", id: String(data.id), title: parsed.title, amount: parsed.amount, priority: parsed.priority, status: "planned" },
  };
}

async function handleListWishlistCommand(userId: string, mode: "default" | "priority" | "status" | "affordable", status?: WishlistStatus): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const statuses = status ? [status] : ACTIVE_WISHLIST_STATUSES;
  let rows = await getWishlistRows(userId, statuses);
  let balance: number | null = null;
  let title = "🎯 *Wishlist*";
  if (mode === "priority") title = "🎯 *Wishlist Prioritas*";
  if (mode === "status" && status) title = `🎯 *Wishlist ${status}*`;
  if (mode === "affordable") {
    const b = await getRealtimeBalanceSummary(userId);
    balance = b.total;
    rows = rows.filter((row) => Number(row.estimated_price ?? 0) <= b.total);
    const displayedAffordable = rows.map(wishlistRowToDisplay);
    console.log("[WISHLIST DISPLAYED]", displayedAffordable);
    if (displayedAffordable.length === 0) {
      return { reply: "ℹ️ Belum ada wishlist yang bisa dibeli dari saldo saat ini.", parsedLog: { command: "wishlist_list", mode, balance, displayedWishlist: [] } };
    }
    const lines = [
      "🎯 *Wishlist yang Bisa Dibeli*",
      "",
      "Saldo Saat Ini:",
      `*${formatIDR(balance)}*`,
      "",
      line(),
      displayedAffordable.map((item) => [
        `${item.no}. *${item.title}*`,
        `Harga: *${formatIDR(item.estimatedPrice)}*`,
        `Sisa saldo setelah beli: *${formatIDR((balance ?? 0) - item.estimatedPrice)}*`,
      ].join("\n")).join("\n\n"),
    ];
    return { reply: lines.join("\n"), parsedLog: { command: "wishlist_list", mode, balance, displayedWishlist: displayedAffordable } };
  }
  const displayedWishlist = rows.map(wishlistRowToDisplay);
  console.log("[WISHLIST DISPLAYED]", displayedWishlist);
  return { reply: buildWishlistListMessage(title, displayedWishlist), parsedLog: { command: "wishlist_list", mode, status: status ?? null, displayedWishlist } };
}

async function handleEditWishlistCommand(userId: string, phone: string, normalized: string, rawMessage: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const no = parseWishlistNumber(normalized, "edit");
  const value = rawMessage.trim().replace(/^edit\s+wishlist\s+\d+\s+/i, "").trim();
  if (!no || !value) return { reply: "⚠️ Format tidak valid.", parsedLog: { command: "wishlist_edit", status: "invalid_format" } };
  const resolved = await resolveDisplayedWishlistItem(userId, phone, no);
  if (resolved.missingList) return { reply: wishlistMissingListReply(), parsedLog: { command: "wishlist_edit", status: "missing_list", no } };
  if (!resolved.item) return { reply: "❌ *Nomor Wishlist Tidak Ditemukan*", parsedLog: { command: "wishlist_edit", status: "not_found", no } };
  const lowerValue = normalizeText(value);
  const update: Record<string, JsonValue> = { updated_at: new Date().toISOString() };
  let replyField = "";
  let replyValue = "";
  let amount: number | null = null;
  let priority: number | null = null;
  let status: WishlistStatus | null = null;
  let title: string | null = null;
  if (/^prioritas\s+[1-5]$/.test(lowerValue)) {
    priority = Number(lowerValue.match(/[1-5]$/)?.[0] ?? 3);
    update.priority = priority;
    replyField = "Prioritas Baru";
    replyValue = `*${priority}*`;
  } else if (lowerValue.startsWith("nama ")) {
    title = toTitleCase(value.replace(/^nama\s+/i, "").trim());
    update.title = title;
    replyField = "Nama Baru";
    replyValue = `*${title}*`;
  } else if (lowerValue.startsWith("catatan ")) {
    const note = value.replace(/^catatan\s+/i, "").trim();
    update.note = note;
    replyField = "Catatan Baru";
    replyValue = `*${note}*`;
  } else if (lowerValue.startsWith("status ")) {
    const nextStatus = lowerValue.replace(/^status\s+/, "").trim() as WishlistStatus;
    if (!WISHLIST_STATUSES.includes(nextStatus)) return { reply: "⚠️ Status wishlist tidak valid.", parsedLog: { command: "wishlist_edit", status: "invalid_status", no } };
    status = nextStatus;
    update.status = nextStatus;
    replyField = "Status Baru";
    replyValue = `*${nextStatus}*`;
  } else {
    amount = isWishlistAmountText(value) ? parseAmount(value) : 0;
    if (amount <= 0) return { reply: wishlistInvalidPriceReply(), parsedLog: { command: "wishlist_edit", status: "invalid_price", no } };
    update.estimated_price = amount;
    replyField = "Harga Baru";
    replyValue = `*${formatIDR(amount)}*`;
  }
  console.log("[WISHLIST CRUD]", { action: "edit", title: title ?? resolved.item.title, amount, priority, status });
  const { error } = await supabase.from("wishlist_items").update(update).eq("user_id", userId).eq("id", resolved.item.id);
  if (error) throw error;
  return {
    reply: ["✏️ *Wishlist Diperbarui*", "", line(), `Item: *${title ?? resolved.item.title}*`, `${replyField}: ${replyValue}`].join("\n"),
    parsedLog: { command: "wishlist_edit", status: "success", no, id: resolved.item.id, field: replyField, amount, priority, wishlistStatus: status, title: title ?? resolved.item.title },
  };
}

async function updateWishlistStatusByNumber(userId: string, phone: string, normalized: string, action: "hapus" | "beli" | "arsip"): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  const no = parseWishlistNumber(normalized, action);
  if (!no) return { reply: "⚠️ Format tidak valid.", parsedLog: { command: `wishlist_${action}`, status: "invalid_format" } };
  const resolved = await resolveDisplayedWishlistItem(userId, phone, no);
  if (resolved.missingList) return { reply: wishlistMissingListReply(), parsedLog: { command: `wishlist_${action}`, status: "missing_list", no } };
  if (!resolved.item) return { reply: "❌ *Nomor Wishlist Tidak Ditemukan*", parsedLog: { command: `wishlist_${action}`, status: "not_found", no } };
  const nextStatus: WishlistStatus = action === "beli" ? "purchased" : "archived";
  console.log("[WISHLIST CRUD]", { action, title: resolved.item.title, amount: resolved.item.estimatedPrice, priority: resolved.item.priority, status: nextStatus });
  const { error } = await supabase.from("wishlist_items").update({ status: nextStatus, updated_at: new Date().toISOString() }).eq("user_id", userId).eq("id", resolved.item.id);
  if (error) throw error;
  const reply = action === "beli"
    ? ["✅ *Wishlist Ditandai Dibeli*", "", line(), `Item: *${resolved.item.title}*`, `Harga: *${formatIDR(resolved.item.estimatedPrice)}*`].join("\n")
    : ["🗑️ *Wishlist Diarsipkan*", "", line(), `Item: *${resolved.item.title}*`].join("\n");
  return { reply, parsedLog: { command: `wishlist_${action}`, status: "success", no, id: resolved.item.id, wishlistStatus: nextStatus } };
}

async function handleWishlistCommand(userId: string, phone: string, rawMessage: string, normalized: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  if (normalized.startsWith("tambah wishlist ")) return await handleAddWishlistCommand(userId, rawMessage);
  if (/^edit\s+wishlist\s+\d+\s+.+$/.test(normalized)) return await handleEditWishlistCommand(userId, phone, normalized, rawMessage);
  if (/^hapus\s+wishlist\s+\d+$/.test(normalized)) return await updateWishlistStatusByNumber(userId, phone, normalized, "hapus");
  if (/^beli\s+wishlist\s+\d+$/.test(normalized)) return await updateWishlistStatusByNumber(userId, phone, normalized, "beli");
  if (/^arsip\s+wishlist\s+\d+$/.test(normalized)) return await updateWishlistStatusByNumber(userId, phone, normalized, "arsip");
  if (normalized === "wishlist mampu") return await handleListWishlistCommand(userId, "affordable");
  if (normalized === "wishlist prioritas") return await handleListWishlistCommand(userId, "priority");
  const status = normalized.match(/^wishlist\s+(planned|deferred|purchased|archived)$/)?.[1] as WishlistStatus | undefined;
  if (status) return await handleListWishlistCommand(userId, "status", status);
  if (normalized === "wishlist") return await handleListWishlistCommand(userId, "default");
  return { reply: "⚠️ Command wishlist tidak valid.", parsedLog: { command: "wishlist", status: "invalid_command" } };
}


type DashboardNoteCommand =
  | { action: "view" }
  | { action: "set"; content: string }
  | { action: "delete" };

const DASHBOARD_NOTE_MAX_LENGTH = 500;

function parseDashboardNoteCommand(rawMessage: string, normalized: string): DashboardNoteCommand | null {
  if (normalized === "note" || normalized === "nb") return { action: "view" };
  if (normalized === "note hapus" || normalized === "nb hapus" || normalized === "hapus note" || normalized === "hapus nb") return { action: "delete" };

  const setMatch = rawMessage.trim().match(/^(note|nb)\s+([\s\S]+)$/i);
  if (!setMatch) return null;
  const content = String(setMatch[2] ?? "").trim();
  if (!content) return { action: "view" };
  return { action: "set", content };
}

async function handleDashboardNoteCommand(userId: string, command: DashboardNoteCommand): Promise<{ reply: string; parsedLog: Record<string, JsonValue> }> {
  if (command.action === "view") {
    const { data, error } = await supabase
      .from("user_profiles")
      .select("dashboard_note,dashboard_note_updated_at")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;

    const note = String(data?.dashboard_note ?? "").trim();
    console.log("[DASHBOARD NOTE]", { action: command.action, userId, length: note.length });
    if (!note) {
      return {
        reply: [
          "📝 *Catatan Dashboard*",
          "",
          line(),
          "ℹ️ Belum ada catatan.",
          "",
          "Tambah catatan:",
          "*note isi catatan kamu*",
        ].join("\n"),
        parsedLog: { command: "dashboard_note", action: command.action, length: 0 },
      };
    }

    return {
      reply: [
        "📝 *Catatan Dashboard*",
        "",
        line(),
        note,
        "",
        italic(`Updated: ${formatDashboardNoteUpdatedAt(String(data?.dashboard_note_updated_at ?? ""))}`),
      ].join("\n"),
      parsedLog: { command: "dashboard_note", action: command.action, length: note.length },
    };
  }

  if (command.action === "delete") {
    console.log("[DASHBOARD NOTE]", { action: command.action, userId, length: 0 });
    const { error } = await supabase
      .from("user_profiles")
      .update({ dashboard_note: null, dashboard_note_updated_at: new Date().toISOString() })
      .eq("id", userId);
    if (error) throw error;
    return {
      reply: "🗑️ *Catatan Dihapus*",
      parsedLog: { command: "dashboard_note", action: command.action, length: 0 },
    };
  }

  const content = command.content.trim();
  console.log("[DASHBOARD NOTE]", { action: command.action, userId, length: content.length });
  if (content.length > DASHBOARD_NOTE_MAX_LENGTH) {
    return {
      reply: [
        "⚠️ *Catatan Terlalu Panjang*",
        "",
        "Maksimal:",
        `*${DASHBOARD_NOTE_MAX_LENGTH} karakter*`,
      ].join("\n"),
      parsedLog: { command: "dashboard_note", action: command.action, length: content.length, status: "too_long" },
    };
  }

  const { error } = await supabase
    .from("user_profiles")
    .update({ dashboard_note: content, dashboard_note_updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw error;

  return {
    reply: [
      "✅ *Catatan Disimpan*",
      "",
      line(),
      content,
    ].join("\n"),
    parsedLog: { command: "dashboard_note", action: command.action, length: content.length },
  };
}

function buildMenuMessage(): string {
  return [
    "📝 Pencatatan cepat: makan siang 25rb cash",
    "• Banyak transaksi: satu transaksi per baris (maks. 20)",
    "• Hapus dari history terakhir: hapus 1,2,3 (atau hapus 1)",
    "• adjust seabank 100rb — atur saldo menjadi Rp100.000, selisih dicatat sebagai Adjuster",
    "• Pilihan tertunda: balas nomor/nama, atau batal / undo / cancel (10 menit)",
    "• Koreksi: nominal 25rb / ganti akun seabank / kategori makan",
    "• undo / cancel — batalkan transaksi terakhir dari percakapan ini",
    "• Preferensi: preferensi / akun default seabank / belajar akun mati / reset pembelajaran",
    "",

    "📋 *Menu HematWoi*",
    "_Asisten keuangan pribadi via WhatsApp_",
    "",
    line(),
    "💰 *Keuangan*",
    "• saldo",
    "• history",
    "",
    "📊 *Laporan*",
    "• summary",
    "• history hari ini",
    "• pengeluaran harian",
    "• budget",
    "",
    "📊 *Laporan Harian*",
    "• harian jajan",
    "• harian makan",
    "• harian motor",
    "• harian juni",
    "• harian bulan lalu",
    "",
    "📚 *History*",
    "• history",
    "• history cash",
    "",
    "📚 *History Bulanan*",
    "• history jajan juni",
    "• history makan mei",
    "• history motor 06/2026",
    "• history cash bulan lalu",
    "• history momoyo",
    "• next",
    "• prev",
    "• page 2",
    "• hapus 1",
    "",
    "📝 *Catatan*",
    "• note",
    "• note jangan lupa bayar hutang",
    "• nb isi bensin besok",
    "• note hapus",
    "",
    "✏️ *Edit Data*",
    "• edit 1 20000",
    "• edit 1 01/06",
    "• edit kategori 1 makan",
    "",
    "⚡ *Koreksi Cepat*",
    "• kategori makan",
    "• kategori jajan",
    "• akun cash",
    "• akun seabank",
    "",
    "💡 Jika bot belum tahu kategori/akun, cukup balas:",
    "• kategori jajan",
    "• akun cash",
    "",
    "🤖 *AI Assistant*",
    "• ai",
    "• ai pengeluaran cash minggu ini",
    "",
    "🧮 *Kalkulator*",
    "• 828+39",
    "• +20",
    "• -50",
    "• *2",
    "• /4",
    "• hasil",
    "• clear",
    "",
    "➕ *Catat Transaksi*",
    "• beli bensin 20rb",
    "• jajan kopi 15000 cash",
    "• tf 50000 cash seabank",
    "",
    "🎯 *Wishlist*",
    "• wishlist",
    "• tambah wishlist helm 750rb",
    "• edit wishlist 1 1jt",
    "• beli wishlist 1",
    "• hapus wishlist 1",
    "• wishlist mampu",
    "",
    "🎯 *Budget*",
    "• budget",
    "• budget bulan ini",
    "• budget bulan lalu",
    "• budget bulan depan",
    "• budget jajan",
    "• tambah budget jajan 500rb bulan ini",
    "• edit budget 1 600rb",
    "• hapus budget 1",
    "",
    "🧾 *Master Data*",
    "• kategori",
    "• tambah kategori motor expense",
    "• edit kategori motor kendaraan",
    "• hapus kategori motor",
    "• akun",
    "",
    "💳 *Hutang & Piutang*",
    "• hutang",
    "• piutang",
    "",
    "• tambah hutang paylater 45115 01/07",
    "• tambah piutang andi 500000 10/07",
    "",
    "• bayar hutang 1 100000",
    "• bayar hutang 1 100000 seabank",
    "",
    "• edit hutang 1 200rb",
    "• edit hutang 1 01/07",
    "",
    "• hapus hutang 1",
    "",
    line(),
    "Ketik *contoh* untuk format lengkap.",
  ].join("\n");
}

function buildExampleMessage(): string {
  return [
    "🧪 *Contoh Penggunaan HematWoi*",
    "",
    line(),
    "➕ *Transaksi*",
    "• beli bensin 20rb",
    "• jajan kopi 15000 cash",
    "• makan naspad 13000 seabank 25/05",
    "",
    "🔁 *Transfer*",
    "• tf 50000 cash seabank",
    "",
    "📚 *History*",
    "• history",
    "• history es budeh",
    "• history cash",
    "",
    "📚 *History Bulanan*",
    "• history jajan juni",
    "• history makan mei",
    "• history bensin 06/2026",
    "• history cash bulan lalu",
    "• next",
    "• prev",
    "• page 2",
    "• hapus 1",
    "",
    "📝 *Catatan*",
    "• note",
    "• note bayar hutang tanggal 10",
    "• nb beli oli minggu depan",
    "• hapus note",
    "",
    "✏️ *Edit Data*",
    "• edit kategori 1 makan",
    "• edit kategori 2 jajan",
    "• edit kategori 3 motor",
    "",
    "💡 Jika bot belum tahu kategori/akun, cukup balas:",
    "• kategori jajan",
    "• akun cash",
    "",
    "📊 *Laporan*",
    "• summary",
    "• history hari ini",
    "• pengeluaran harian",
    "• pengeluaran per hari",
    "",
    "📊 *Laporan Harian*",
    "• harian jajan",
    "• harian makan",
    "• harian motor",
    "• harian juni",
    "• harian bulan lalu",
    "",
    "🤖 *AI*",
    "• ai",
    "• ai top kategori bulan ini",
    "• saldo cash",
    "• ai pengeluaran jajan minggu ini",
    "",
    "🎯 *Wishlist*",
    "• tambah wishlist insta360 x3 4500000",
    "• tambah wishlist helm kyt 750rb prioritas 5",
    "• wishlist",
    "• edit wishlist 1 5jt",
    "• beli wishlist 1",
    "• wishlist mampu",
    "",
    "🎯 *Budget*",
    "• budget",
    "• budget bulan ini",
    "• budget bulan lalu",
    "• budget bulan depan",
    "• budget jajan",
    "• tambah budget jajan 500rb bulan ini",
    "• tambah budget makan 1jt bulan depan",
    "• edit budget 1 600rb",
    "• hapus budget 1",
    "",
    "🧾 *Kategori*",
    "• tambah kategori motor expense",
    "• edit kategori motor kendaraan",
    "• hapus kategori motor",
    "",
    "🧮 *Kalkulator*",
    "• 828+39",
    "• +20",
    "• -50",
    "• *2",
    "• /4",
    "• hasil",
    "• clear",
    "",
    "💳 *Hutang & Piutang*",
    "• hutang",
    "• piutang",
    "",
    "• tambah hutang paylater 45115 01/07",
    "• tambah piutang andi 500000 10/07",
    "",
    "• bayar hutang 1 100000",
    "• bayar hutang 1 100000 seabank",
    "",
    "• edit hutang 1 200rb",
    "• edit hutang 1 01/07",
    "",
    "• hapus hutang 1",
  ].join("\n");
}

async function handleSmartSearch(userId: string, question: string): Promise<{ reply: string; parsedLog: Record<string, JsonValue> } | null> {
  const intent = detectSmartSearchIntent(question);
  if (!intent) return null;
  const period = parseSearchPeriod(question);
  const keyword = extractSearchKeyword(question);
  console.log("[SMART SEARCH]", { question, intent, keyword, period });

  if (intent === "LARGEST_TRANSACTION") {
    const largest = await getLargestTransactionByPeriod(userId, period);
    if (!largest) return { reply: "🔎 Smart Search\n\nBelum ada transaksi di periode ini.", parsedLog: { command: "smart_search", intent, period } };
    const { data: category } = await supabase.from("categories").select("name").eq("id", String(largest.category_id ?? "")).maybeSingle();
    return {
      reply: `🔎 Smart Search\n\nTransaksi terbesar ${period.label}:\n\n📅 ${formatHistoryDate(String(largest.date ?? ""))}\n${String(category?.name ?? "-")} - ${String(largest.title ?? "-")}\n${formatIDR(Number(largest.amount ?? 0))}`,
      parsedLog: { command: "smart_search", intent, keyword, period },
    };
  }

  const account = await findAccount(userId, keyword);
  if (intent === "ACCOUNT_USAGE" && account) {
    const rows = await getAccountUsageByPeriod(userId, account.id, period);
    if (rows.length === 0) return { reply: `🔎 Smart Search\n\nBelum ada transaksi ${account.name} untuk ${period.label}.`, parsedLog: { command: "smart_search", intent, keyword, period } };
    return {
      reply: `🔎 Smart Search\n\n${account.name} paling banyak dipakai untuk ${period.label}:\n\n${rows.map((r, i) => `${i + 1}. ${r.name} — ${formatIDR(r.total)}`).join("\n")}`,
      parsedLog: { command: "smart_search", intent, keyword, period },
    };
  }

  const category = await findCategory(userId, keyword);
  if (intent === "CATEGORY_PERIOD" && category) {
    const v = await getCategoryExpenseByPeriod(userId, category.id, period);
    return { reply: `🔎 Smart Search\n\nTotal pengeluaran kategori "${category.name}" ${period.label}:\n${formatIDR(v.total)}\n\nJumlah transaksi:\n${v.count} data`, parsedLog: { command: "smart_search", intent, keyword, period } };
  }

  if (intent === "LAST_TRANSACTION") {
    const tx = await findLastTransactionByKeyword(userId, keyword, category?.id ?? null);
    if (!tx) return { reply: `🔎 Smart Search\n\nBelum ada transaksi "${keyword}" di data kamu.`, parsedLog: { command: "smart_search", intent, keyword, period } };
    const [{ data: cat }, { data: acc }] = await Promise.all([
      supabase.from("categories").select("name").eq("id", String(tx.category_id ?? "")).maybeSingle(),
      supabase.from("accounts").select("name").eq("id", String(tx.account_id ?? "")).maybeSingle(),
    ]);
    return { reply: `🔎 Smart Search\n\nTerakhir transaksi "${keyword}":\n\n📅 ${formatHistoryDate(String(tx.date ?? ""))}/${String(tx.date ?? "").slice(0, 4)}\nKategori: ${String(cat?.name ?? "-")}\nJudul: ${String(tx.title ?? "-")}\nNominal: ${formatIDR(Number(tx.amount ?? 0))}\nAkun: ${String(acc?.name ?? "-")}`, parsedLog: { command: "smart_search", intent, keyword, period } };
  }

  if (intent === "FREQUENCY") {
    const v = await getFrequencyByKeyword(userId, keyword, period);
    return { reply: `🔎 Smart Search\n\nTransaksi "${keyword}" ${period.label}:\n${v.count} kali\n\nTotal:\n${formatIDR(v.total)}`, parsedLog: { command: "smart_search", intent, keyword, period } };
  }

  const byCategory = category ? await getCategoryExpenseByPeriod(userId, category.id, period) : null;
  if (byCategory) {
    return { reply: `🔎 Smart Search\n\nTotal pengeluaran "${category!.name}" ${period.label}:\n${formatIDR(byCategory.total)}\n\nJumlah transaksi:\n${byCategory.count} data`, parsedLog: { command: "smart_search", intent: "CATEGORY_PERIOD", keyword, period } };
  }
  const total = await getTotalByKeyword(userId, keyword, period);
  return { reply: `🔎 Smart Search\n\nTotal pengeluaran "${keyword}" ${period.label}:\n${formatIDR(total.total)}\n\nJumlah transaksi:\n${total.count} data`, parsedLog: { command: "smart_search", intent: "TOTAL_BY_KEYWORD", keyword, period } };
}


function isPotentialBotCommand(message: string): boolean {
  const normalized = correctCommandTypo(normalizeText(message));
  if (!normalized) return false;
  if (splitRecordingLines(message)) return true;

  if (/^(10|[1-9])$/.test(message.trim())) return true;
  if (isCalculatorExpression(message)) return true;
  if (CALCULATOR_RESET_COMMANDS.has(normalized) || normalized === "hasil") return true;
  if (DAILY_EXPENSE_COMMANDS.has(normalized)) return true;

  const validCommands = [
    "adjust", "batal", "cancel", "koreksi", "ganti", "ubah", "nominal", "preferensi", "belajar akun", "reset pembelajaran", "saldo", "summary", "pengeluaran", "harian", "daily", "expense", "history", "next", "lanjut", "prev", "sebelumnya", "back", "page", "halaman", "kategori", "akun", "tanggal", "judul", "budget", "ai", "ping", "info",
    "hutang", "piutang", "transfer", "tf", "tambah", "edit", "hapus", "beli", "arsip", "wishlist", "note", "nb", "undo", "menu", "help", "bantuan", "contoh",
  ];

  if (validCommands.some((cmd) => normalized === cmd || normalized.startsWith(`${cmd} `))) return true;
  if (/^(31\/05|\d{1,2}\/\d{1,2}|\d{1,2}\s+[a-z]+|minggu lalu|bulan ini)$/i.test(normalized)) return true;
  if (/^(halo|wkwk|oke|gas|siap|mantap)$/.test(normalized)) return false;

  const isTxPattern = /^(?:[a-zA-Z][\w-]*)(?:\s+[a-zA-Z][\w-]*)*\s+\d[\d.,]*(?:rb|ribu|k|jt|juta)?(?:\s+[a-zA-Z][\w-]*(?:\s+[a-zA-Z][\w-]*)*)?$/.test(normalized);
  if (isTxPattern) return true;

  return false;
}

function isBotReply(body: WebhookBody, sender: string, participant: string, device: string, message: string): boolean {
  const statusText = String(body.status ?? "").toLowerCase();
  const text = message.toLowerCase();
  const hasBotPrefix = BOT_PREFIXES.some((prefix) => message.startsWith(prefix));
  const botNumber = device;

  return Boolean(
    body.from_me === true ||
      body.fromMe === true ||
      body.isMe === true ||
      body.key?.fromMe === true ||
      body.data?.from_me === true ||
      body.data?.fromMe === true ||
      body.data?.isMe === true ||
      statusText === "sent" ||
      statusText === "delivered" ||
      statusText === "read" ||
      (participant && botNumber && participant === botNumber) ||
      text.includes("sent via fonnte.com") ||
      hasBotPrefix,
  );
}

type RecordingResult = { reply: string; parsedLog: Record<string, JsonValue> };
type RecordingPreferences = { default_account_id: string | null; learning_enabled: boolean; learned_accounts: Record<string, string> };
async function getRecordingPreferences(userId: string): Promise<RecordingPreferences> {
  const { data, error } = await supabase.from("whatsapp_recording_preferences").select("default_account_id,learning_enabled,learned_accounts").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data ?? { default_account_id: null, learning_enabled: true, learned_accounts: {} };
}
async function learnCorrectedAccount(userId: string, title: string, accountId: string): Promise<void> {
  const preferences = await getRecordingPreferences(userId);
  if (!preferences.learning_enabled) return;
  // A transaction title is matched exactly after normalization, never by a partial merchant name.
  const learned = { ...preferences.learned_accounts, [normalizeText(title)]: accountId };
  const { error } = await supabase.from("whatsapp_recording_preferences").upsert({ user_id: userId, ...preferences, learned_accounts: learned, updated_at: new Date().toISOString() });
  if (error) throw error;
}
async function handleRecordingPreferences(userId: string, normalized: string): Promise<RecordingResult | null> {
  if (!/^(preferensi|akun default|belajar akun|reset pembelajaran)(\s|$)/.test(normalized)) return null;
  const preferences = await getRecordingPreferences(userId);
  let reply: string;
  if (normalized.startsWith("akun default ")) {
    const name = normalized.slice("akun default ".length).trim();
    const account = name === "hapus" ? null : await findAccount(userId, name);
    if (name !== "hapus" && !account) return { reply: "❌ Akun tidak ditemukan. Ketik akun untuk melihat daftar.", parsedLog: { command: "recording_preferences_failed" } };
    preferences.default_account_id = account?.id ?? null;
    reply = account ? `✅ Akun default: ${account.name}` : "✅ Akun default dihapus.";
  } else if (/^belajar akun (aktif|mati)$/.test(normalized)) {
    preferences.learning_enabled = normalized.endsWith("aktif");
    reply = `✅ Pembelajaran akun ${preferences.learning_enabled ? "aktif" : "dimatikan"}.`;
  } else if (normalized === "reset pembelajaran") {
    preferences.learned_accounts = {};
    // Disable history prediction too, so reset does not immediately relearn old corrections.
    preferences.learning_enabled = false;
    reply = "✅ Pembelajaran direset dan dinonaktifkan. Aktifkan kembali: belajar akun aktif";
  } else {
    const account = preferences.default_account_id ? await getAccountById(userId, preferences.default_account_id) : null;
    const learnedLines: string[] = [];
    for (const [title, accountId] of Object.entries(preferences.learned_accounts).slice(0, 20)) {
      const learnedAccount = await getAccountById(userId, accountId);
      learnedLines.push(`• ${title} → ${learnedAccount?.name ?? '(akun tidak tersedia)'}`);
    }
    return { reply: [`⚙️ Preferensi pencatatan`, `Akun default: ${account?.name ?? 'belum diatur'}`, `Belajar akun: ${preferences.learning_enabled ? 'aktif' : 'mati'}`, ...learnedLines, 'Atur: akun default BCA', 'Hapus default: akun default hapus', 'Belajar: belajar akun aktif / belajar akun mati', 'Reset: reset pembelajaran'].join("\n"), parsedLog: { command: "recording_preferences" } };
  }
  const { error } = await supabase.from("whatsapp_recording_preferences").upsert({ user_id: userId, ...preferences, updated_at: new Date().toISOString() });
  if (error) throw error;
  return { reply, parsedLog: { command: "recording_preferences" } };
}

async function pendingPrompt(userId: string, session: PendingTransactionSession): Promise<RecordingResult> {
  const field = !session.categoryId ? "category" : "account";
  const choices = field === "category" ? await getUserCategories(userId) : (await getAccountsBaseQuery(userId, "id,name,type").order("name").then(({ data, error }) => { if (error) throw error; return data ?? []; }));
  session.choices = choices.map((row: { id: string; name: string }) => ({ id: row.id, name: row.name }));
  session.expiresAt ??= Date.now() + PENDING_TRANSACTION_TTL_MS;
  return {
    reply: [`📝 ${session.title} · ${formatIDR(session.amount)} · ${session.date}`, `Pilih ${field === 'category' ? 'kategori' : 'akun'}:`, ...session.choices.map((choice, i) => `${i + 1}. ${choice.name}`), 'Balas nomor atau nama. Ketik batal / undo / cancel untuk membatalkan draft.', 'Belum disimpan. Sesi berlaku 10 menit sejak dimulai.'].join("\n"),
    parsedLog: buildPendingTransactionUpdateLog(session),
  };
}

async function handlePendingAnswer(userId: string, contextKey: string, normalized: string): Promise<RecordingResult | null> {
  if (/^akun default(?:\s|$)/.test(normalized)) return null;
  const pending = await getLatestPendingTransactionSession(userId, contextKey);
  if (!pending) return null;
  const command = parsePendingTransactionUpdateCommand(normalized);
  const selection = selectPendingChoice(normalized, pending.session.choices ?? []) ?? matchUniqueName(normalized, pending.session.choices ?? []);
  if (["batal", "undo", "cancel"].includes(normalized)) return { reply: "✅ Transaksi tertunda dibatalkan. Tidak ada transaksi yang disimpan.", parsedLog: { command: "pending_transaction_cancelled" } };
  if (!command && !selection && !/^\d+$/.test(normalized)) return null;
  if (pending.expired) return { reply: "⚠️ Sesi transaksi habis. Kirim ulang transaksi kamu.", parsedLog: { command: "pending_transaction_expired" } };
  if (command) return await handlePendingTransactionUpdate(userId, contextKey, command, normalized);
  if (!selection) return { reply: "⚠️ Nomor pilihan tidak tersedia. Balas nomor pada daftar atau batal.", parsedLog: { command: "pending_choice_invalid" } };
  return await handlePendingTransactionUpdate(userId, contextKey, { field: !pending.session.categoryId ? "category" : "account", value: selection.name, entityId: selection.id }, normalized);
}

async function handleSingleRecording(userId: string, message: string): Promise<RecordingResult | null> {
  const parsed = parseSmartTransactionMessage(message);
  if (!parsed) return null;
  if ("error" in parsed) return { reply: "⚠️ Tanggal tidak valid. Belum ada transaksi disimpan.", parsedLog: { command: "transaction_invalid" } };
  if (!Number.isFinite(parsed.amount) || parsed.amount <= 0) return { reply: "⚠️ Nominal harus angka positif.", parsedLog: { command: "transaction_invalid" } };
  const explicit = findExplicitCategoryPrefix({ text: parsed.originalTitle, categories: await getUserCategories(userId) });
  const category = explicit?.category ?? await findCategoryByKeyword(userId, parsed.title) ?? await findCategoryByTransactionHistory(userId, parsed.title);
  const title = (explicit?.remainingText || parsed.title).trim();
  const account = parsed.accountName ? await findAccount(userId, parsed.accountName) : (await predictAccountForTransaction(userId, title, category?.id ?? null, category?.type === "income" ? "income" : "expense"))?.account;
  const session = { title, amount: parsed.amount, date: parsed.date, rawText: message, categoryId: category?.id ?? null, categoryName: category?.name ?? null, accountId: account?.id ?? null, accountName: account?.name ?? null };
  if (!category || !account) return await createPendingTransactionResponse(userId, session);
  return await completePendingTransaction(userId, { ...session, reason: "missing_account" }, message);
}

async function handleRecordingBatch(userId: string, message: string): Promise<RecordingResult | null> {
  const lines = splitRecordingLines(message);
  if (!lines || isReservedCommand(lines[0])) return null;
  if (lines.length > 20) return { reply: "⚠️ Maksimal 20 transaksi per pesan. Belum ada yang disimpan.", parsedLog: { command: "batch_rejected" } };
  const categories = await getUserCategories(userId);
  const outcomes: string[] = [];
  const prepared: Array<{ line: number; row: Record<string, JsonValue>; categoryName: string; accountName: string }> = [];
  for (const [index, text] of lines.entries()) {
    const parsed = parseSmartTransactionMessage(normalizeText(text));
    if (!parsed || "error" in parsed || !Number.isFinite(parsed.amount) || parsed.amount <= 0) {
      outcomes.push(`${index + 1}. ❌ Belum disimpan: format tidak valid. Contoh: makan 25rb BCA`);
      continue;
    }
    const explicit = findExplicitCategoryPrefix({ text: parsed.originalTitle, categories });
    const category = explicit?.category ?? await findCategoryByKeyword(userId, parsed.title) ?? await findCategoryByTransactionHistory(userId, parsed.title);
    const title = (explicit?.remainingText || parsed.title).trim();
    const account = parsed.accountName ? await findAccount(userId, parsed.accountName) : (await predictAccountForTransaction(userId, title, category?.id ?? null, category?.type === "income" ? "income" : "expense"))?.account;
    if (!category || !account) {
      outcomes.push(`${index + 1}. ❌ Belum disimpan: ${!category ? 'kategori belum diketahui' : 'akun belum diketahui'}. Kirim ulang baris ini dengan kategori dan akun.`);
      continue;
    }
    prepared.push({ line: index + 1, categoryName: category.name, accountName: account.name, row: { id: crypto.randomUUID(), user_id: userId, date: parsed.date, type: category.type === "income" ? "income" : "expense", category_id: category.id, account_id: account.id, amount: parsed.amount, title, notes: `WhatsApp batch: ${text}` } });
  }
  let last: Record<string, JsonValue> | null = null;
  if (prepared.length) {
    // One database INSERT: validated lines are committed together, or none are.
    const { error } = await supabase.from("transactions").insert(prepared.map(item => item.row));
    if (error) throw error;
    for (const item of prepared) {
      const row = item.row;
      last = buildLastTransactionLog({ transactionId: String(row.id), categoryId: String(row.category_id), categoryName: item.categoryName, accountId: String(row.account_id), accountName: item.accountName, title: String(row.title), amount: Number(row.amount), date: String(row.date) });
      outcomes.push(`${item.line}. ✅ ${String(row.title)} · ${formatIDR(Number(row.amount))} · ${item.categoryName} · ${item.accountName}`);
    }
  }
  outcomes.sort((a,b) => Number(a.split('.')[0]) - Number(b.split('.')[0]));
  return { reply: [`🧾 ${prepared.length}/${lines.length} transaksi tersimpan`, ...outcomes, 'Kirim ulang hanya baris ❌. Baris ✅ sudah tersimpan.', 'Koreksi cepat / undo / cancel berlaku untuk baris terakhir yang berhasil. Untuk baris lain gunakan history.'].join("\n"), parsedLog: last ? { ...last, batchCount: prepared.length } : { command: "batch_rejected" } };
}

async function handleHistoryDelete(userId: string, contextKey: string, message: string): Promise<RecordingResult | null> {
  const command = parseHistoryDeleteCommand(message);
  if (!command) return null;
  if ("error" in command) return { reply: "⚠️ Pilih nomor history yang valid, maksimal 50 transaksi. Contoh: hapus 1,2,3. Belum ada transaksi dihapus.", parsedLog: { command: "hapus_history_failed", reason: "invalid_numbers" } };
  const displayed = await getLastHistoryTransactions(userId, contextKey);
  if (!displayed.length) return { reply: "⚠️ Belum ada history terakhir dalam percakapan ini. Kirim history dulu, lalu hapus 1,2,3.", parsedLog: { command: "hapus_history_failed", reason: "missing_history" } };
  const selected = command.numbers.map(number => ({ number, transaction: findDisplayedTransactionByNumber(displayed, number) }));
  const missing = selected.filter(item => !item.transaction).map(item => item.number);
  if (missing.length) return { reply: `⚠️ Nomor ${missing.join(", ")} tidak ada di history terakhir. Tidak ada transaksi dihapus. Ketik history untuk memperbarui daftar.`, parsedLog: { command: "hapus_history_failed", reason: "unknown_numbers", numbers: command.numbers } };
  const transactions = selected.map(item => item.transaction!);
  const ids = transactions.map(item => String(item.id ?? ""));
  if (ids.some(id => !id) || new Set(ids).size !== ids.length) return { reply: "⚠️ Daftar history tidak valid. Tidak ada transaksi dihapus. Kirim history lagi.", parsedLog: { command: "hapus_history_failed", reason: "invalid_history" } };
  const { data, error } = await supabase.rpc("delete_whatsapp_history_transactions", { p_user_id: userId, p_transaction_ids: ids });
  if (error) throw error;
  if (!data.ok) return { reply: "⚠️ Ada transaksi yang sudah dihapus atau tidak lagi tersedia. Tidak ada transaksi tambahan dihapus. Kirim history lagi.", parsedLog: { command: "hapus_history_failed", reason: "stale_selection", numbers: command.numbers } };
  const lines = selected.map(({ number, transaction }) => {
    const tx = transaction!;
    const description = tx.type === "transfer" ? `Transfer ${tx.accountName ?? "-"} → ${tx.toAccountName ?? "-"}` : String(tx.title ?? tx.categoryName ?? "Transaksi");
    return `${number}. ${description} · ${formatIDR(Number(tx.amount ?? 0))} · ${String(tx.date ?? "-")}`;
  });
  return { reply: [`🗑️ ${ids.length} transaksi berhasil dihapus`, "", ...lines, "", "Ketik history untuk memperbarui daftar."].join("\n"), parsedLog: { command: "hapus_history", numbers: command.numbers, transactionIds: ids, deletedTransactions: transactions } };
}

async function handleAdjustBalance(userId: string, normalized: string): Promise<RecordingResult | null> {
  const parsed = parseAdjustCommand(normalized);
  if (!parsed) return null;
  if ("error" in parsed) return { reply: "⚠️ Format: adjust NAMA_AKUN SALDO_TARGET\nContoh: adjust seabank 100rb\nSaldo nol: adjust seabank 0", parsedLog: { command: "adjust_invalid" } };
  const account = await findAccount(userId, parsed.accountName);
  if (!account) return { reply: "❌ Akun tidak ditemukan atau namanya ambigu. Ketik akun untuk melihat daftar.", parsedLog: { command: "adjust_invalid", reason: "account_not_found" } };
  const date = getTodayJakarta();
  const { data, error } = await supabase.rpc("adjust_whatsapp_account_balance", { p_user_id: userId, p_account_id: account.id, p_target: parsed.target, p_date: date });
  if (error) throw error;
  const before = Number(data.before);
  const delta = Number(data.delta);
  if (!data.transaction_id) return { reply: `ℹ️ Saldo ${account.name} sudah ${formatIDR(parsed.target)}. Tidak ada transaksi Adjuster baru.`, parsedLog: { command: "last_transaction_undone", reason: "adjust_no_change" } };
  const title = `Adjuster ${account.name}`;
  return {
    reply: ["✅ Saldo Disesuaikan", "", `Tanggal: ${date}`, `Akun: ${account.name}`, `Saldo sebelumnya: ${formatIDR(before)}`, `Saldo sekarang: ${formatIDR(parsed.target)}`, "", "🧾 History Transaksi", `Judul: ${title}`, `Tipe: ${delta > 0 ? "Pemasukan" : "Pengeluaran"}`, `Nominal penyesuaian: ${formatIDR(Math.abs(delta))}`, "", "Ketik undo / cancel untuk membatalkan penyesuaian terakhir."].join("\n"),
    parsedLog: { ...buildLastTransactionLog({ transactionId: String(data.transaction_id), categoryId: null, categoryName: null, accountId: account.id, accountName: account.name, title, amount: Math.abs(delta), date }), adjustment: true, before, target: parsed.target },
  };
}

async function undoContextTransaction(userId: string, contextKey: string): Promise<RecordingResult> {
  const session = await getLastTransactionSession(userId, contextKey);
  if (!session) return { reply: "ℹ️ Tidak ada transaksi dari percakapan ini yang bisa dibatalkan.", parsedLog: { command: "last_transaction_undone" } };
  const { data, error } = await supabase.from("transactions").update({ deleted_at: new Date().toISOString() }).eq("user_id", userId).eq("id", session.transactionId).is("deleted_at", null).select("id");
  if (error) throw error;
  return { reply: data?.length ? `✅ Dibatalkan: ${session.title} · ${formatIDR(session.amount)}` : "ℹ️ Transaksi tersebut sudah dibatalkan.", parsedLog: { command: "last_transaction_undone", transactionId: session.transactionId } };
}

Deno.serve(async (req: Request) => {
  let sender = "";
  let participant = "";
  let chatTarget = "";
  let message = "";
  let waMessageId = "";
  let userId: string | null = null;
  let canReplyOnError = false;
  let requestId: string | null = null;
  let responseSaved = false;
  let verifiedGateway = false;
  let gatewayReply: string | null = null;
  // Khusus request gateway terverifikasi: balasan ditangkap untuk
  // dikembalikan di body HTTP, bukan dikirim via Fonnte/gateway-send.
  const deliverReply = async (input: ReplyInput): Promise<boolean> => {
    // Pengaman format terakhir: markdown yang tidak dirender WhatsApp
    // (**, heading #, tabel) dibersihkan sebelum kirim di semua jalur.
    const formatted = { ...input, message: formatWhatsAppText(input.message) };
    if (verifiedGateway && !formatted.target.includes("@g.us")) {
      gatewayReply = formatted.message;
      return true;
    }
    return await replyWhatsApp(formatted);
  };

  try {
    if (req.method !== "POST") return json({ ok: true, ignored: true, reason: "method not allowed" });

    const rawBody = await req.text();
    const body = JSON.parse(rawBody) as WebhookBody;

    // Auth gateway sendiri. Jalur utama tanpa env baru: tanda tangan HMAC
    // x-bydrz-wa-signature diverifikasi ke dashboard s.bydrz.app (pemegang
    // secret). Payload gateway (gateway:"bydrz-wa") WAJIB lolos verifikasi
    // itu — atau cocok dengan BYDRZ_WA_WEBHOOK_SECRET bila env itu suatu
    // saat terpasang — kalau tidak ditolak 401. Payload Fonnte tanpa
    // penanda gateway tetap diterima agar jalur lama tidak putus.
    const isGatewayPayload = String(body.gateway ?? "") === "bydrz-wa";
    const webhookSecret = String(Deno.env.get("BYDRZ_WA_WEBHOOK_SECRET") ?? "");
    const providedSecret = req.headers.get("x-bydrz-wa-secret");
    if (isGatewayPayload) {
      verifiedGateway = await verifyGatewaySignature(req, rawBody)
        || Boolean(webhookSecret && providedSecret !== null && secretsEqual(providedSecret, webhookSecret));
      if (!verifiedGateway) {
        console.warn("[WA WEBHOOK AUTH REJECTED]", { isGatewayPayload, signaturePresent: Boolean(req.headers.get("x-bydrz-wa-signature")) });
        return json({ ok: false, error: "unauthorized" }, 401);
      }
    } else if (webhookSecret && providedSecret !== null && !secretsEqual(providedSecret, webhookSecret)) {
      console.warn("[WA WEBHOOK AUTH REJECTED]", { isGatewayPayload, headerPresent: true });
      return json({ ok: false, error: "unauthorized" }, 401);
    }

    sender = extractSender(body);
    participant = extractParticipant(body);
    chatTarget = extractChatTarget(body);
    message = extractMessage(body);
    const device = extractDevice(body);
    waMessageId = await extractWaMessageId(body, sender, message);

    if (isBotReply(body, sender, participant, device, message)) {
      return json({ ok: true, ignored: true, reason: "bot/self reply" });
    }

    canReplyOnError = Boolean(chatTarget || sender);

    const isGroup = isGroupMessage(body);
    if (isGroup && chatTarget) {
      groupIdCache.set(chatTarget, chatTarget);
    }
    console.log("[GROUP PAYLOAD KEYS]", Object.keys(body));
    console.log("[GROUP DATA KEYS]", body.data ? Object.keys(body.data) : []);
    console.log("[GROUP PAYLOAD DEBUG]", {
      rawSender: body.sender,
      rawFrom: body.from,
      rawParticipant: body.participant,
      rawAuthor: body.author,
      rawGroup: body.group,
      rawChat: body.chat,
      data: body.data,
    });

    const contextKey = getMessageContextKey({ isGroup, sender, chatTarget });
    const rawSenderForLookup = isGroup ? extractRawParticipant(body) : String(body.sender ?? body.from ?? body.phone ?? body.number ?? body.data?.sender ?? body.data?.phone ?? body.data?.number ?? "").trim();
    const normalizedPhoneForLookup = normalizePhoneForLookup(sender);

    const waUser = await getRegisteredWaUser(sender);
    if (!waUser) {
      console.log("[WA USER NOT REGISTERED]", {
        rawSender: rawSenderForLookup,
        normalizedPhone: normalizedPhoneForLookup,
        isGroup,
        chatTarget,
      });
      return json({ ok: true, ignored: true, reason: "unregistered_phone" });
    }

    console.log("[WA USER REGISTERED]", {
      phone: waUser.phone,
      userId: waUser.user_id,
      isGroup,
    });

    userId = waUser.user_id;

    const validCommand = isPotentialBotCommand(message);
    console.log("[REPLY ROUTE]", {
      isGroup,
      chatTarget,
      participant,
      willReplyTo: isGroup ? "group" : "personal",
    });
    console.log("[GROUP CHAT]", { isGroup, sender, participant, chatTarget, message, validCommand });
    if (isGroup) {
      console.log("[GROUP MEMBER PARSE]", {
        member: body.member,
        memberlid: body.memberlid,
        parsedParticipant: participant,
      });
    }

    if (isGroup && (!sender || !participant)) {
      console.log("[GROUP PAYLOAD COMPACT]", JSON.stringify(body));
      if (chatTarget) {
        await deliverReply({ target: chatTarget, message: "⚠️ Bot menerima pesan grup, tapi nomor pengirim tidak terbaca.\n\nCek payload Fonnte: participant/author/sender." });
        await deliverReply({ target: chatTarget, message: "⚠️ Tidak bisa membaca pengirim grup. Coba kirim ulang atau cek payload Fonnte." });
      }
      return json({ ok: true, handled: true, reason: "group participant not found" });
    }

    if (isGroup && !validCommand && !body.quoted && !body.context) {
      const pending = await getLatestPendingTransactionSession(userId, contextKey);
      const answer = normalizeText(message);
      const isPendingAnswer = pending && (/^\d+$/.test(answer) || selectPendingChoice(answer, pending.session.choices ?? []) || matchUniqueName(answer, pending.session.choices ?? []));
      if (!isPendingAnswer) return json({ ok: true, ignored: true, reason: "group-safe-mode" });
    }

    if (!waMessageId) return json({ ok: false, error: "Message id or valid original Fonnte timestamp required. No changes made." }, 422);
    const { data: claim, error: claimError } = await supabase.rpc("claim_whatsapp_request", { p_user_id: userId, p_context_key: contextKey, p_message_id: `${device}:${waMessageId}` });
    if (claimError) throw claimError;
    if (claim.kind === "busy") return json({ ok: false, retry: true, reason: "conversation_busy" }, 503);
    if (claim.kind === "duplicate") {
      if (claim.state === "delivered") return json({ ok: true, duplicate: true });
      if (claim.state === "ready" && claim.reply) {
        const sent = await deliverReply({ target: chatTarget || sender, message: claim.reply, memberlid: body.memberlid ?? body.data?.memberlid ?? extractLid(body), senderlid: body.senderlid ?? body.data?.senderlid ?? extractLid(body) });
        if (sent) {
          const { error } = await supabase.from("whatsapp_inbound_requests").update({ state: "delivered", updated_at: new Date().toISOString() }).eq("id", claim.id).eq("state", "ready");
          if (error) throw error;
        }
        return json({ ok: sent, duplicate: true, deliveryPending: !sent, ...(verifiedGateway && gatewayReply ? { reply: gatewayReply } : {}) }, sent ? 200 : 503);
      }
      return json({ ok: false, duplicate: true, reason: claim.state === "review" ? "manual_review_required" : "processing" }, 503);
    }
    requestId = claim.id;
    // Respect receipts written by the pre-claim version during a rollout.
    const { data: legacyReceipt, error: legacyError } = await supabase.from("whatsapp_message_logs").select("status").eq("user_id", userId).eq("phone", contextKey).eq("wa_message_id", waMessageId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (legacyError) throw legacyError;
    if (legacyReceipt) {
      const state = legacyReceipt.status === "success" ? "delivered" : "review";
      const { error } = await supabase.from("whatsapp_inbound_requests").update({ state, updated_at: new Date().toISOString() }).eq("id", requestId);
      if (error) throw error;
      return json({ ok: state === "delivered", duplicate: true, reason: "legacy_receipt" });
    }
    const normalized = correctCommandTypo(normalizeText(message));

    let reply = "";
    let parsedLog: Record<string, JsonValue> = { command: normalized.split(" ")[0] ?? "" };
    let budgetPeriodCommand: BudgetPeriodCommand | null = null;

    const simpleCalculatorExpression = parseSimpleCalculatorExpression(message);
    const pendingUpdateCommand = simpleCalculatorExpression ? null : parsePendingTransactionUpdateCommand(normalized);
    const pendingTransactionLookup = pendingUpdateCommand
      ? await getLatestPendingTransactionSession(userId, contextKey)
      : null;
    const activePendingTransaction = pendingTransactionLookup && !pendingTransactionLookup.expired
      ? pendingTransactionLookup
      : null;
    if (pendingUpdateCommand?.field === "category") {
      console.log("[CATEGORY COMMAND]", {
        hasPending: Boolean(activePendingTransaction),
        pendingId: activePendingTransaction?.id ?? null,
        contextKey,
      });
    }
    const pendingDebtAccountCommand = simpleCalculatorExpression ? null : parsePendingDebtPaymentAccountCommand(normalized);
    const dashboardNoteCommand = simpleCalculatorExpression ? null : parseDashboardNoteCommand(message, normalized);

    const historyCategoryEditMatch = normalized.match(/^(?:edit|ganti|ubah)\s+kategori\s+(\d+)\s+(.+)$/i);
    const historySpecificEditMatch = normalized.match(/^(?:edit|ganti|ubah)\s+(?:akun|judul|title|tanggal|nominal)\s+\d+\s+.+$/i);
    const historyGenericEditMatch = normalized.match(/^(?:edit|ganti|ubah)\s+\d+\s+.+$/i);

    const recordingResult = await handlePendingAnswer(userId, contextKey, normalized)
      ?? await handleRecordingPreferences(userId, normalized)
      ?? await handleAdjustBalance(userId, normalized)
      ?? await handleHistoryDelete(userId, contextKey, normalized)
      ?? (["undo", "cancel", "hapus"].includes(normalized) ? await undoContextTransaction(userId, contextKey) : null)
      ?? (normalized === "koreksi" ? { reply: "Koreksi transaksi terakhir: nominal 25rb / ganti akun BCA / kategori Makan / tanggal 01/06 / judul Makan siang / undo / cancel", parsedLog: { command: "quick_edit_help" } } : null)
      ?? await handleRecordingBatch(userId, message);
    if (recordingResult) {
      reply = recordingResult.reply;
      parsedLog = recordingResult.parsedLog;
    } else if (pendingUpdateCommand?.field === "category" && activePendingTransaction) {
      console.log("[ROUTE MATCH]", { route: "pending_transaction_update", normalized, isGroup, contextKey });
      const pendingResult = await handlePendingTransactionUpdate(userId, contextKey, pendingUpdateCommand, message);
      if (pendingResult) {
        reply = pendingResult.reply;
        parsedLog = pendingResult.parsedLog;
      }
    } else if (historyCategoryEditMatch) {
      console.log("[ROUTE MATCH]", { route: "history_category_edit", normalized, isGroup, contextKey });
      const editResult = await handleHistoryCategoryEditCommand(userId, contextKey, normalized);
      reply = editResult.reply;
      parsedLog = editResult.parsedLog;
    } else if (historySpecificEditMatch) {
      console.log("[ROUTE MATCH]", { route: "edit_history_specific", normalized, isGroup, contextKey });
      const editResult = await handleEditTransaction(userId, contextKey, message);
      reply = editResult.reply;
      parsedLog = editResult.parsedLog;
    } else if (historyGenericEditMatch) {
      console.log("[ROUTE MATCH]", { route: "edit_history", normalized, isGroup, contextKey });
      const editResult = await handleEditTransaction(userId, contextKey, message);
      reply = editResult.reply;
      parsedLog = editResult.parsedLog;
    } else if (isDateListFollowUp(normalized)) {
      // "tanggal brp aja" dsb adalah follow-up konteks, bukan perintah
      // edit tanggal transaksi terakhir — langsung ke jalur konteks/AI
      // agar tidak ditelan parser perintah mana pun di bawah.
      console.log("[ROUTE MATCH]", { route: "date_list_followup", normalized, isGroup, contextKey });
      const { data: aiAccountRows, error: aiAccountError } = await getAccountsBaseQuery(userId, "id,name,type");
      if (aiAccountError) throw aiAccountError;
      const unknown = await handleUnknownMessage(userId, message, (aiAccountRows ?? []) as Array<{ id: string; name: string; type: string }>, contextKey);
      reply = unknown.reply;
      parsedLog = unknown.parsedLog;
    } else if (parseLastTransactionQuickEditCommand(normalized)) {
      const quickEditCommand = parseLastTransactionQuickEditCommand(normalized)!;
      // "kategori <nama>" adalah pencarian/koreksi berdasarkan kategori dan
      // tetap jalur biasa. Tapi "kategori paling boros minggu ini" adalah
      // pertanyaan analisis, bukan nama kategori: teruskan ke AI. Frasa
      // bebas multi-kata yang bukan nama kategori/akun dikenal juga ke AI;
      // satu kata tak dikenal tetap jalur biasa (percobaan koreksi/typo).
      // Draft tertunda sudah ditangani handlePendingAnswer di atas, jadi
      // jawaban draft tidak pernah sampai ke sini.
      let routeQuickEditToAi = false;
      if (quickEditCommand.field === "category" || quickEditCommand.field === "account") {
        const value = String(quickEditCommand.value).trim();
        if (looksLikeAnalysisQuestion(value)) {
          routeQuickEditToAi = true;
        } else if (value.split(/\s+/).filter(Boolean).length > 1) {
          const known = quickEditCommand.field === "category"
            ? await findCategory(userId, value)
            : await findAccount(userId, value);
          routeQuickEditToAi = !known;
        }
      }
      if (routeQuickEditToAi) {
        console.log("[ROUTE MATCH]", { route: "ai_analysis_question", normalized, isGroup, contextKey });
        const { data: aiAccountRows, error: aiAccountError } = await getAccountsBaseQuery(userId, "id,name,type");
        if (aiAccountError) throw aiAccountError;
        const unknown = await handleUnknownMessage(userId, message, (aiAccountRows ?? []) as Array<{ id: string; name: string; type: string }>, contextKey);
        reply = unknown.reply;
        parsedLog = unknown.parsedLog;
      } else {
        console.log("[ROUTE MATCH]", { route: "quick_edit_last_transaction", normalized, isGroup, contextKey });
        const quickEditResult = await handleQuickFixCommand(userId, contextKey, quickEditCommand);
        reply = quickEditResult.reply;
        parsedLog = quickEditResult.parsedLog;
      }
    } else if (simpleCalculatorExpression) {
      console.log("[ROUTE MATCH]", {
        route: "calculator",
        normalized,
        calculatorNormalized: simpleCalculatorExpression.normalizedInput,
        regexMatch: simpleCalculatorExpression.regexMatch,
        parser: "simple_calculator",
        isGroup,
        contextKey,
      });
      try {
        const result = calculateSimpleExpressionSafe(simpleCalculatorExpression);
        reply = buildCalculatorReply(simpleCalculatorExpression.normalizedInput, result);
        parsedLog = {
          ...buildCalculatorSessionLog({ result, expression: simpleCalculatorExpression.normalizedInput, contextKey }),
          parser: "simple_calculator",
          originalInput: simpleCalculatorExpression.originalInput,
          normalizedInput: simpleCalculatorExpression.normalizedInput,
          regexMatch: simpleCalculatorExpression.regexMatch,
        };
      } catch (error) {
        if (error instanceof Error && error.message === "DIVISION_BY_ZERO") {
          reply = "❌ *Tidak Bisa Dibagi 0*";
          parsedLog = { command: "calculator", expression: simpleCalculatorExpression.normalizedInput, result: null, status: "division_by_zero", contextKey, parser: "simple_calculator" };
        } else {
          throw error;
        }
      }
    } else if (dashboardNoteCommand) {
      console.log("[ROUTE MATCH]", { route: "dashboard_note", normalized, isGroup, contextKey });
      const noteResult = await handleDashboardNoteCommand(userId, dashboardNoteCommand);
      reply = noteResult.reply;
      parsedLog = noteResult.parsedLog;
    } else if (pendingDebtAccountCommand && await getLatestPendingDebtPaymentSession(userId, contextKey)) {
      console.log("[ROUTE MATCH]", { route: "pending_debt_payment_account", normalized, isGroup, contextKey });
      const pendingDebtResult = await handlePendingDebtPaymentAccount(userId, contextKey, pendingDebtAccountCommand.accountName, message);
      if (pendingDebtResult) {
        reply = pendingDebtResult.reply;
        parsedLog = pendingDebtResult.parsedLog;
      }
    } else if (pendingUpdateCommand && activePendingTransaction) {
      console.log("[ROUTE MATCH]", { route: "pending_transaction_update", normalized, isGroup, contextKey });
      const pendingResult = await handlePendingTransactionUpdate(userId, contextKey, pendingUpdateCommand, message);
      if (pendingResult) {
        reply = pendingResult.reply;
        parsedLog = pendingResult.parsedLog;
      }
    } else if (/^bayar\s+(hutang|piutang)\s+(\d+)\s+(.+)$/i.test(normalized)) {
      console.log("[ROUTE MATCH]", { route: "pay_debt_number", normalized, isGroup, contextKey });
      const payDebtNumberResult = await handlePayDebtByNumberCommand(userId, contextKey, message, normalized);
      if (payDebtNumberResult) {
        reply = payDebtNumberResult.reply;
        parsedLog = payDebtNumberResult.parsedLog;
      }
    } else if (CALCULATOR_RESET_COMMANDS.has(normalized)) {
      console.log("[ROUTE MATCH]", { route: "calculator_reset", normalized, isGroup, contextKey });
      reply = buildCalculatorResetReply();
      parsedLog = { command: "calculator_session_reset", contextKey };
    } else if (normalized === "hasil") {
      console.log("[ROUTE MATCH]", { route: "calculator_last_result", normalized, isGroup, contextKey });
      const session = await getLastCalculatorSession(userId, contextKey);
      if (!session) {
        reply = buildCalculatorMissingSessionReply();
        parsedLog = { command: "calculator_session_result", result: null, status: "missing", contextKey };
      } else {
        reply = buildCalculatorLastResultReply(session.result);
        parsedLog = { command: "calculator_session_result", result: session.result, contextKey };
      }
    } else if (isCalculatorExpression(message)) {
      console.log("[ROUTE MATCH]", { route: "calculator", normalized, isGroup, contextKey });
      const sessionOperation = parseCalculatorSessionOperation(message);
      if (sessionOperation) {
        const session = await getLastCalculatorSession(userId, contextKey);
        if (!session) {
          reply = buildCalculatorMissingSessionReply();
          parsedLog = { command: "calculator_session", expression: sessionOperation.expression, result: null, status: "missing", contextKey };
        } else {
          const previousResult = session.result;
          const { operator, operand } = sessionOperation;
          if ((operator === "/" && operand === 0)) {
            reply = "❌ *Tidak Bisa Dibagi 0*";
            parsedLog = { command: "calculator_session", expression: sessionOperation.expression, result: null, status: "division_by_zero", contextKey };
          } else {
            const newResult = operator === "+" ? previousResult + operand : operator === "-" ? previousResult - operand : operator === "*" ? previousResult * operand : previousResult / operand;
            console.log("[CALCULATOR SESSION]", {
              previousResult,
              operator,
              operand,
              newResult,
            });
            const displayExpression = `${formatCalculatorNumber(previousResult)} ${operator} ${sessionOperation.displayOperand}`;
            reply = buildCalculatorSessionReply(displayExpression, newResult);
            parsedLog = buildCalculatorSessionLog({ result: newResult, expression: displayExpression, contextKey });
          }
        }
      } else {
        const expression = normalizeCalculatorExpression(message);
        if (!expression) {
          reply = buildCalculatorInvalidReply();
          parsedLog = { command: "calculator", expression: getCalculatorExpressionText(message), result: null, status: "invalid", contextKey };
        } else {
          try {
            const result = calculateExpressionSafe(expression);
            if (result === null) {
              reply = buildCalculatorInvalidReply();
              parsedLog = { command: "calculator", expression: getCalculatorExpressionText(message), result: null, status: "invalid", contextKey };
            } else {
              reply = buildCalculatorReply(message, result);
              parsedLog = buildCalculatorSessionLog({ result, expression: getCalculatorExpressionText(message), contextKey });
            }
          } catch (error) {
            if (error instanceof Error && error.message === "DIVISION_BY_ZERO") {
              reply = "❌ *Tidak Bisa Dibagi 0*";
              parsedLog = { command: "calculator", expression: getCalculatorExpressionText(message), result: null, status: "division_by_zero", contextKey };
            } else {
              throw error;
            }
          }
        }
      }
    } else if (isAISuggestionNumber(normalized) && await hasActiveAISuggestionSession({ userId, contextKey, isGroup, chatTarget: String(chatTarget ?? "") })) {
      console.log("[ROUTE MATCH]", { route: "ai_pick_number", normalized, isGroup, contextKey });
      const aiPick = await handleAISuggestionPick(
        userId,
        contextKey,
        normalized,
        { isGroup, chatTarget, participant },
      );
      reply = aiPick.reply;
      parsedLog = aiPick.parsedLog;
    } else if (parseHistoryNavigationCommand(normalized) && !parseHistoryNavigationCommand(normalized)?.shortcut) {
      const historyNav = parseHistoryNavigationCommand(normalized)!;
      const navResult = await handleInteractiveNavigationCommand(userId, contextKey, historyNav, { isGroup, chatTarget });
      reply = navResult.reply;
      parsedLog = navResult.parsedLog;
    } else if (MENU_COMMANDS.has(normalized)) {
      console.log("[ROUTE MATCH]", { route: "menu", normalized, isGroup, contextKey });
      reply = buildMenuMessage();
    } else if (normalized === "contoh") {
      console.log("[ROUTE MATCH]", { route: "contoh", normalized, isGroup, contextKey });
      reply = buildExampleMessage();
      parsedLog = { command: "contoh" };
    } else if (normalized === "ping") {
      console.log("[ROUTE MATCH]", { route: "ping", normalized, isGroup, contextKey });
      reply = "🏓 pong";
    } else if (normalized === "saldo") {
      console.log("[ROUTE MATCH]", { route: "saldo", normalized, isGroup, contextKey });
      const b = await getRealtimeBalanceSummary(userId);
      reply = ["💰 *Saldo HematWoi*", "", line(), `• Cash: ${money(b.cash)}`, `• Non Cash: ${money(b.nonCash)}`, `• Total: ${money(b.total)}`, "", italic("Updated realtime dari RPC.")].join("\n");
    } else if (normalized === "summary") {
      console.log("[ROUTE MATCH]", { route: "summary", normalized, isGroup, contextKey });
      const today = getTodayJakarta();
      let summaryQuery = supabase
        .from("transactions")
        .select("amount,type,category_id,title")
        .eq("user_id", userId)
        .eq("date", today);
      summaryQuery = (await applyTransactionNotDeleted(summaryQuery)).query;
      const { data: txs, error } = await summaryQuery;
      if (error) throw error;

      let historyQuery = supabase
        .from("transactions")
        .select("id,title,amount,type,category_id,account_id,to_account_id,date,inserted_at", { count: "exact" })
        .eq("user_id", userId)
        .eq("date", today)
        .order("inserted_at", { ascending: false })
        .limit(10);
      historyQuery = (await applyTransactionNotDeleted(historyQuery)).query;
      const { data: historyRowsRaw, error: historyError, count: totalTodayTransactions } = await historyQuery;
      if (historyError) throw historyError;
      const historyRows = (historyRowsRaw ?? []) as Array<Record<string, JsonValue>>;
      const historyCount = totalTodayTransactions ?? historyRows.length;
      const { categoryMap: historyCategoryMap, accountMap: historyAccountMap } = await getHistoryDisplayMaps(historyRows);

      let income = 0;
      let expense = 0;
      const categoryTotals = new Map<string, { total: number; transactionCount: number }>();
      let largestExpenseTransaction: Record<string, JsonValue> | null = null;
      for (const tx of (txs ?? []) as Array<Record<string, JsonValue>>) {
        const amount = Number(tx.amount ?? 0);
        const type = String(tx.type ?? "");
        if (type === "income") income += amount;
        if (type === "expense") {
          expense += amount;
          const cid = String(tx.category_id ?? "");
          if (cid) {
            const categoryTotal = categoryTotals.get(cid) ?? { total: 0, transactionCount: 0 };
            categoryTotals.set(cid, {
              total: categoryTotal.total + amount,
              transactionCount: categoryTotal.transactionCount + 1,
            });
          }
          if (!largestExpenseTransaction || amount > Number(largestExpenseTransaction.amount ?? 0)) {
            largestExpenseTransaction = tx;
          }
        }
      }
      console.log("[SUMMARY LAST TRANSACTIONS]", {
        count: historyRows.length,
        totalTodayTransactions: historyCount,
      });

      const categoryIds = [...categoryTotals.keys()];
      const { data: categoryRows, error: categoryError } = categoryIds.length > 0
        ? await supabase.from("categories").select("id,name").eq("user_id", userId).in("id", categoryIds)
        : { data: [], error: null };
      if (categoryError) throw categoryError;
      const categoryNameMap = new Map<string, string>();
      for (const category of (categoryRows ?? []) as Array<Record<string, JsonValue>>) {
        categoryNameMap.set(String(category.id ?? ""), String(category.name ?? "-"));
      }
      const categories = [...categoryTotals.entries()]
        .map(([id, value]) => ({
          id,
          name: categoryNameMap.get(id) ?? "-",
          total: value.total,
          transactionCount: value.transactionCount,
        }))
        .sort((a, b) => b.total - a.total);
      const biggestCategory = categories[0]?.name ?? "-";
      console.log("[SUMMARY CATEGORY BREAKDOWN]", {
        categoryCount: categories.length,
        categories,
      });
      const historyLines = historyRows.length > 0
        ? historyRows.map((tx, index) => {
          const type = String(tx.type ?? "expense");
          const amount = Number(tx.amount ?? 0);
          const categoryName = historyCategoryMap.get(String(tx.category_id ?? "")) ?? "-";
          const title = String(tx.title ?? "-").trim() || "-";
          const accountName = historyAccountMap.get(String(tx.account_id ?? "")) ?? "-";
          const toAccountName = historyAccountMap.get(String(tx.to_account_id ?? "")) ?? "-";
          if (type === "transfer") {
            return `${index + 1}. Transfer ${accountName} → ${toAccountName}
   ↔ ${money(amount)} • ${bold(`${accountName} → ${toAccountName}`)}`;
          }
          return `${index + 1}. ${categoryName} — ${title}
   ${money(amount)}`;
        })
        : ["ℹ️ Belum ada transaksi hari ini."];
      if (historyCount > historyRows.length) {
        historyLines.push("", italic(`+${historyCount - historyRows.length} transaksi lainnya. Ketik *history hari ini* untuk detail.`));
      }

      const categoryBreakdownLines = categories.length > 0
        ? categories.slice(0, 10).flatMap((category, index) => [
          `${index + 1}. ${category.name}`,
          `   • ${formatIDR(category.total)} (${category.transactionCount}x)`,
          "",
        ]).slice(0, -1)
        : ["Belum ada pengeluaran hari ini."];
      if (categories.length > 10) categoryBreakdownLines.push("", `+${categories.length - 10} kategori lainnya...`);

      const dateParts = today.split("-");
      const summaryDate = dateParts.length === 3
        ? `${Number(dateParts[2])} ${HISTORY_MONTH_NAMES[Number(dateParts[1]) - 1] ?? dateParts[1]} ${dateParts[0]}`
        : today;
      const balance = await getRealtimeBalanceSummary(userId);
      const largestExpenseTitle = String(largestExpenseTransaction?.title ?? "-").trim() || "-";
      const largestExpenseAmount = Number(largestExpenseTransaction?.amount ?? 0);
      const summaryLines = [
        "📊 *Summary Pengeluaran Hari Ini*",
        "",
        `📅 ${italic(summaryDate)}`,
        "",
        line(),
        "",
        "💸 Total Pengeluaran",
        money(expense),
        "",
        "💵 Total Pemasukan",
        money(income),
        "",
        "🧾 Total Transaksi",
        bold(`${(txs ?? []).length} transaksi`),
        "",
        line(),
        "",
        "📊 *Rincian Pengeluaran*",
        "",
        ...categoryBreakdownLines,
        "",
        line(),
        "",
        "🔥 *Transaksi Terbesar*",
        "",
        largestExpenseTitle,
        money(largestExpenseAmount),
        "",
        line(),
        "",
        "📚 *History Terakhir*",
        "",
        ...historyLines,
        "",
        line(),
        "",
        "💰 *Saldo Saat Ini*",
        "",
        `• Cash: ${money(balance.cash)}`,
        `• Non Cash: ${money(balance.nonCash)}`,
        `• Total: ${money(balance.total)}`,
        "",
        line(),
        "",
        "💡 *Insight*",
        categories.length > 0
          ? `⚠️ Pengeluaran hari ini didominasi kategori ${bold(biggestCategory)}.`
          : "ℹ️ Belum ada pengeluaran hari ini.",
      ];
      reply = summaryLines.join("\n");
    } else if (normalized.startsWith("harian ")) {
      console.log("[ROUTE MATCH]", { route: "category_daily_report", normalized, isGroup, contextKey });
      const categoryDaily = await handleCategoryDailyReportCommand(userId, normalized);
      if (categoryDaily) {
        reply = categoryDaily.reply;
        parsedLog = categoryDaily.parsedLog;
      } else {
        reply = "⚠️ Format laporan harian kategori tidak valid.\n\nContoh:\n• harian jajan\n• harian makan juni\n• harian bensin bulan lalu";
        parsedLog = { command: "category_daily_report_failed", reason: "invalid_format" };
      }
    } else if (DAILY_EXPENSE_COMMANDS.has(normalized)) {
      console.log("[ROUTE MATCH]", { route: "daily_expense_report", normalized, isGroup, contextKey });
      const report = await getDailyExpenseReport(userId);
      reply = buildDailyExpenseMessage(report);
      parsedLog = { command: "daily_expense_report", startDate: report.startDate, endDate: report.endDate, total: report.total, average: report.average, max: report.max.total };
    } else if (normalized === "info") {
      console.log("[ROUTE MATCH]", { route: "info", normalized, isGroup, contextKey });
      const today = getTodayJakarta();
      let txCountQuery = supabase.from("transactions").select("user_id", { count: "exact", head: true }).eq("user_id", userId).eq("date", today);
      txCountQuery = (await applyTransactionNotDeleted(txCountQuery)).query;
      const [{ count: accountCount }, { count: categoryCount }, { count: txCount }] = await Promise.all([
        supabase.from("accounts").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("categories").select("id", { count: "exact", head: true }).eq("user_id", userId),
        txCountQuery,
      ]);
      reply = ["ℹ️ Info HematWoi", `Jumlah akun: ${accountCount ?? 0}`, `Jumlah kategori: ${categoryCount ?? 0}`, `Total transaksi hari ini: ${txCount ?? 0}`].join("\n");
    } else if (normalized === "budget debug schema") {
      const schema = await detectBudgetSchema(userId);
      reply = buildBudgetSchemaDebugMessage(schema);
      parsedLog = { command: "budget_debug_schema", ...schema };
    } else if (normalized.startsWith("tambah budget ")) {
      const budgetRes = await handleAddBudgetCommand(userId, normalized);
      reply = budgetRes.reply;
      parsedLog = budgetRes.parsedLog;
    } else if (normalized.startsWith("edit budget ")) {
      const budgetRes = await handleEditBudgetCommand(userId, contextKey, normalized);
      reply = budgetRes.reply;
      parsedLog = budgetRes.parsedLog;
    } else if (normalized.startsWith("hapus budget ")) {
      const budgetRes = await handleDeleteBudgetCommand(userId, contextKey, normalized);
      reply = budgetRes.reply;
      parsedLog = budgetRes.parsedLog;
    } else if ((budgetPeriodCommand = parseBudgetPeriodCommand(normalized))) {
      const periodCommand = budgetPeriodCommand;
      const label = getBudgetPeriodLabel(periodCommand);
      console.log("[BUDGET PERIOD COMMAND]", {
        normalized,
        period: periodCommand.type,
        label,
      });
      const range: BudgetPeriodRange = {
        start: periodCommand.monthStart,
        end: getRelativeMonthStartJakarta(periodCommand.type === "previous" ? 0 : periodCommand.type === "next" ? 2 : 1),
        periodMonth: periodCommand.monthStart,
        periodType: "monthly",
        period: periodCommand.type,
      };
      const monthlyBudgets = await getMonthlyBudgetsByPeriod(userId, range);
      const displayedBudgets = budgetDisplayItems(monthlyBudgets);
      console.log("[BUDGET DISPLAYED]", displayedBudgets);
      reply = buildBudgetPeriodMessage(periodCommand, monthlyBudgets);
      parsedLog = { command: "budget_period", period: periodCommand.type, source: getBudgetPeriodSource(normalized), displayedBudgets };
    } else if (normalized.startsWith("budget ")) {
      const categoryName = normalized.replace(/^budget\s+/, "").trim();
      const [monthlyBudget, weeklyBudget] = await Promise.all([
        getMonthlyBudgetInfo(userId, categoryName),
        getWeeklyBudgetInfo(userId, categoryName),
      ]);

      if (!monthlyBudget && !weeklyBudget) {
        reply = `📊 Budget untuk kategori *${categoryName}* belum ada.`;
      } else {
        const categoryLabel =
          monthlyBudget?.categoryNames?.[0] ??
          weeklyBudget?.categoryNames?.[0] ??
          categoryName;

        const budgetLines = buildCombinedBudgetLines(monthlyBudget, weeklyBudget);

        reply = [
          "📊 *Info Budget*",
          `Kategori: ${categoryLabel}`,
          "",
          ...budgetLines,
        ].join("\n");
      }
    } else if (isWishlistCommand(normalized)) {
      console.log("[ROUTE MATCH]", { route: "wishlist", normalized, isGroup, contextKey });
      const wishlistRes = await handleWishlistCommand(userId, contextKey, message, normalized);
      reply = wishlistRes.reply;
      parsedLog = wishlistRes.parsedLog;
    } else if (/^edit\s+(kategori|akun|judul|title)\s+\d+\s+.+$/i.test(message.trim())) {
      console.log("[EDIT HISTORY FIELD COMMAND DETECTED]", {
        message,
      });
      const editResult = await handleEditTransaction(userId, contextKey, message);
      reply = editResult.reply;
      parsedLog = editResult.parsedLog;
    } else if (/^edit\s+(\d+)\s+(.+)$/i.test(message.trim())) {
      console.log("[EDIT COMMAND DETECTED]", {
        message,
      });
      const editResult = await handleEditTransaction(userId, contextKey, message);
      reply = editResult.reply;
      parsedLog = editResult.parsedLog;
    } else if (AI_SUGGESTION_COMMANDS.has(normalized)) {
      console.log("[ROUTE MATCH]", { route: "ai_suggestion", normalized, isGroup, contextKey });
      console.log("[AI SESSION KEY]", { contextKey, isGroup, chatTarget });
      const suggestions = await getRandomAISuggestions(userId, 10);
      reply = buildAISuggestionMessage(suggestions);
      parsedLog = isGroup
        ? { command: "ai_suggestion", context: "group", chatTarget, participant, sessionId: crypto.randomUUID(), suggestions, active: true }
        : { command: "ai_suggestion", context: "personal", sessionId: crypto.randomUUID(), suggestions, active: true };
    } else if (parseHistoryNavigationCommand(normalized)?.shortcut && await getLastHistoryLog(userId, contextKey)) {
      const historyNav = parseHistoryNavigationCommand(normalized)!;
      const navResult = await handleHistoryNavigationCommand(userId, contextKey, historyNav);
      reply = navResult.reply;
      parsedLog = navResult.parsedLog;
    } else if (detectSmartSearchIntent(normalized)) {
      // Pertanyaan data dijawab AI query dinamis (spec tervalidasi ->
      // query read-only -> jawaban), bukan preset Smart Search per jenis
      // pertanyaan. Smart Search lama hanya fallback bila AI tidak bisa.
      const { data: aiAccountRows, error: aiAccountError } = await getAccountsBaseQuery(userId, "id,name,type");
      if (aiAccountError) throw aiAccountError;
      const unknown = await handleUnknownMessage(userId, message, (aiAccountRows ?? []) as Array<{ id: string; name: string; type: string }>, contextKey);
      if (unknown.parsedLog.answered === true || unknown.parsedLog.querySource === "conversation_context_fallback" || unknown.parsedLog.command === "ai_followup_no_context") {
        // Fallback konteks percakapan lebih nyambung daripada Smart Search
        // untuk pertanyaan lanjutan saat AI kena limit.
        reply = unknown.reply;
        parsedLog = unknown.parsedLog;
      } else {
        const smartSearch = await handleSmartSearch(userId, normalized);
        if (smartSearch) {
          reply = smartSearch.reply;
          parsedLog = smartSearch.parsedLog;
        } else {
          reply = unknown.reply;
          parsedLog = unknown.parsedLog;
        }
      }
    } else if (normalized.startsWith("edit akun")) {
      const editResult = await handleEditLastTransactionAccount(userId, normalized);
      reply = editResult.reply;
      parsedLog = editResult.parsedLog;
    } else if (
      normalized === "hutang" ||
      normalized === "piutang" ||
      normalized.startsWith("tambah hutang") ||
      normalized.startsWith("tambah piutang") ||
      normalized.startsWith("bayar hutang") ||
      normalized.startsWith("bayar piutang") ||
      /^edit\s+hutang\s+\d+\s+.+$/.test(normalized) ||
      /^hapus\s+hutang\s+\d+$/.test(normalized)
    ) {
      const debtRes = await handleDebtCommand(userId, message, normalized);
      reply = debtRes.reply;
      parsedLog = debtRes.parsedLog;
    } else if (normalized.startsWith("ai ")) {
      const question = message.trim().replace(/^ai\s+/i, "").trim();
      const { data: aiAccountRows, error: aiAccountError } = await getAccountsBaseQuery(userId, "id,name,type");
      if (aiAccountError) throw aiAccountError;
      const unknown = await handleUnknownMessage(userId, question, (aiAccountRows ?? []) as Array<{ id: string; name: string; type: string }>, contextKey);
      reply = unknown.reply;
      parsedLog = unknown.parsedLog;
    } else if (normalized === "minggu ini") {
      const weekRange = getWeekRangeJakarta();
      const summary = await getTransactionSummaryByRange(userId, weekRange.start, weekRange.end);
      reply = buildQuickStatsReply("weekly", summary, [], weekRange.daysPassed);
      parsedLog = { command: "quick_stats", type: "weekly" };
    } else if (normalized === "bulan ini") {
      const monthRange = getMonthRangeJakarta();
      const summary = await getTransactionSummaryByRange(userId, monthRange.start, monthRange.end);
      reply = buildQuickStatsReply("monthly", summary, [], monthRange.daysPassed);
      parsedLog = { command: "quick_stats", type: "monthly" };
    } else if (normalized === "top kategori") {
      const monthRange = getMonthRangeJakarta();
      const topCategories = await getTopExpenseCategoriesByRange(userId, monthRange.start, monthRange.end, 5);
      reply = buildQuickStatsReply("top_category", null, topCategories);
      parsedLog = { command: "quick_stats", type: "top_category" };
    } else if (normalized === "cashflow") {
      const currentRange = getMonthRangeJakarta();
      const previousRange = getPreviousMonthRangeJakarta();
      const current = await getTransactionSummaryByRange(userId, currentRange.start, currentRange.end);
      const previous = await getTransactionSummaryByRange(userId, previousRange.start, previousRange.end);
      reply = buildCashflowReply(current, previous);
      parsedLog = { command: "quick_stats", type: "cashflow" };
    } else if (normalized.startsWith("riwayat")) {
      reply = "⚠️ Command sudah diganti.\n\nGunakan:\nhistory";
    } else if (normalized.startsWith("history")) {
      console.log("[HISTORY COMMAND]", { normalized, userId, sender: contextKey });
      const rawInput = normalized.replace(/^history\s*/, "").trim();
      const parsedMonthPeriod = parseHistoryMonthPeriod(rawInput);
      const parsedNaturalRange = parseNaturalDateRange(rawInput);
      const parsedRange = parsedMonthPeriod ?? normalizeHistorySpecificDateRange(rawInput, parsedNaturalRange);
      const dateRange = parsedRange;
      const entityQuery = parsedRange.remainingText;
      const entity = await detectHistoryEntity(userId, entityQuery);
      const entityType = entity.entityType;
      const entityName = entity.entityName;
      const hasDateFilter = Boolean(dateRange.startDate && dateRange.endDate);
      const titleKeyword = entityQuery && !entityType ? entityQuery : "";
      const filterType = entityType ?? (titleKeyword ? "title" : hasDateFilter ? "date" : "all");
      const page = 1;
      const pageSize = 10;
      const historyQuery: HistoryQuery = {
        filterType,
        filterValue: entityName ?? (titleKeyword || null),
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        periodLabel: parsedMonthPeriod?.label ?? null,
        page,
        pageSize,
        entityType,
        entityName,
        categoryId: entity.categoryId ?? null,
        accountId: entity.accountId ?? null,
      };
      if (parsedMonthPeriod && entityType === "category" && entityName) {
        console.log("[HISTORY CATEGORY MONTH]", {
          categoryName: entityName,
          startDate: parsedMonthPeriod.startDate,
          endDate: parsedMonthPeriod.endDate,
        });
      }
      console.log("[DATE RANGE PARSER]", { rawInput, startDate: dateRange.startDate, endDate: dateRange.endDate, entityType, entityName });
      console.log("[HISTORY DETECTION]", {
        rawInput,
        entityType,
        entityName,
        filterType,
      });
      console.log("[HISTORY FILTER]", {
        rawInput,
        entityType,
        entityName,
        filterType,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        hasDateFilter,
      });
      const historyResult = await buildHistoryPageReply(userId, historyQuery, page, pageSize);
      reply = historyResult.reply;
      parsedLog = historyResult.parsedLog;
    } else if (
      normalized === "kategori" ||
      normalized === "list kategori" ||
      normalized.startsWith("tambah kategori ") ||
      (normalized.startsWith("edit kategori ") && !/^edit kategori \d+\s+.+$/i.test(normalized)) ||
      normalized.startsWith("hapus kategori ") ||
      normalized.startsWith("kategori tambah ") ||
      normalized.startsWith("kategori edit ") ||
      normalized.startsWith("kategori hapus ")
    ) {
      const categoryRes = await handleCategoryCrud(userId, message, normalized);
      reply = categoryRes.reply;
      parsedLog = categoryRes.parsedLog;
    } else if (normalized === "akun") {
      const { data, error } = await supabase.from("accounts").select("name,type").eq("user_id", userId).order("name");
      if (error) throw error;
      const lines = (data ?? []).map((a: Record<string, JsonValue>, i: number) => `${i + 1}. ${String(a.name)} — ${String(a.type)}`);
      reply = `🏦 *Daftar Akun*\n\n${line()}\n${lines.length > 0 ? lines.join("\n") : `${infoTitle("Data Kosong")}\n\nBelum ada akun.`}`;
    } else {
      const transfer = parseTransferMessage(normalized);
      const singleRecording = transfer ? null : await handleSingleRecording(userId, normalized);
      if (transfer) {
        parsedLog = { command: "tf", amount: transfer.amount, from: transfer.fromAccountName, to: transfer.toAccountName };

        const fromAccount = await findAccount(userId, transfer.fromAccountName);
        const toAccount = await findAccount(userId, transfer.toAccountName);
        if (!fromAccount || !toAccount) {
          reply = "❌ Akun transfer tidak ditemukan.";
        } else {
          const { data: transferTx, error } = await supabase.from("transactions").insert({
            user_id: userId,
            date: getTodayJakarta(),
            type: "transfer",
            account_id: fromAccount.id,
            to_account_id: toAccount.id,
            amount: transfer.amount,
            title: `Transfer ${fromAccount.name} ke ${toAccount.name}`,
            notes: `WhatsApp: ${message}`,
          }).select("id").single();
          if (error) throw error;

          parsedLog = buildLastTransactionLog({ transactionId: String(transferTx.id), categoryId: null, categoryName: null, accountId: fromAccount.id, accountName: fromAccount.name, title: `Transfer ${fromAccount.name} ke ${toAccount.name}`, amount: transfer.amount, date: getTodayJakarta() });
          const balanceSection = "";
          reply = await buildTransactionSuccessMessage({ userId,
            type: "transfer",
            amount: transfer.amount,
            accountName: fromAccount.name,
            toAccountName: toAccount.name,
            date: getTodayJakarta(),
            balanceSection,
          });
        }
      } else if (singleRecording) {
        reply = singleRecording.reply;
        parsedLog = singleRecording.parsedLog;
      } else {
        const { data: parserAccountRows, error: parserAccountError } = await getAccountsBaseQuery(userId, "id,name,type");
        if (parserAccountError) throw parserAccountError;
        const parserAccounts = (parserAccountRows ?? []) as Array<{ id: string; name: string; type: string }>;
        const tx = parseTransactionMessage(normalized, parserAccounts);
        if (tx && "error" in tx) {
          reply = ["⚠️ Format tanggal tidak valid.", "", "Gunakan format:", "31/05"].join("\n");
        } else if (tx && !("error" in tx)) {
          parsedLog = { command: "transaction", category: tx.categoryName, account: tx.accountName, amount: tx.amount, title: tx.title };
          const category = await findCategory(userId, tx.categoryName);
          const account = tx.accountName ? await findAccount(userId, tx.accountName) : null;

          if (!category) {
            const smartTx = parseSmartTransactionMessage(normalized);
            if (smartTx && !("error" in smartTx)) {
              const explicitCategoryPrefix = findExplicitCategoryPrefix({ text: normalized, categories: await getUserCategories(userId) });
              console.log("[EXPLICIT CATEGORY PREFIX]", {
                input: normalized,
                matchedCategory: explicitCategoryPrefix?.category.name,
                matchedText: explicitCategoryPrefix?.matchedText,
                remainingText: explicitCategoryPrefix?.remainingText,
              });
              const explicitCategory = explicitCategoryPrefix?.category ?? null;
              const keywordCategory = explicitCategory ? null : await findCategoryByKeyword(userId, smartTx.title);
              const smartCategory = explicitCategory ?? keywordCategory ?? await findCategoryByTransactionHistory(userId, smartTx.title);
              const finalSmartTitle = explicitCategoryPrefix
                ? cleanTransactionTitle(explicitCategoryPrefix.remainingText, smartTx.accountName ? [smartTx.accountName] : [])
                : smartCategory
                ? cleanTransactionTitleWithCategoryPrefix(smartTx.originalTitle, smartTx.accountName ? [smartTx.accountName] : [], smartCategory.name)
                : smartTx.title;
              const smartAccountPrediction = smartTx.accountName
                ? null
                : await predictAccountForTransaction(userId, finalSmartTitle, smartCategory?.id ?? null, null);
              const smartAccount = smartTx.accountName
                ? await findAccount(userId, smartTx.accountName)
                : smartAccountPrediction?.account ?? null;
              if (smartTx.accountName && !smartAccount) {
                reply = ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${smartTx.accountName}*`, "", "Ketik *akun* untuk melihat daftar."].join("\n");
              } else if (!smartAccount) {
                {
                  const pending = await createPendingTransactionResponse(userId, {
                    title: finalSmartTitle,
                    amount: smartTx.amount,
                    date: smartTx.date,
                    rawText: message,
                    categoryId: smartCategory?.id ?? null,
                    categoryName: smartCategory?.name ?? null,
                    accountId: null,
                    accountName: null,
                  });
                  reply = pending.reply;
                  parsedLog = pending.parsedLog;
                }
              } else {
                if (!smartCategory) {
                  const pending = await createPendingTransactionResponse(userId, {
                    title: finalSmartTitle,
                    amount: smartTx.amount,
                    date: smartTx.date,
                    rawText: message,
                    categoryId: null,
                    categoryName: null,
                    accountId: smartAccount.id,
                    accountName: smartAccount.name,
                  });
                  reply = pending.reply;
                  parsedLog = pending.parsedLog;
                } else {
                  const smartType = smartCategory.type === "income" ? "income" : "expense";
                  const { data: insertedTx, error } = await supabase.from("transactions").insert({ user_id: userId, date: smartTx.date, type: smartType, category_id: smartCategory.id, account_id: smartAccount.id, amount: smartTx.amount, title: finalSmartTitle, notes: `WhatsApp: ${message}` }).select("id").single();
                  if (error) throw error;
                  parsedLog = buildLastTransactionLog({ transactionId: String(insertedTx.id), categoryId: smartCategory.id, categoryName: smartCategory.name, accountId: smartAccount.id, accountName: smartAccount.name, title: finalSmartTitle, amount: smartTx.amount, date: smartTx.date });
                  if (smartAccountPrediction) parsedLog.autoAccountReason = smartAccountPrediction.reason;
                  const balanceSection = "";
  const budgetSection = null;
                  const warnings = smartType === "expense" ? await buildSmartWarnings({ userId, date: smartTx.date, amount: smartTx.amount, categoryName: smartCategory.name }).catch(() => []) : [];
                  if (smartType === "expense") console.log("[SMART WARNING]", { warnings, transactionAmount: smartTx.amount, categoryName: smartCategory.name });
                  reply = await buildTransactionSuccessMessage({ userId,
                    type: smartType,
                    categoryName: smartCategory.name,
                    title: finalSmartTitle,
                    amount: smartTx.amount,
                    accountName: smartAccount.name,
                    date: smartTx.date,
                    balanceSection,
                    budgetSection: smartType === "expense" ? budgetSection : null,
                    warnings,
                    quickCorrectionSection: buildQuickFixLines(smartAccount.name),
                  });
                }
              }
            } else {
              reply = ["❌ *Kategori Tidak Ditemukan*", "", "Kategori:", `*${tx.categoryName}*`, "", "Ketik *kategori* untuk melihat daftar."].join("\n");
            }
          } else if (tx.explicitAccountName) {
            reply = ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${tx.explicitAccountName}*`, "", "Ketik *akun* untuk melihat daftar."].join("\n");
          } else if (!account) {
            const predictedAccount = await predictAccountForTransaction(userId, tx.title, category.id, category.type === "income" ? "income" : "expense");
            if (!predictedAccount?.account) {
              const pending = await createPendingTransactionResponse(userId, {
                title: tx.title,
                amount: tx.amount,
                date: tx.date,
                rawText: message,
                categoryId: category.id,
                categoryName: category.name,
                accountId: null,
                accountName: null,
              });
              reply = pending.reply;
              parsedLog = pending.parsedLog;
            } else {
              const selectedAccount = predictedAccount.account;
              const type = category.type === "income" ? "income" : "expense";
              const { data: insertedTx, error } = await supabase.from("transactions").insert({ user_id: userId, date: tx.date, type, category_id: category.id, account_id: selectedAccount.id, amount: tx.amount, title: tx.title, notes: `WhatsApp: ${message}` }).select("id").single();
              if (error) throw error;
              parsedLog = buildLastTransactionLog({ transactionId: String(insertedTx.id), categoryId: category.id, categoryName: category.name, accountId: selectedAccount.id, accountName: selectedAccount.name, title: tx.title, amount: tx.amount, date: tx.date });
              parsedLog.autoAccountReason = predictedAccount.reason;
              const balanceSection = "";
  const budgetSection = null;
              const warnings = type === "expense" ? await buildSmartWarnings({ userId, date: tx.date, amount: tx.amount, categoryName: category.name }).catch(() => []) : [];
              if (type === "expense") console.log("[SMART WARNING]", { warnings, transactionAmount: tx.amount, categoryName: category.name });
              reply = await buildTransactionSuccessMessage({ userId, type, categoryName: category.name, title: tx.title, amount: tx.amount, accountName: selectedAccount.name, date: tx.date, balanceSection, budgetSection: type === "expense" ? budgetSection : null, warnings, quickCorrectionSection: buildQuickFixLines(selectedAccount.name) });
            }
          } else {
            const type = category.type === "income" ? "income" : "expense";

            const { data: insertedTx, error } = await supabase.from("transactions").insert({
              user_id: userId,
              date: tx.date,
              type,
              category_id: category.id,
              account_id: account.id,
              amount: tx.amount,
              title: tx.title,
              notes: `WhatsApp: ${message}`,
            }).select("id").single();
            if (error) throw error;
            parsedLog = buildLastTransactionLog({ transactionId: String(insertedTx.id), categoryId: category.id, categoryName: category.name, accountId: account.id, accountName: account.name, title: tx.title, amount: tx.amount, date: tx.date });

            const balanceSection = "";
  const budgetSection = null;
            const warnings = type === "expense" ? await buildSmartWarnings({ userId, date: tx.date, amount: tx.amount, categoryName: category.name }).catch(() => []) : [];
            if (type === "expense") console.log("[SMART WARNING]", { warnings, transactionAmount: tx.amount, categoryName: category.name });
            reply = await buildTransactionSuccessMessage({ userId,
              type,
              categoryName: category.name,
              title: tx.title,
              amount: tx.amount,
              accountName: account.name,
              date: tx.date,
              balanceSection,
              budgetSection: type === "expense" ? budgetSection : null,
              warnings,
              quickCorrectionSection: buildQuickFixLines(account.name),
            });
          }
        } else {
          const smartTx = parseSmartTransactionMessage(normalized);
          if (!smartTx) {
            const { data: accountRows, error: accountErr } = await getAccountsBaseQuery(userId, "id,name,type");
            if (accountErr) throw accountErr;
            const accounts = (accountRows ?? []) as Array<{ id: string; name: string; type: string }>;
            const naturalTx = parseNaturalTransactionMessage(normalized, accounts);
            if (!naturalTx) {
              const unknown = await handleUnknownMessage(userId, message, accounts, contextKey);
              reply = unknown.reply;
              parsedLog = unknown.parsedLog;
            } else if ("error" in naturalTx) {
              reply = ["⚠️ Format tanggal tidak valid.", "", "Gunakan format:", "31/05"].join("\n");
            } else {
              const explicitCategoryPrefix = findExplicitCategoryPrefix({ text: normalized, categories: await getUserCategories(userId) });
              console.log("[EXPLICIT CATEGORY PREFIX]", {
                input: normalized,
                matchedCategory: explicitCategoryPrefix?.category.name,
                matchedText: explicitCategoryPrefix?.matchedText,
                remainingText: explicitCategoryPrefix?.remainingText,
              });
              const explicitCategory = explicitCategoryPrefix?.category ?? null;
              const keywordCategory = explicitCategory ? null : await findCategoryByKeyword(userId, naturalTx.title);
              const category = explicitCategory ?? keywordCategory ?? await findCategoryByTransactionHistory(userId, naturalTx.title);
              if (!category) {
                parsedLog = { command: "natural_transaction_failed", reason: "category_not_found", title: naturalTx.title, amount: naturalTx.amount, accountName: naturalTx.accountName };
                {
                  const pendingAccount = naturalTx.accountName
                    ? accounts.find((a) => a.name.toLowerCase() === naturalTx.accountName!.toLowerCase()) ?? null
                    : null;
                  const pending = await createPendingTransactionResponse(userId, {
                    title: naturalTx.title,
                    amount: naturalTx.amount,
                    date: naturalTx.date,
                    rawText: message,
                    categoryId: null,
                    categoryName: null,
                    accountId: pendingAccount?.id ?? null,
                    accountName: pendingAccount?.name ?? naturalTx.accountName,
                  });
                  reply = pending.reply;
                  parsedLog = pending.parsedLog;
                }
              } else {
                const finalType = naturalTx.type === "income" ? "income" : "expense";
                if (category.type !== finalType) {
                  const forcedCategory = await supabase
                    .from("categories")
                    .select("id,name,type")
                    .eq("user_id", userId)
                    .eq("type", finalType)
                    .order("name")
                    .limit(1)
                    .maybeSingle();
                  if (forcedCategory.error) throw forcedCategory.error;
                  if (forcedCategory.data) {
                    category.id = forcedCategory.data.id;
                    category.name = forcedCategory.data.name;
                    category.type = forcedCategory.data.type;
                  }
                }
                const finalNaturalTitle = explicitCategoryPrefix
                  ? cleanTransactionTitle(explicitCategoryPrefix.remainingText, accounts.map((a) => a.name))
                  : cleanTransactionTitleWithCategoryPrefix(naturalTx.originalTitle, accounts.map((a) => a.name), category.name);
                const naturalAccountPrediction = naturalTx.accountName
                  ? null
                  : await predictAccountForTransaction(userId, finalNaturalTitle, category.id, finalType);
                const account = naturalTx.accountName
                  ? accounts.find((a) => a.name.toLowerCase() === naturalTx.accountName!.toLowerCase()) ?? null
                  : naturalAccountPrediction?.account ?? null;
                if (naturalTx.accountName && !account) {
                  reply = ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${naturalTx.accountName}*`, "", "Ketik *akun* untuk melihat daftar."].join("\n");
                } else if (!account) {
                  const pending = await createPendingTransactionResponse(userId, {
                    title: finalNaturalTitle,
                    amount: naturalTx.amount,
                    date: naturalTx.date,
                    rawText: message,
                    categoryId: category.id,
                    categoryName: category.name,
                    accountId: null,
                    accountName: null,
                  });
                  reply = pending.reply;
                  parsedLog = pending.parsedLog;
                } else {
                  const { data: insertedTx, error } = await supabase.from("transactions").insert({
                    user_id: userId,
                    date: naturalTx.date,
                    type: finalType,
                    category_id: category.id,
                    account_id: account.id,
                    amount: naturalTx.amount,
                    title: finalNaturalTitle,
                    notes: `WhatsApp natural: ${message}`,
                  }).select("id").single();
                  if (error) throw error;
                  parsedLog = buildLastTransactionLog({ transactionId: String(insertedTx.id), categoryId: category.id, categoryName: category.name, accountId: account.id, accountName: account.name, title: finalNaturalTitle, amount: naturalTx.amount, date: naturalTx.date });
                  if (naturalAccountPrediction) parsedLog.autoAccountReason = naturalAccountPrediction.reason;
                  const balanceSection = "";
  const budgetSection = null;
                  const warnings = finalType === "expense" ? await buildSmartWarnings({ userId, date: naturalTx.date, amount: naturalTx.amount, categoryName: category.name }).catch(() => []) : [];
                  if (finalType === "expense") console.log("[SMART WARNING]", { warnings, transactionAmount: naturalTx.amount, categoryName: category.name });
                  reply = await buildTransactionSuccessMessage({ userId,
                    type: finalType,
                    categoryName: category.name,
                    title: finalNaturalTitle,
                    amount: naturalTx.amount,
                    accountName: account.name,
                    date: naturalTx.date,
                    balanceSection,
                    budgetSection: finalType === "expense" ? budgetSection : null,
                    warnings,
                    quickCorrectionSection: buildQuickFixLines(account.name),
                  });
                }
              }
            }
          } else if ("error" in smartTx) {
            reply = ["⚠️ Format tanggal tidak valid.", "", "Gunakan format:", "31/05"].join("\n");
          } else {
            const explicitCategoryPrefix = findExplicitCategoryPrefix({ text: normalized, categories: await getUserCategories(userId) });
            console.log("[EXPLICIT CATEGORY PREFIX]", {
              input: normalized,
              matchedCategory: explicitCategoryPrefix?.category.name,
              matchedText: explicitCategoryPrefix?.matchedText,
              remainingText: explicitCategoryPrefix?.remainingText,
            });
            const explicitCategory = explicitCategoryPrefix?.category ?? null;
            const keywordCategory = explicitCategory ? null : await findCategoryByKeyword(userId, smartTx.title);
            const category = explicitCategory ?? keywordCategory ?? await findCategoryByTransactionHistory(userId, smartTx.title);
            const finalSmartTitle = explicitCategoryPrefix
              ? cleanTransactionTitle(explicitCategoryPrefix.remainingText, smartTx.accountName ? [smartTx.accountName] : [])
              : category
              ? cleanTransactionTitleWithCategoryPrefix(smartTx.originalTitle, smartTx.accountName ? [smartTx.accountName] : [], category.name)
              : smartTx.title;
            const smartAccountPrediction = smartTx.accountName
              ? null
              : await predictAccountForTransaction(userId, finalSmartTitle, category?.id ?? null, null);
            const account = smartTx.accountName
              ? await findAccount(userId, smartTx.accountName)
              : smartAccountPrediction?.account ?? null;
            if (smartTx.accountName && !account) {
              reply = ["❌ *Akun Tidak Ditemukan*", "", "Akun:", `*${smartTx.accountName}*`, "", "Ketik *akun* untuk melihat daftar."].join("\n");
            } else if (!account) {
              const pending = await createPendingTransactionResponse(userId, {
                title: finalSmartTitle,
                amount: smartTx.amount,
                date: smartTx.date,
                rawText: message,
                categoryId: category?.id ?? null,
                categoryName: category?.name ?? null,
                accountId: null,
                accountName: null,
              });
              reply = pending.reply;
              parsedLog = pending.parsedLog;
            } else {
              if (!category) {
                const pending = await createPendingTransactionResponse(userId, {
                  title: finalSmartTitle,
                  amount: smartTx.amount,
                  date: smartTx.date,
                  rawText: message,
                  categoryId: null,
                  categoryName: null,
                  accountId: account.id,
                  accountName: account.name,
                });
                reply = pending.reply;
                parsedLog = pending.parsedLog;
              } else {
                const type = category.type === "income" ? "income" : "expense";
                const { data: insertedTx, error } = await supabase.from("transactions").insert({ user_id: userId, date: smartTx.date, type, category_id: category.id, account_id: account.id, amount: smartTx.amount, title: finalSmartTitle, notes: `WhatsApp: ${message}` }).select("id").single();
                if (error) throw error;
                parsedLog = buildLastTransactionLog({ transactionId: String(insertedTx.id), categoryId: category.id, categoryName: category.name, accountId: account.id, accountName: account.name, title: finalSmartTitle, amount: smartTx.amount, date: smartTx.date });
                if (smartAccountPrediction) parsedLog.autoAccountReason = smartAccountPrediction.reason;
                const balanceSection = "";
  const budgetSection = null;
                const warnings = type === "expense" ? await buildSmartWarnings({ userId, date: smartTx.date, amount: smartTx.amount, categoryName: category.name }).catch(() => []) : [];
                if (type === "expense") console.log("[SMART WARNING]", { warnings, transactionAmount: smartTx.amount, categoryName: category.name });
                reply = await buildTransactionSuccessMessage({ userId,
                  type,
                  categoryName: category.name,
                  title: finalSmartTitle,
                  amount: smartTx.amount,
                  accountName: account.name,
                  date: smartTx.date,
                  balanceSection,
                  budgetSection: type === "expense" ? budgetSection : null,
                  warnings,
                  quickCorrectionSection: buildQuickFixLines(account.name),
                });
              }
            }
          }
        }
      }
    }

    // Setiap pesan harus mendapat balasan: jalur mana pun yang berakhir
    // tanpa reply diganti fallback jujur + petunjuk menu, bukan diam.
    if (!reply.trim()) {
      reply = [
        "🤖 Maaf, saya belum bisa menjawab pesan itu sekarang.",
        "",
        "Ketik *menu* untuk bantuan, atau *ai* untuk contoh pertanyaan.",
      ].join("\n");
      parsedLog = { ...parsedLog, command: "empty_reply_fallback" };
    }

    await logMessage({ wa_message_id: waMessageId, phone: contextKey, user_id: userId, raw_text: message, parsed: parsedLog, status: "success", error_message: null });
    const { error: saveError } = await supabase.from("whatsapp_inbound_requests").update({ state: "ready", reply, parsed: parsedLog, updated_at: new Date().toISOString() }).eq("id", requestId).eq("state", "processing");
    if (saveError) throw saveError;
    responseSaved = true;
    const replyTarget = chatTarget || sender;
    if (isGroup) {
      console.log("[GROUP REPLY FLOW]", {
        groupTarget: chatTarget,
        participant,
        sender,
      });
    }
    const parsedLid = extractLid(body);
    const sent = await deliverReply({
      target: replyTarget,
      message: reply,
      memberlid: body.memberlid ?? body.data?.memberlid ?? parsedLid,
      senderlid: body.senderlid ?? body.data?.senderlid ?? parsedLid,
    });
    if (sent) {
      const { error } = await supabase.from("whatsapp_inbound_requests").update({ state: "delivered", updated_at: new Date().toISOString() }).eq("id", requestId).eq("state", "ready");
      if (error) throw error;
    }
    return json({ ok: sent, handled: true, deliveryPending: !sent, ...(verifiedGateway && gatewayReply ? { reply: gatewayReply } : {}) }, sent ? 200 : 503);

  } catch (error) {
    console.error("[FONNTE FATAL ERROR]", error);
    if (requestId && !responseSaved) {
      await supabase.from("whatsapp_inbound_requests").update({ state: "review", updated_at: new Date().toISOString() }).eq("id", requestId).eq("state", "processing");
    }

    if (sender && canReplyOnError && !responseSaved) {
      try {
        const errorMessage = error instanceof Error ? error.message : String(error ?? "");
        if (errorMessage.includes("RPC_BALANCE_FAILED")) await deliverReply({ target: chatTarget || sender, message: "⚠️ Gagal mengambil saldo realtime." });
        else await deliverReply({ target: chatTarget || sender, message: requestId ? "⚠️ Status pemrosesan perlu diperiksa. Jangan kirim ulang transaksi; cek history atau hubungi admin." : "❌ Sistem belum dapat memproses pesan. Tidak ada perubahan yang dilakukan." });
      } catch (_e) {
      }
    }

    try {
      if (waMessageId || sender || message) {
        await logMessage({
          wa_message_id: waMessageId || `${sender}-${message || "empty"}-${Date.now()}`,
          phone: (sender && chatTarget && /@g\.us$/i.test(chatTarget) ? `${sender}|${chatTarget}` : sender) || "",
          user_id: userId,
          raw_text: message || "",
          parsed: { fallback: true },
          status: "failed",
          error_message: String(error),
        });
      }
    } catch (_logError) {
    }

    if (verifiedGateway && gatewayReply) {
      return json({ ok: true, handled: true, reply: gatewayReply });
    }
    return json({ ok: false, handled: true, reason: requestId ? "manual_review_required" : "processing_failed" }, 503);
  }
});
