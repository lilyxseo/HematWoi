import { db, reset, failOnce } from './fake-supabase.ts';
import { detailedReceipt, parseHistoryDeleteCommand, parseAdjustCommand, correctCommandTypo, matchUniqueName } from '../../supabase/functions/fonnte-webhook-v2/recording.ts';
let handler: (request: Request) => Promise<Response>;
const originalServe = Deno.serve;
Deno.serve = ((fn: typeof handler) => { handler = fn; return {}; }) as typeof Deno.serve;
Deno.env.set('SUPABASE_URL', 'http://localhost');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'test-only');
Deno.env.set('FONNTE_TOKEN', 'test-only');
await import('../../supabase/functions/fonnte-webhook-v2/index.ts');
Deno.serve = originalServe;
const originalFetch = globalThis.fetch;
let deliveryOK = true;
let replies: string[] = [];
const GATEWAY_URL = 'https://gateway.example.test/api/wa-gateway/send';
let gatewayOK = true;
let gatewayCalls: Array<{ to: string; message: string; auth: string | null }> = [];
let aiCalls: Array<{ question: string; context: string }> = [];
let aiOK = true;
let aiSpecAnswer: string | null = null;
let aiAnswerText = '🤖 *AI HematWoi*\n\nPengeluaranmu bulan ini masih aman.';
let aiMetaSpec: Record<string, unknown> | null = null;
let aiMetaAnswer: Record<string, unknown> | null = null;
Deno.env.set('HEMATWOI_AI_WEBHOOK_URL', 'https://n8n.example.test/webhook/hematwoi-ai');
Deno.env.set('HEMATWOI_AI_SHARED_SECRET', 'test-only-secret');
globalThis.fetch = ((url: string | URL | Request, init?: RequestInit) => {
  if (String(url) === 'https://n8n.example.test/webhook/hematwoi-ai') {
    aiCalls.push(JSON.parse(String(init?.body)));
    if (!aiOK) return Promise.resolve(new Response('down', { status: 502 }));
    const body = JSON.parse(String(init?.body));
    if (String(body.question).startsWith('[QUERY_SPEC]')) {
      return Promise.resolve(Response.json({ answer: aiSpecAnswer ?? '{"source":"none"}', ...(aiMetaSpec ?? {}) }));
    }
    return Promise.resolve(Response.json({ answer: aiAnswerText, ...(aiMetaAnswer ?? {}) }));
  }
  if (String(url) === 'https://s.bydrz.app/api/wa-gateway/verify-signature') {
    // Mock dashboard pemegang secret: verifikasi HMAC asli.
    const body = JSON.parse(String(init?.body));
    return (async () => {
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('test-webhook-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${body.t}.${body.rawBody}`));
      const hex = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
      const ok = hex === body.signature && Math.abs(Math.floor(Date.now() / 1000) - Number(body.t)) <= 300;
      return Response.json({ ok }, { status: ok ? 200 : 401 });
    })();
  }
  if (String(url) === GATEWAY_URL) {
    const body = JSON.parse(String(init?.body));
    gatewayCalls.push({ to: body.to, message: body.message, auth: new Headers(init?.headers).get('authorization') });
    return Promise.resolve(gatewayOK ? Response.json({ ok: true }) : Response.json({ ok: false, error: 'gateway_not_connected' }, { status: 409 }));
  }
  if (String(url) !== 'https://api.fonnte.com/send') throw new Error('Unexpected network destination');
  replies.push(String((init?.body as FormData).get('message')));
  return Promise.resolve(Response.json({ status: deliveryOK }));
}) as typeof fetch;
let sequence = 0;
function setup() { reset(); deliveryOK = true; replies = []; gatewayOK = true; gatewayCalls = []; for (const key of ['WA_SEND_PROVIDER', 'WA_GATEWAY_SEND_URL', 'WA_GATEWAY_SEND_TOKEN', 'BYDRZ_WA_WEBHOOK_SECRET']) Deno.env.delete(key); aiCalls = []; aiOK = true; aiSpecAnswer = null; aiMetaSpec = null; aiMetaAnswer = null; aiAnswerText = '🤖 *AI HematWoi*\n\nPengeluaranmu bulan ini masih aman.'; }
async function send(message: string, id: string | undefined = `test-${sequence++}`, extra = {}) {
  return await handler(new Request('http://localhost/webhook', { method: 'POST', body: JSON.stringify({ sender: '628123456789', message, id, ...extra }) }));
}
async function sendRaw(body: Record<string, unknown>, headers: Record<string, string> = {}) {
  return await handler(new Request('http://localhost/webhook', { method: 'POST', headers, body: JSON.stringify(body) }));
}
async function gatewayHeaders(payload: Record<string, unknown>) {
  const rawBody = JSON.stringify(payload);
  const t = Math.floor(Date.now() / 1000);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('test-webhook-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${rawBody}`));
  const hex = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
  return { 'x-bydrz-wa-signature': `t=${t},v1=${hex}` };
}
function useGatewayProvider() {
  Deno.env.set('WA_SEND_PROVIDER', 'gateway');
  Deno.env.set('WA_GATEWAY_SEND_URL', GATEWAY_URL);
  Deno.env.set('WA_GATEWAY_SEND_TOKEN', 'test-gateway-token');
}
function assert(value: unknown, message = 'Assertion failed'): asserts value { if (!value) throw new Error(message); }
const active = () => (db.transactions ?? []).filter(row => !row.deleted_at);
const latestReply = () => replies.at(-1) ?? '';

Deno.test('one webhook ID is applied once, including parallel deliveries', async () => {
  setup();
  await Promise.all([send('makan 25rb cash', 'same'), send('makan 25rb cash', 'same')]);
  assert(active().length === 1, 'duplicate inserted transactions');
  const result = await send('makan 25rb cash', 'same');
  assert((await result.json()).duplicate === true);
  assert(active().length === 1);
});
Deno.test('failed WhatsApp delivery replays receipt, not the transaction', async () => {
  setup(); deliveryOK = false;
  const first = await send('makan 25rb cash', 'delivery');
  assert(first.status === 503);
  assert(active().length === 1);
  assert(db.whatsapp_inbound_requests[0].state === 'ready');
  deliveryOK = true;
  await send('makan 25rb cash', 'delivery');
  assert(active().length === 1);
  assert(db.whatsapp_inbound_requests[0].state === 'delivered');
});
Deno.test('missing stable message ID cannot mutate finances', async () => {
  setup(); const result = await send('makan 25rb cash', '');
  assert(result.status === 422); assert(active().length === 0);
});
Deno.test('Fonnte LID menu payload without message ID responds and deduplicates retries', async () => {
  setup();
  const payload = { choices: [], device: '628000000000', inboxid: 0, isgroup: false, mode: 'lid', senderlid: '123456789@lid', timestamp: 1793012337, type: 'text', text: 'non-button message' };
  const first = await send('menu', '', payload);
  assert(first.status === 200); assert(latestReply().includes('Pencatatan cepat'));
  assert((await (await send('menu', '', payload)).json()).duplicate === true);
});
Deno.test('Fonnte timestamp recording payload recognizes account typo without 422', async () => {
  setup(); const payload = { device: '628000000000', inboxid: 0, mode: 'lid', timestamp: 1793007377, type: 'text', text: 'non-button message' };
  const first = await send('fm 200 seabanj', '', payload);
  assert(first.status === 200); assert(latestReply().includes('Pilih kategori'));
  assert((await (await send('fm 200 seabanj', '', payload)).json()).duplicate === true);
  await send('1'); assert(active().length === 1); assert(active()[0].account_id === 'bank-id'); assert(active()[0].amount === 200);
});
Deno.test('same text with different original timestamps remains a new transaction', async () => {
  setup();
  await send('makan 25rb cash', '', { timestamp: 1793007377 });
  await send('makan 25rb cash', '', { timestamp: '1793007378' });
  assert(active().length === 2);
});
Deno.test('invalid timestamps fail closed when no ID exists', async () => {
  for (const timestamp of [0, -1, 'invalid', true, 1.5]) {
    setup(); assert((await send('makan 25rb cash', '', {timestamp})).status === 422); assert(active().length === 0);
  }
});
Deno.test('pending category can be selected by number then saved once', async () => {
  setup(); await send('misteri 25rb cash');
  assert(active().length === 0); assert(latestReply().includes('1. Makan'));
  await send('1'); assert(active().length === 1); assert(active()[0].category_id === 'food-id');
  assert(latestReply().includes('Tercatat'));
});
Deno.test('numbered selection retains entity ID if its display name changes', async () => {
  setup(); await send('misteri 25rb cash');
  db.categories[0].name = 'Makanan';
  await send('1'); assert(active().length === 1); assert(active()[0].category_id === 'food-id');
  assert(latestReply().includes('Makanan'));
});
Deno.test('ordinary recording works in groups and other conversation undo cannot touch it', async () => {
  setup(); await send('makan 25rb cash', 'group-recording', { group: '120000000000@g.us', participant: '628123456789' });
  assert(active().length === 1);
  await send('undo'); assert(active().length === 1);
});
Deno.test('pending cancellation and expiry do not resurrect drafts', async () => {
  setup(); await send('misteri 25rb cash'); await send('batal'); await send('1');
  assert(active().length === 0);
  setup(); await send('misteri 25rb cash');
  db.whatsapp_message_logs.at(-1)!.parsed.expiresAt = Date.now() - 1;
  await send('1'); assert(active().length === 0); assert(latestReply().includes('Sesi transaksi habis'));
});
Deno.test('pending two-step flow retains its original expiry and validates choices', async () => {
  setup(); db.whatsapp_recording_preferences = [{ user_id: 'user-1', learning_enabled: false, learned_accounts: {}, default_account_id: null }];
  await send('misteri 25rb');
  const expiry = db.whatsapp_message_logs.at(-1)!.parsed.expiresAt;
  await send('99'); assert(active().length === 0); assert(latestReply().includes('tidak tersedia'));
  await send('1');
  assert(db.whatsapp_message_logs.at(-1)!.parsed.expiresAt === expiry);
  assert(latestReply().includes('Pilih akun'));
  await send('1'); assert(active().length === 1);
});
Deno.test('quick correction learns account and default/learning/reset remain controllable', async () => {
  setup(); await send('makan 25rb cash'); await send('nominal 30rb');
  assert(active()[0].amount === 30000);
  await send('ganti akun seabank'); assert(active()[0].account_id === 'bank-id');
  assert(Object.values(db.whatsapp_recording_preferences[0].learned_accounts).includes('bank-id'));
  await send('akun default seabank'); await send('belajar akun mati');
  await send('makan 20rb'); assert(active().at(-1)!.account_id === 'bank-id');
  await send('reset pembelajaran');
  assert(Object.keys(db.whatsapp_recording_preferences[0].learned_accounts).length === 0);
  await send('preferensi'); assert(latestReply().includes('Belajar akun: mati'));
});
Deno.test('undo uses this conversation receipt and never deletes older app transactions', async () => {
  setup(); db.transactions = [{ id: 'from-app', user_id: 'user-1', amount: 500000, title: 'App transaction', inserted_at: '2099-01-01' }];
  await send('undo'); assert(active().length === 1);
  await send('makan 25rb cash'); await send('undo'); await send('undo');
  assert(active().length === 1); assert(active()[0].id === 'from-app');
});
Deno.test('cancel undoes the latest bot transaction once and does not delete older records', async () => {
  setup();
  await send('makan 10rb cash'); const previous = active()[0].id;
  await send('makan 25rb cash');
  assert(latestReply().includes('• undo / cancel — batalkan transaksi terakhir'));
  await send('CANCEL', 'cancel-id');
  assert(active().length === 1 && active()[0].id === previous);
  await send('cancel', 'cancel-id');
  await send('cancel');
  assert(active().length === 1 && active()[0].id === previous);
});
Deno.test('undo and cancel discard a pending draft without touching the previous saved transaction', async () => {
  for (const command of ['undo', 'cancel']) {
    setup(); await send('makan 10rb cash'); const previous = active()[0].id;
    await send('misteri 25rb cash');
    assert(latestReply().includes('undo / cancel'));
    await send(command);
    assert(latestReply().includes('Transaksi tertunda dibatalkan'));
    await send(command);
    assert(active().length === 1 && active()[0].id === previous);
  }
});
Deno.test('cancel cannot undo a transaction from a different conversation', async () => {
  setup(); await send('makan 25rb cash');
  await send('cancel', 'group-cancel', {group:'120000000000@g.us',participant:'628123456789'});
  assert(active().length === 1);
});
Deno.test('adjust records only the difference to the target and supports cancel', async () => {
  setup(); await send('makan 25rb seabank');
  await send('adjust seabank 100rb','adjust-once');
  let adjustment = active().find(row => row.title === 'Adjuster Seabank');
  assert(adjustment?.amount === 125000 && adjustment.type === 'income');
  assert(latestReply().includes('Saldo sebelumnya:') && latestReply().includes('100.000'));
  await send('adjust seabank 100rb','adjust-once'); assert(active().length === 2);
  await send('cancel'); assert(active().length === 1);
});
Deno.test('adjust handles decreases, zero balance, and unchanged target without empty history', async () => {
  setup(); await send('adjust seabank 100rb'); await send('adjust seabank 40rb');
  assert(active().at(-1).type === 'expense' && active().at(-1).amount === 60000);
  await send('adjust seabank 0'); assert(active().at(-1).amount === 40000);
  const count = active().length;
  await send('adjust seabank 0'); assert(active().length === count); assert(latestReply().includes('Tidak ada transaksi Adjuster baru'));
});
Deno.test('adjust validates input without guessing amounts or writing to unknown accounts', async () => {
  setup();
  for (const text of ['adjust', 'adjust seabank seratus', 'adjust seabank 1OOrb', 'adjust rekeningasing 100rb']) await send(text);
  assert(active().length === 0);
  assert(parseAdjustCommand('adjust bank utama 100.000')?.target === 100000);
  assert(parseAdjustCommand('adjust seabank -1,5jt')?.target === -1500000);
  assert(parseAdjustCommand('adjust seabank 0')?.target === 0);
});
Deno.test('adjust command works in a group and menu documents the target meaning', async () => {
  setup(); await send('adjust seabank 100rb','group-adjust',{group:'120000000000@g.us',participant:'628123456789'});
  assert(active().length === 1 && active()[0].title === 'Adjuster Seabank');
  await send('menu'); assert(latestReply().includes('adjust seabank 100rb'));
});
Deno.test('history supports comma-separated numbers, deduplication and replay protection', async () => {
  setup();
  for (const amount of [10,20,30,40]) await send(`makan ${amount}rb cash`);
  await send('history'); assert(latestReply().includes('hapus 1,2,3'));
  const snapshot = db.whatsapp_message_logs.at(-1).parsed.displayedTransactions;
  const selectedIds = snapshot.filter(row => [1,2,3].includes(row.no)).map(row => row.id);
  assert(selectedIds.length === 3);
  await send('hapus 1, 2,3,2','bulk-delete');
  assert(active().length === 1 && !selectedIds.includes(active()[0].id));
  assert(latestReply().includes('3 transaksi berhasil dihapus'));
  await send('hapus 1, 2,3,2','bulk-delete'); assert(active().length === 1);
});
Deno.test('undo after history deletion cannot accidentally remove another older receipt', async () => {
  setup(); await send('makan 10rb cash'); await send('makan 20rb cash');
  const lastSaved = db.whatsapp_message_logs.at(-1).parsed.transactionId;
  await send('history');
  const snapshot = db.whatsapp_message_logs.at(-1).parsed.displayedTransactions;
  const selected = snapshot.find(row => row.id !== lastSaved);
  await send(`hapus ${selected.no}`); assert(active().length === 1);
  await send('undo'); assert(active().length === 1 && active()[0].id === lastSaved);
});
Deno.test('invalid or unknown history numbers never delete a subset', async () => {
  setup(); await send('makan 10rb cash'); await send('makan 20rb cash'); await send('history');
  for (const command of ['hapus 1,99','hapus 0,1','hapus 1,','hapus 1,a','hapus -1','hapus 1-2']) {
    await send(command); assert(active().length === 2,command);
  }
  await send('hapus 1'); assert(active().length === 1);
});
Deno.test('stale history selection refuses the whole deletion and retains the other entry', async () => {
  setup(); await send('makan 10rb cash'); await send('makan 20rb cash'); await send('history');
  const snapshot = db.whatsapp_message_logs.at(-1).parsed.displayedTransactions;
  db.transactions.find(row => row.id === snapshot[0].id).deleted_at = new Date().toISOString();
  await send('hapus 1,2'); assert(active().length === 1);
  assert(latestReply().includes('Tidak ada transaksi tambahan dihapus'));
});
Deno.test('bulk deletion requires history from the same conversation and user', async () => {
  setup(); await send('makan 10rb cash'); await send('hapus 1,2'); assert(active().length === 1);
  await send('history');
  await send('hapus 1','delete-other-chat',{group:'120000000000@g.us',participant:'628123456789'});
  assert(active().length === 1 && latestReply().includes('Belum ada history'));
});
Deno.test('history delete parser does not intercept entity deletion or bare undo alias', () => {
  for (const command of ['hapus','hapus budget 1','hapus kategori makan','hapus hutang 1','hapus wishlist 1']) assert(parseHistoryDeleteCommand(command) === null);
  const parsed = parseHistoryDeleteCommand('hapus 1,2,2');
  assert(parsed && !('error' in parsed) && parsed.numbers.join(',') === '1,2');
});
Deno.test('batch returns each line outcome and duplicate delivery does not repeat valid lines', async () => {
  setup(); const text = 'makan 25rb cash\nmakan 30rb seabank\ntidak valid';
  await send(text, 'batch'); assert(active().length === 2);
  assert(latestReply().includes('2/3')); assert(latestReply().includes('3. ❌'));
  await send(text, 'batch'); assert(active().length === 2);
  await send('nominal 35rb'); assert(active().filter(row => row.amount === 35000).length === 1);
});
Deno.test('typos work without guessing ambiguous names, amounts, or destructive commands', async () => {
  assert(correctCommandTypo('sldo') === 'saldo');
  assert(correctCommandTypo('nomnal 25rb') === 'nominal 25rb');
  assert(correctCommandTypo('hapud') === 'hapud');
  assert(correctCommandTypo('makan 2Srb cash') === 'makan 2Srb cash');
  assert(matchUniqueName('casa', [{name:'cash'}, {name:'case'}]) === null);
  setup(); await send('makan 25rb seaabank');
  assert(active().length === 1); assert(active()[0].account_id === 'bank-id');
  await send('katgori makna'); assert(active()[0].category_id === 'food-id');
});
Deno.test('group undo cannot delete transactions from the private conversation', async () => {
  setup(); await send('makan 25rb cash');
  await send('undo', 'group-undo', { group: '120000000000@g.us', participant: '628123456789' });
  assert(active().length === 1);
});
Deno.test('commit followed by a log failure requires review, never an automatic second insert', async () => {
  setup();
  // Fail only INSERT logging, after the preflight SELECT has succeeded.
  failOnce('whatsapp_message_logs', 'insert');
  const firstResponse = await send('makan 25rb cash', 'saved-before-failure');
  assert(firstResponse.status === 503);
  assert(db.whatsapp_inbound_requests[0].state === 'review');
  const response = await send('makan 25rb cash', 'saved-before-failure');
  assert(response.status === 503); assert(active().length === 1);
});
Deno.test('failed initial query fails closed without recording', async () => {
  setup(); failOnce('whatsapp_recording_preferences');
  const response = await send('makan 25rb', 'fail');
  assert(response.status === 503); assert(active().length === 0);
  assert(db.whatsapp_inbound_requests[0].state === 'review');
  await send('makan 25rb', 'fail'); assert(active().length === 0);
});
Deno.test('batch limit rejects the whole message before inserting', async () => {
  setup(); await send(Array(21).fill('makan 25rb cash').join('\n'));
  assert(active().length === 0); assert(latestReply().includes('Maksimal 20'));
});
Deno.test('detailed receipt includes balance, budget remaining, warnings and correction help', () => {
  const receipt = detailedReceipt({ type:'expense', title:'Lunch', amount:25000, categoryName:'Makan', accountName:'Cash', date:'2026-10-26', balanceSection:'💰 Saldo Saat Ini\nCash: Rp100.000', budgetSection:'📆 Budget Bulanan\nTerpakai: Rp25.000 / Rp200.000\nSisa: Rp175.000\n🗓️ Budget Mingguan\nSisa: Rp50.000', warnings:['⚠️ Saldo mulai menipis.'] });
  for (const expected of ['25.000', 'Cash', 'Makan', '2026-10-26', 'Saldo Saat Ini', '175.000', 'Budget Mingguan', '50.000', 'menipis', '• edit 30000']) assert(receipt.includes(expected), expected);
});
Deno.test('expense receipt preserves the original requested WhatsApp layout exactly', () => {
  const money = (value: number) => new Intl.NumberFormat('id-ID', {style:'currency',currency:'IDR',maximumFractionDigits:0}).format(value);
  const balance = `💰 Saldo Saat Ini\nCash: ${money(45000)}\nNon Cash: ${money(-87506)}\nTotal: ${money(-42506)}`;
  const budget = `📆 Budget Bulanan\n• Terpakai: ${money(258000)} / ${money(250000)}\n• Sisa: ${money(-8000)}\n⚠️ Budget bulanan hampir habis (103.2%)\n\n🗓️ Budget Mingguan\n• Terpakai: ${money(3500)} / ${money(50000)}\n• Sisa: ${money(46500)}`;
  const warnings = ['🚨 Budget Makan sudah melewati limit.', '⚠️ Saldo mulai menipis.'];
  const receipt = detailedReceipt({type:'expense', date:'2026-10-26', categoryName:'Makan',title:'fm',amount:3500,accountName:'Seabank',balanceSection:balance,budgetSection:budget,warnings});
  assert(receipt === [`✅ Pengeluaran Tercatat`, '', 'Tanggal: 2026-10-26', 'Kategori: Makan', 'Judul: fm', `Nominal: ${money(3500)}`, 'Akun: Seabank', '', balance, '', budget, '', ...warnings, '', '━━━━━━━━━━━━━━', '⚡ Koreksi Cepat', '• edit 30000', '• kategori makan', '• akun cash', '• tanggal 01/06', '• judul pertamax turbo', '• undo / cancel — batalkan transaksi terakhir', '• adjust seabank 100rb — atur saldo akun'].join('\n'), receipt);
});
Deno.test('ordinary recording includes an over-budget warning based on database usage', async () => {
  setup();
  const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  db.budgets = [{id:'over-budget',user_id:'user-1',category_id:'food-id',planned_amount:250000,period_month:today.slice(0,7)+'-01'}];
  db.transactions = [{id:'previous-expense',user_id:'user-1',category_id:'food-id',account_id:'bank-id',type:'expense',amount:254500,date:today}];
  const response = await send('makan fm 3500 seabank');
  assert(response.status === 200);
  assert(latestReply().includes('103.2%'), latestReply());
  assert(latestReply().includes('🚨 Budget Makan sudah melewati limit.'), latestReply());
  assert(latestReply().includes('• akun cash'));
});
Deno.test('successful recording computes remaining monthly budget after the insert', async () => {
  setup();
  const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  db.budgets = [{ id:'budget-food', user_id:'user-1', category_id:'food-id', planned_amount:200000, period_month:today.slice(0,7)+'-01' }];
  const response = await send('makan 25rb cash');
  assert(response.status === 200); assert(active().length === 1);
  assert(latestReply().includes('Budget Bulanan'), latestReply());
  assert(latestReply().includes('175.000'), latestReply());
});
Deno.test('saved recording returns detailed balance even when budget lookup fails', async () => {
  setup(); failOnce('budgets', 'select');
  const response = await send('makan 25rb cash');
  assert(response.status === 200); assert(active().length === 1);
  assert(latestReply().includes('Saldo Saat Ini'));
  assert(latestReply().includes('Informasi budget belum dapat diambil'));
  assert(latestReply().includes('Transaksi tetap tersimpan'));
});
Deno.test('an uncertain request is never automatically rerun', async () => {
  setup();
  db.whatsapp_inbound_requests = [{id:'uncertain',user_id:'user-1',context_key:'628123456789',message_id:':uncertain',state:'review'}];
  const response = await send('makan 25rb cash','uncertain');
  assert((await response.json()).reason === 'manual_review_required'); assert(active().length === 0);
});
Deno.test('known commands never call the AI', async () => {
  setup(); await send('makan 25rb cash');
  assert(active().length === 1); assert(aiCalls.length === 0);
  await send('menu'); assert(aiCalls.length === 0);
  await send('saldo'); assert(aiCalls.length === 0);
});
Deno.test('unknown question is answered by the AI with finance context', async () => {
  setup(); await send('makan 25rb cash');
  const before = active().length;
  const response = await send('menurutmu bulan ini aku boros di mana?');
  assert(response.status === 200);
  assert(aiCalls.length >= 1, 'AI was not called for unknown question');
  assert(aiCalls.at(-1)!.question.includes('boros'));
  assert(aiCalls.at(-1)!.context.includes('Saldo total'));
  assert(!latestReply().includes('AI HematWoi'), latestReply());
  assert(latestReply().includes('masih aman'));
  assert(active().length === before, 'AI path must not mutate transactions');
});
Deno.test('incomplete recording-like message stays in clarification, not AI', async () => {
  setup();
  const response = await send('makan cash');
  assert(response.status === 200);
  assert(aiCalls.length === 0, 'incomplete command must not go to AI');
  assert(active().length === 0);
  assert(latestReply().includes('nominalnya belum ada'), latestReply());
});
Deno.test('unknown question falls back honestly when AI is unreachable', async () => {
  setup(); aiOK = false;
  const response = await send('gimana caranya biar lebih hemat?');
  assert(response.status === 200);
  assert(aiCalls.length >= 1);
  // Pertanyaan saran hemat kini punya jaring pengaman deterministik:
  // AI mati pun tetap dijawab dari data, bukan pesan gagal generik.
  assert(latestReply().includes('Bertahan sampai akhir bulan'), latestReply());
  assert(!latestReply().includes('AI sedang tidak bisa menjawab'), latestReply());
});
Deno.test('unknown weekly question gets weekly per-category context and direct-answer instruction', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const offset = jakarta.getDay() === 0 ? 6 : jakarta.getDay() - 1;
  const monday = new Date(jakarta); monday.setDate(jakarta.getDate() - offset);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const weekStart = iso(monday);
  const prevMonday = new Date(monday); prevMonday.setDate(monday.getDate() - 7);
  const today = iso(jakarta);
  db.categories.push({ id: 'transport-id', user_id: 'user-1', name: 'Transport', type: 'expense' });
  db.transactions = [
    { id: 'w1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 150000, date: weekStart, title: 'makan' },
    { id: 'w2', user_id: 'user-1', category_id: 'transport-id', account_id: 'cash-id', type: 'expense', amount: 50000, date: today, title: 'ojek' },
    { id: 'w3', user_id: 'user-1', category_id: 'cash-id', account_id: 'bank-id', type: 'income', amount: 1000000, date: today, title: 'gaji' },
    { id: 'p1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 100000, date: iso(prevMonday), title: 'makan lalu' },
  ];
  db.budgets_weekly = [{ id: 'wb1', user_id: 'user-1', category_id: 'food-id', name: 'Makan', planned_amount: 200000, week_start: weekStart }];
  db.budgets = [{ id: 'mb1', user_id: 'user-1', category_id: 'food-id', planned_amount: 800000, period_month: today.slice(0, 7) + '-01' }];
  const response = await send('minggu ini aku paling boros di mana?');
  assert(response.status === 200);
  assert(aiCalls.length >= 1, 'AI was not called for weekly question');
  const ctx = aiCalls.at(-1)!.context;
  assert(ctx.includes('Pengeluaran per kategori minggu ini'), ctx);
  assert(ctx.includes('Makan') && ctx.includes('150.000'), ctx);
  assert(ctx.includes('Transport') && ctx.includes('50.000'), ctx);
  assert(ctx.includes('minggu lalu') && ctx.includes('100.000'), ctx);
  assert(ctx.includes('Budget mingguan minggu ini') && ctx.includes('200.000') && ctx.includes('50.000'), ctx);
  assert(ctx.includes('Budget bulanan bulan ini') && ctx.includes('800.000'), ctx);
  assert(ctx.includes('Pengeluaran per kategori bulan ini'), ctx);
  assert(ctx.includes('Jangan menyuruh user memakai perintah bot'), ctx);
  assert(active().length === 4, 'AI path must not mutate transactions');
});
Deno.test('unknown question with no data gets explicit empty context', async () => {
  setup();
  const response = await send('minggu ini boros di mana?');
  assert(response.status === 200);
  assert(aiCalls.length >= 1);
  assert(aiCalls.at(-1)!.context.includes('kosong, belum ada pengeluaran tercatat minggu ini'), aiCalls.at(-1)!.context);
});
Deno.test('kategori analysis question goes to AI, not category lookup', async () => {
  setup(); await send('makan 25rb cash');
  assert(active().length === 1);
  const response = await send('kategori paling boros Minggu ini');
  assert(response.status === 200);
  assert(aiCalls.length >= 1, 'analysis question must call AI');
  assert(aiCalls.at(-1)!.question.includes('paling boros'));
  assert(!latestReply().includes('AI HematWoi'), latestReply());
  assert(!latestReply().includes('Kategori Tidak Ditemukan'), latestReply());
  assert(active().length === 1, 'AI path must not mutate transactions');
  assert(active()[0].category_id === 'food-id');
});
Deno.test('kategori known name stays on the ordinary path without AI', async () => {
  setup(); db.categories.push({ id: 'transport-id', user_id: 'user-1', name: 'Transport', type: 'expense' });
  await send('transport 15rb cash');
  assert(active().length === 1);
  await send('kategori makan');
  assert(aiCalls.length === 0, 'known category command must not call AI');
  assert(active()[0].category_id === 'food-id', 'quick category correction still works');
  assert(latestReply().includes('Kategori Berhasil Diubah'), latestReply());
  await send('kategori');
  assert(aiCalls.length === 0, 'category list must not call AI');
  assert(latestReply().includes('Makan'), latestReply());
});
Deno.test('kategori draft correction still completes the pending draft', async () => {
  setup(); await send('misteri 25rb cash');
  assert(active().length === 0); assert(latestReply().includes('1. Makan'));
  await send('kategori makan');
  assert(aiCalls.length === 0, 'draft answer must not call AI');
  assert(active().length === 1);
  assert(active()[0].category_id === 'food-id');
  assert(latestReply().includes('Tercatat'), latestReply());
});
Deno.test('paling sering jajan question gets item frequency context', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysAgo = (n: number) => { const d = new Date(jakarta); d.setDate(jakarta.getDate() - n); return iso(d); };
  db.categories.push({ id: 'transport-id', user_id: 'user-1', name: 'Transport', type: 'expense' });
  db.transactions = [
    { id: 'j1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 15000, date: daysAgo(1), title: 'kopi' },
    { id: 'j2', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 15000, date: daysAgo(2), title: 'beli kopi' },
    { id: 'j3', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 20000, date: daysAgo(3), title: 'Kopi' },
    { id: 'j4', user_id: 'user-1', category_id: 'transport-id', account_id: 'cash-id', type: 'expense', amount: 10000, date: daysAgo(1), title: 'ojek' },
    { id: 'j5', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 25000, date: daysAgo(40), title: 'kopi lama' },
  ];
  db.goals = [{ id: 'g1', user_id: 'user-1', name: 'Dana darurat', target_amount: 1000000, current_amount: 250000 }];
  db.debts = [{ id: 'd1', user_id: 'user-1', name: 'Budi', type: 'hutang', remaining_amount: 300000, status: 'active' }];
  const response = await send('paling sering jajan apaa');
  assert(response.status === 200);
  assert(aiCalls.length >= 1, 'AI was not called for jajan frequency question');
  const ctx = aiCalls.at(-1)!.context;
  assert(ctx.includes('Item pengeluaran paling sering 30 hari terakhir'), ctx);
  assert(/kopi: 3x, total Rp\s?50\.000, kategori Makan/i.test(ctx), ctx);
  assert(ctx.includes('ojek: 1x'), ctx);
  assert(!ctx.split('Transaksi terakhir')[0].includes('kopi lama'), ctx);
  assert(ctx.includes('Rata-rata pengeluaran 30 hari terakhir'), ctx);
  assert(ctx.includes('Hari paling boros minggu ini'), ctx);
  assert(ctx.includes('Transaksi terbesar bulan ini'), ctx);
  assert(ctx.includes('Goal aktif') && ctx.includes('Dana darurat') && ctx.includes('25%'), ctx);
  assert(ctx.includes('total sisa hutang') && ctx.includes('300.000'), ctx);
  assert(ctx.includes('frekuensi item'), ctx);
  assert(ctx.length <= 16000, `context too long: ${ctx.length}`);
  assert(active().length === 5, 'AI path must not mutate transactions');
});
Deno.test('paling boros hari apa uses widest window with real category breakdown', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysAgo = (n: number) => { const d = new Date(jakarta); d.setDate(jakarta.getDate() - n); return iso(d); };
  const bigDay = daysAgo(10); // di luar minggu ini, di dalam 30 hari
  db.categories.push({ id: 'transport-id', user_id: 'user-1', name: 'Transport', type: 'expense' });
  db.categories.push({ id: 'jajan-id', user_id: 'user-1', name: 'Jajan', type: 'expense' });
  db.transactions = [
    { id: 'b1', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 120000, date: bigDay, title: 'mixue' },
    { id: 'b2', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 80000, date: bigDay, title: 'warteg' },
    { id: 'b3', user_id: 'user-1', category_id: 'transport-id', account_id: 'cash-id', type: 'expense', amount: 50000, date: bigDay, title: 'ojek jauh' },
    { id: 's1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 20000, date: daysAgo(0), title: 'indomie' },
    { id: 's2', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 900000, date: daysAgo(45), title: 'pengeluaran lama' },
  ];
  const response = await send('paling boros hari apa, berikan list kategori nya');
  assert(response.status === 200);
  assert(aiCalls.length >= 1, 'AI was not called for biggest day question');
  const ctx = aiCalls.at(-1)!.context;
  const line30 = ctx.split('\n').find((l: string) => l.startsWith('Hari paling boros 30 hari terakhir:')) ?? '';
  assert(line30.includes(bigDay), line30);
  assert(line30.includes('250.000'), line30);
  assert(line30.includes('Jajan') && line30.includes('120.000'), line30);
  assert(line30.includes('Makan') && line30.includes('80.000'), line30);
  assert(line30.includes('Transport') && line30.includes('50.000'), line30);
  assert(line30.includes('mixue'), line30);
  assert(!line30.includes('900.000'), line30);
  assert(ctx.includes('Hari paling boros minggu ini:'), ctx);
  assert(ctx.includes('Hari paling boros bulan ini:'), ctx);
  assert(ctx.includes('jendela terluas'), ctx);
  assert(ctx.length <= 16000, `context too long: ${ctx.length}`);
  assert(active().length === 5, 'AI path must not mutate transactions');
});
Deno.test('dynamic query: per-category aggregate and query result answer jajan question', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysAgo = (n: number) => { const d = new Date(jakarta); d.setDate(jakarta.getDate() - n); return iso(d); };
  const jajanBigDay = daysAgo(12);
  db.categories.push({ id: 'jajan-id', user_id: 'user-1', name: 'Jajan', type: 'expense' });
  db.categories.push({ id: 'transport-id', user_id: 'user-1', name: 'Transport', type: 'expense' });
  db.transactions = [
    { id: 'q1', user_id: 'user-1', category_id: 'transport-id', account_id: 'cash-id', type: 'expense', amount: 300000, date: daysAgo(5), title: 'ojek jauh' },
    { id: 'q2', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 60000, date: jajanBigDay, title: 'mixue' },
    { id: 'q3', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 30000, date: jajanBigDay, title: 'aicha' },
    { id: 'q4', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 10000, date: daysAgo(2), title: 'gorengan' },
  ];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', category: 'Jajan', type: 'expense', groupBy: 'day', metric: 'sum', order: 'desc', limit: 5 });
  const response = await send('paling banyak jajan kapan');
  assert(response.status === 200);
  assert(aiCalls.length === 2, `expected two-stage AI, got ${aiCalls.length}`);
  assert(aiCalls[0].question.startsWith('[QUERY_SPEC]'));
  const ctx = aiCalls.at(-1)!.context;
  assert(ctx.includes('Hasil query database'), ctx);
  assert(ctx.includes(jajanBigDay) && ctx.includes('90.000'), ctx);
  const jajanLine = ctx.split('\n').find((l: string) => l.startsWith('- Jajan: total 30 hari')) ?? '';
  assert(jajanLine.includes('100.000') && jajanLine.includes('3x'), jajanLine);
  assert(jajanLine.includes(jajanBigDay) && jajanLine.includes('90.000'), jajanLine);
  assert(jajanLine.includes('mixue') && jajanLine.includes('60.000'), jajanLine);
  assert(ctx.includes('5 hari pengeluaran terbesar 30 hari terakhir'), ctx);
  assert(ctx.includes('Tren pengeluaran per minggu 4 minggu terakhir'), ctx);
  assert(ctx.length <= 16000, `context too long: ${ctx.length}`);
  assert(!latestReply().includes('AI HematWoi'), latestReply());
  assert(active().length === 4, 'dynamic query must not mutate transactions');
});
Deno.test('dynamic query: free-form questions never preset before', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const lastMonthStart = iso(new Date(jakarta.getFullYear(), jakarta.getMonth() - 1, 1));
  const lastMonthEnd = iso(new Date(jakarta.getFullYear(), jakarta.getMonth(), 0));
  const lastMonthMid = iso(new Date(jakarta.getFullYear(), jakarta.getMonth() - 1, 15));
  db.categories.push({ id: 'transport-id', user_id: 'user-1', name: 'Transport', type: 'expense' });
  db.transactions = [
    { id: 'f1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 20000, date: lastMonthMid, title: 'kopi' },
    { id: 'f2', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 25000, date: lastMonthMid, title: 'es kopi' },
    { id: 'f3', user_id: 'user-1', category_id: 'transport-id', account_id: 'cash-id', type: 'expense', amount: 75000, date: lastMonthMid, title: 'ojek' },
  ];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'kopi', type: 'expense', dateFrom: lastMonthStart, dateTo: lastMonthEnd, groupBy: 'none', metric: 'sum', limit: 5 });
  await send('kopi bulan lalu habis berapa');
  let ctx = aiCalls.at(-1)!.context;
  assert(ctx.includes('Hasil query database') && ctx.includes('45.000'), ctx);

  aiCalls = [];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', category: 'Transport', type: 'expense', groupBy: 'none', metric: 'max', limit: 3 });
  await send('pengeluaran transport paling gede kapan');
  ctx = aiCalls.at(-1)!.context;
  assert(ctx.includes('Hasil query database') && ctx.includes('75.000') && ctx.includes('ojek'), ctx);

  aiCalls = [];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', type: 'expense', weekday: 1, groupBy: 'weekday', metric: 'sum', limit: 5 });
  await send('pengeluaran hari Senin selama sebulan total berapa');
  ctx = aiCalls.at(-1)!.context;
  assert(ctx.includes('Hasil query database'), ctx);
  assert(active().length === 3, 'dynamic query must not mutate transactions');
});
Deno.test('dynamic query: dangerous spec outside allowlist is rejected', async () => {
  setup(); await send('makan 25rb cash');
  aiCalls = [];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', sql: 'DROP TABLE transactions', user_id: 'other-user' });
  const response = await send('menurutmu pengeluaran bulan ini sudah berapa totalnya?');
  assert(response.status === 200);
  const ctx = aiCalls.at(-1)!.context;
  assert(!ctx.includes('Hasil query database'), ctx);
  assert(ctx.includes('Saldo total'), ctx);
  assert(active().length === 1, 'rejected spec must not mutate transactions');
});
Deno.test('greeting stays one-stage without query spec', async () => {
  setup();
  const response = await send('halo');
  assert(response.status === 200);
  assert(aiCalls.length === 1, `halo must be one-stage, got ${aiCalls.length}`);
  assert(!aiCalls[0].question.startsWith('[QUERY_SPEC]'));
});

Deno.test('terakhir beli bensin goes to AI dynamic query, finds old pertalite', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysAgo = (n: number) => { const d = new Date(jakarta); d.setDate(jakarta.getDate() - n); return iso(d); };
  // Kategori bernama Bensin: dulu pesan ini dianggap perintah catat tidak
  // lengkap sehingga AI tidak pernah dipanggil dan jatuh ke Smart Search.
  db.categories.push({ id: 'bensin-id', user_id: 'user-1', name: 'Bensin', type: 'expense' });
  db.transactions = [
    { id: 'p1', user_id: 'user-1', category_id: 'bensin-id', account_id: 'cash-id', type: 'expense', amount: 50000, date: daysAgo(60), title: 'pertalite' },
    { id: 'p0', user_id: 'user-1', category_id: 'bensin-id', account_id: 'cash-id', type: 'expense', amount: 40000, date: daysAgo(90), title: 'bensin' },
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: `x${n}`, user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 10000 * n, date: daysAgo(n), title: `makan ${n}` })),
  ];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'bensin', type: 'expense', dateFrom: daysAgo(365), dateTo: daysAgo(0), groupBy: 'none', metric: 'sum', sort: 'date', order: 'desc', limit: 5 });
  const response = await send('terakhir beli bensin');
  assert(response.status === 200);
  assert(aiCalls.length === 2, `expected two-stage AI, got ${aiCalls.length}`);
  assert(aiCalls[0].question.startsWith('[QUERY_SPEC]'));
  assert(aiCalls[0].context.includes('terakhir'), aiCalls[0].context);
  const ctx = aiCalls.at(-1)!.context;
  assert(ctx.includes('Hasil query database'), ctx);
  assert(ctx.includes('terbaru dulu'), ctx);
  assert(ctx.includes(`${daysAgo(60)} pertalite`), ctx);
  assert(ctx.indexOf('pertalite') < ctx.indexOf(`${daysAgo(90)} bensin`), ctx);
  assert(!latestReply().includes('Smart Search'), latestReply());
  assert(active().length === 8, 'AI path must not mutate transactions');
});
Deno.test('terakhir beli bensin fallback finds pertalite when AI is down', async () => {
  setup(); aiOK = false;
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysAgo = (n: number) => { const d = new Date(jakarta); d.setDate(jakarta.getDate() - n); return iso(d); };
  db.categories.push({ id: 'bensin-id', user_id: 'user-1', name: 'Bensin', type: 'expense' });
  db.transactions = [
    { id: 'p1', user_id: 'user-1', category_id: 'bensin-id', account_id: 'cash-id', type: 'expense', amount: 50000, date: daysAgo(60), title: 'pertalite' },
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: `x${n}`, user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 10000 * n, date: daysAgo(n), title: `makan ${n}` })),
  ];
  const response = await send('terakhir beli bensin');
  assert(response.status === 200);
  assert(latestReply().includes('pertalite'), latestReply());
  assert(!latestReply().includes('Belum ada transaksi'), latestReply());
});
Deno.test('follow-up berapa hari lalu itu uses previous answer date (6 hari)', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysAgo = (n: number) => { const d = new Date(jakarta); d.setDate(jakarta.getDate() - n); return iso(d); };
  db.categories.push({ id: 'bensin-id', user_id: 'user-1', name: 'Bensin', type: 'expense' });
  db.transactions = [
    { id: 'p1', user_id: 'user-1', category_id: 'bensin-id', account_id: 'cash-id', type: 'expense', amount: 45000, date: daysAgo(6), title: 'bensin' },
  ];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'bensin', type: 'expense', dateFrom: daysAgo(365), dateTo: daysAgo(0), groupBy: 'none', metric: 'sum', sort: 'date', order: 'desc', limit: 5 });
  aiAnswerText = `*Terakhir beli bensin:*\n📅 ${daysAgo(6)} – Rp45.000 (kategori Bensin, akun Cash)`;
  await send('terakhir beli bensin');
  assert(latestReply().includes(daysAgo(6)), latestReply());
  // Pengetahuan dasar tertanam di prompt tahap-1 dan tahap-2.
  assert(aiCalls[0].context.includes('Pengetahuan dasar'), aiCalls[0].context);
  assert(aiCalls[0].context.includes('berapa hari lalu itu'), aiCalls[0].context);
  assert(aiCalls.at(-1)!.context.includes('Pengetahuan dasar'), aiCalls.at(-1)!.context);
  const callsBefore = aiCalls.length;
  const response = await send('berapa hari lalu itu');
  assert(response.status === 200);
  assert(latestReply().includes('6 hari lalu'), latestReply());
  assert(!latestReply().includes('paling boros'), latestReply());
  assert(aiCalls.length === callsBefore, 'days-ago follow-up must be deterministic, no AI guess');
});
Deno.test('follow-up question receives previous conversation context', async () => {
  setup();
  db.transactions = [
    { id: 'j1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 20000, date: '2026-12-20', title: 'kopi' },
  ];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'kopi', type: 'expense', groupBy: 'none', metric: 'sum', limit: 5 });
  aiAnswerText = 'Total kopi terakhir Rp20.000.';
  await send('total kopi berapa');
  aiCalls = [];
  aiAnswerText = 'Totalnya Rp20.000 seperti jawaban sebelumnya.';
  await send('kalau totalnya yang sebelumnya berapa');
  assert(aiCalls.length >= 1, 'follow-up should reach AI with context');
  const stage1 = aiCalls[0];
  assert(stage1.context.includes('Konteks percakapan sebelumnya'), stage1.context);
  assert(stage1.context.includes('total kopi berapa'), stage1.context);
  assert(aiCalls.at(-1)!.context.includes('Total kopi terakhir Rp20.000'), aiCalls.at(-1)!.context);
});
Deno.test('follow-up without context asks clarification, not other topic', async () => {
  setup();
  const response = await send('berapa hari lalu itu');
  assert(response.status === 200);
  assert(latestReply().includes('Maksudnya yang mana'), latestReply());
  assert(!latestReply().includes('paling boros'), latestReply());
});
Deno.test('follow-up brp hari lalu (singkatan) deterministic 6 hari, no AI', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysAgo = (n: number) => { const d = new Date(jakarta); d.setDate(jakarta.getDate() - n); return iso(d); };
  db.categories.push({ id: 'bensin-id', user_id: 'user-1', name: 'Bensin', type: 'expense' });
  db.transactions = [
    { id: 'p1', user_id: 'user-1', category_id: 'bensin-id', account_id: 'cash-id', type: 'expense', amount: 45000, date: daysAgo(6), title: 'bensin' },
  ];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'bensin', type: 'expense', dateFrom: daysAgo(365), dateTo: daysAgo(0), groupBy: 'none', metric: 'sum', sort: 'date', order: 'desc', limit: 5 });
  aiAnswerText = `*Terakhir beli bensin:* ${daysAgo(6)}, Rp45.000 (kategori Bensin, akun Cash).`;
  await send('terakhir beli bensin');
  assert(latestReply().includes('Rp45.000'), latestReply());
  const callsBefore = aiCalls.length;
  // Skenario persis laporan user 2026-12-24 18.28.
  const response = await send('brp hari lalu');
  assert(response.status === 200);
  assert(latestReply().includes('6 hari lalu'), latestReply());
  assert(!latestReply().includes('tidak bisa menjawab'), latestReply());
  assert(aiCalls.length === callsBefore, 'brp hari lalu must be deterministic, no AI call');
  // Variasi singkatan/santai lain juga deterministik.
  for (const variant of ['brp hari yg lalu?', 'udah berapa hari', 'sudah brp lama', 'kapan itu', 'itu kapan']) {
    await send(variant);
    assert(latestReply().includes('6 hari lalu'), `${variant} -> ${latestReply()}`);
    assert(aiCalls.length === callsBefore, `${variant} must not call AI`);
  }
  // Pertanyaan data mandiri tidak salah tertangkap pola selisih hari.
  aiAnswerText = 'Pengeluaran 7 hari lalu totalnya Rp10.000.';
  await send('pengeluaran 7 hari lalu berapa');
  assert(aiCalls.length > callsBefore, 'independent data question must reach AI');
  assert(!latestReply().includes('6 hari lalu'), latestReply());
});
Deno.test('follow-up when AI down falls back to conversation context', async () => {
  setup();
  db.transactions = [
    { id: 'j1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 20000, date: '2026-12-20', title: 'kopi' },
  ];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'kopi', type: 'expense', groupBy: 'none', metric: 'sum', limit: 5 });
  aiAnswerText = 'Total kopi terakhir Rp20.000.';
  await send('total kopi berapa');
  aiOK = false;
  const response = await send('kalau totalnya yang sebelumnya berapa');
  assert(response.status === 200);
  assert(latestReply().includes('Total kopi terakhir Rp20.000'), latestReply());
  assert(!latestReply().includes('Maaf, AI sedang tidak bisa menjawab'), latestReply());
});
Deno.test('survival advice + rata-rata + per kategori sequence (laporan 18.42-18.43)', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const thisMonth = (day: number) => iso(new Date(jakarta.getFullYear(), jakarta.getMonth(), Math.min(day, jakarta.getDate())));
  db.categories.push({ id: 'jajan-id', user_id: 'user-1', name: 'Jajan', type: 'expense' });
  db.transactions = [
    { id: 'g1', user_id: 'user-1', category_id: 'food-id', account_id: 'bank-id', type: 'income', amount: 5000000, date: thisMonth(1), title: 'gaji' },
    { id: 'e1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 600000, date: thisMonth(2), title: 'makan' },
    { id: 'e2', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 300000, date: thisMonth(3), title: 'kopi' },
    { id: 'e3', user_id: 'user-1', category_id: 'jajan-id', account_id: 'bank-id', type: 'expense', amount: 100000, date: thisMonth(4), title: 'snack' },
  ];
  // 1) Saran bertahan: AI bernalar dari fakta pasti backend, satu panggilan.
  aiAnswerText = 'Dengan saldo dan rata-rata harianmu, jaga belanja di batas aman per hari dan tekan Jajan dulu karena itu yang paling fleksibel.';
  await send('bagaimana agar saya bisa bertahan hingga akhir bulan');
  assert(aiCalls.length === 1, `survival must be one AI call, got ${aiCalls.length}`);
  assert(aiCalls[0].context.includes('Fakta pasti'), aiCalls[0].context);
  assert(aiCalls[0].context.includes('Batas aman belanja'), aiCalls[0].context);
  assert(aiCalls[0].context.includes('Bernalar'), aiCalls[0].context);
  assert(aiCalls[0].context.length <= 8000, 'context must stay slim');
  assert(latestReply().includes('batas aman'), latestReply());
  assert(!latestReply().includes('tidak bisa menjawab'), latestReply());
  // 2) Rata-rata bulan ini tetap dijawab (jalur umum dua tahap).
  aiSpecAnswer = JSON.stringify({ source: 'transactions', type: 'expense', groupBy: 'none', metric: 'avg', limit: 5 });
  aiAnswerText = '*Rata-rata pengeluaran bulan ini:* per transaksi dan per hari dari data bulan ini.';
  await send('rata rata pengeluaran bulan ini');
  assert(latestReply().includes('Rata-rata'), latestReply());
  // 3) Lanjutan pendek "per kategori": agregat deterministik + AI menyajikan.
  aiCalls = [];
  aiAnswerText = '*Per kategori bulan ini:* Makan terbesar, lalu Jajan. Jajan yang paling bisa ditekan.';
  await send('per kategori');
  assert(aiCalls.length === 1, `per kategori must be one AI call, got ${aiCalls.length}`);
  assert(aiCalls[0].context.includes('Rincian pengeluaran per kategori bulan ini'), aiCalls[0].context);
  assert(aiCalls[0].context.includes('Makan:') && aiCalls[0].context.includes('600.000'), aiCalls[0].context);
  assert(aiCalls[0].context.includes('Jajan:') && aiCalls[0].context.includes('400.000'), aiCalls[0].context);
  assert(!latestReply().includes('tidak bisa menjawab'), latestReply());
  // 4) AI mati: jaring pengaman deterministik tetap menjawab keduanya.
  aiOK = false;
  await send('per akun');
  assert(latestReply().includes('Rincian per akun'), latestReply());
  assert(!latestReply().includes('tidak bisa menjawab'), latestReply());
  await send('gimana biar hemat sampai gajian');
  assert(latestReply().includes('Bertahan sampai akhir bulan'), latestReply());
  assert(latestReply().includes('Batas aman'), latestReply());
  assert(active().length === 4, 'AI path must not mutate transactions');
});
Deno.test('follow-up Momoyo per tanggal: filter terbawa, list 1-24 lengkap terurut, total sama (laporan 23.34)', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const thisMonthDay = (day: number) => iso(new Date(jakarta.getFullYear(), jakarta.getMonth(), day));
  const todayDay = jakarta.getDate();
  // Momoyo: 20rb (tgl 2) + 15rb+10rb (tgl 5) + 25rb (tgl min(24,hari ini)
  // bila bukan tgl 2/5) = total diketahui persis. Pengeluaran lain besar
  // di tanggal yang sama TIDAK boleh ikut terhitung.
  const momoyo = [
    { id: 'm1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 20000, date: thisMonthDay(2), title: 'momoyo' },
    { id: 'm2', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 15000, date: thisMonthDay(5), title: 'Momoyo' },
    { id: 'm3', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 10000, date: thisMonthDay(5), title: 'momoyo matcha' },
  ];
  const lastMomoyoDay = Math.min(24, todayDay);
  if (lastMomoyoDay !== 2 && lastMomoyoDay !== 5) {
    momoyo.push({ id: 'm4', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 25000, date: thisMonthDay(lastMomoyoDay), title: 'momoyo' });
  }
  const momoyoTotal = momoyo.reduce((sum, t) => sum + t.amount, 0);
  const momoyoTotalText = `Rp${momoyoTotal.toLocaleString('id-ID')}`;
  db.transactions = [
    ...momoyo,
    { id: 'o1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 500000, date: thisMonthDay(2), title: 'makan besar' },
    { id: 'o2', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 300000, date: thisMonthDay(5), title: 'belanja' },
    { id: 'o3', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 999000, date: thisMonthDay(1), title: 'servis motor' },
  ];
  const txCountBefore = active().length;
  // 1) "total momoyo bulan ini" lewat AI dua tahap.
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'momoyo', type: 'expense', dateFrom: thisMonthDay(1), dateTo: iso(jakarta), groupBy: 'none', metric: 'sum', limit: 10 });
  aiAnswerText = `Total Momoyo bulan ini ${momoyoTotalText} (${momoyo.length} transaksi).`;
  await send('total momoyo bulan ini');
  assert(latestReply().includes(momoyoTotalText), latestReply());
  const stage2Ctx = aiCalls.at(-1)!.context;
  assert(stage2Ctx.includes('momoyo') && stage2Ctx.includes(momoyoTotalText.replace('Rp', '')), stage2Ctx);
  // Filter terstruktur tersimpan di konteks percakapan.
  const savedFilter = db.whatsapp_message_logs.at(-1).parsed.filter;
  assert(savedFilter?.titleContains === 'momoyo', JSON.stringify(savedFilter));
  // 2) "jabarkan tanggal nya dari awal sampai sekarang": AI tahap-1
  //    disimulasikan membuang filter (spec semua pengeluaran) — jawaban
  //    tetap harus Momoyo per tanggal 1..hari ini, lengkap + terurut.
  aiCalls = [];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', type: 'expense', groupBy: 'day', metric: 'sum', order: 'desc', limit: 10 });
  aiAnswerText = 'Rincian semua pengeluaran (salah, tidak boleh terkirim).';
  await send('jabarkan tanggal nya dari awal sampai sekarang');
  let reply = latestReply();
  assert(reply.includes('Momoyo per tanggal'), reply);
  assert(!reply.includes('semua pengeluaran'), reply);
  assert(!reply.includes('500.000') && !reply.includes('999.000'), reply);
  let dateLines = reply.split('\n').filter((l: string) => l.startsWith('• '));
  assert(dateLines.length === todayDay, `expected ${todayDay} date lines, got ${dateLines.length}: ${reply}`);
  assert(dateLines[0].includes('1 ') && dateLines[0].includes('Rp0'), dateLines[0]);
  assert(dateLines[1].includes('2 ') && dateLines[1].includes('Rp20.000'), dateLines[1]);
  assert(dateLines[4].includes('5 ') && dateLines[4].includes('Rp25.000'), dateLines[4]);
  assert(reply.includes(`Total: ${momoyoTotalText}`), reply);
  // 3) "bikin list tanggal nya 1-24 berikut jumlah pengeluaran nya":
  //    konteks sesudah jawaban rincian tetap Momoyo, list persis 1-24.
  await send('bikin list tanggal nya 1-24 berikut jumlah pengeluaran nya');
  reply = latestReply();
  assert(reply.includes('Momoyo per tanggal'), reply);
  dateLines = reply.split('\n').filter((l: string) => l.startsWith('• '));
  assert(dateLines.length === 24, `expected 24 date lines, got ${dateLines.length}: ${reply}`);
  for (let day = 1; day <= 24; day++) {
    assert(dateLines[day - 1].includes(`${day} `), `line ${day}: ${dateLines[day - 1]}`);
  }
  const zeroLines = dateLines.filter((l: string) => l.includes('Rp0'));
  assert(zeroLines.length > 0 && zeroLines.every((l: string) => l.includes('tidak ada transaksi')), reply);
  assert(reply.includes(`Total: ${momoyoTotalText}`), reply);
  assert(!reply.includes('500.000') && !reply.includes('300.000') && !reply.includes('999.000'), reply);
  // Jumlah per tanggal yang tampil = total Momoyo sebelumnya.
  const shownSum = dateLines.reduce((sum: number, l: string) => {
    const m = l.match(/Rp([\d.]+)/);
    return sum + (m ? Number(m[1].replace(/\./g, '')) : 0);
  }, 0);
  assert(shownSum === momoyoTotal, `per-date sum ${shownSum} != momoyo total ${momoyoTotal}`);
  assert(active().length === txCountBefore, 'follow-up must not mutate transactions');
  // 4) Konteks lama tanpa filter tersimpan (sebelum perbaikan): filter
  //    diturunkan dari pertanyaan topik "total momoyo bulan ini".
  const lastLog = db.whatsapp_message_logs.at(-1);
  lastLog.parsed = { command: 'ai_unknown_question', answered: true, question: 'total momoyo bulan ini', answer: `Total Momoyo bulan ini ${momoyoTotalText}.`, dates: [] };
  await send('jabarkan tanggal nya dari awal sampai sekarang');
  reply = latestReply();
  assert(reply.includes('Momoyo per tanggal') && reply.includes(`Total: ${momoyoTotalText}`), reply);
  // 5) Reset eksplisit tetap dihormati: semua pengeluaran per tanggal.
  await send('bikin list tanggal semua pengeluaran bulan ini');
  reply = latestReply();
  assert(!reply.includes('Momoyo per tanggal'), reply);
  assert(reply.includes('999.000') || reply.includes('1.000.000') || reply.includes('Rp1'), reply);
});
Deno.test('AI replies are post-processed into pure WhatsApp format (laporan 21.30-21.32)', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  db.transactions = [
    { id: 'g1', user_id: 'user-1', category_id: 'food-id', account_id: 'bank-id', type: 'income', amount: 5000000, date: iso(new Date(jakarta.getFullYear(), jakarta.getMonth(), 1)), title: 'gaji' },
  ];
  // Fixture persis balasan 21.30: heading ###, tabel markdown, **bold**,
  // spasi sempit di angka, emoji berlebihan.
  aiAnswerText = [
    '*Hai!* 😊',
    'Berikut ringkasannya berdasarkan data kamu sampai **24 Des 2026**:',
    '',
    '- **Saldo saat ini:** Rp 237.694',
    '- **Pengeluaran rata‑hari ini:** Rp 184.688',
    '',
    '### Batas aman belanja',
    '- **Rp 29.712 per hari** supaya saldo cukup sampai 30 Des.',
    '',
    '### Kategori yang paling realistis dipotong',
    '| Kategori | Pengeluaran bulan ini | Rekomendasi pemotongan |',
    '|----------|----------------------|------------------------|',
    '| **Hutang** | Rp 1.735.741 | Bayar minimum saja, tunda pelunasan ekstra. |',
    '| **Jajan** | Rp 465.067 | Batasi camilan, maksimal Rp 20.000‑30.000 per hari. |',
    '',
    '**Saran praktis:**',
    '1. Tetapkan **budget harian Rp 30.000**.',
    '',
    'Semoga membantu! 🙏✨🎉',
  ].join('\n');
  await send('bagaimana agar saya bisa bertahan hingga akhir bulan');
  const reply = latestReply();
  assert(!reply.includes('**'), reply);
  assert(!reply.includes('###'), reply);
  assert(!reply.includes('|'), reply);
  assert(!reply.includes(' '), 'narrow spaces must be cleaned: ' + reply);
  assert(reply.includes('*Batas aman belanja*'), reply);
  assert(reply.includes('• *Hutang*: Rp1.735.741 — Bayar minimum saja'), reply);
  assert(reply.includes('• *Jajan*: Rp465.067 — Batasi camilan'), reply);
  assert(reply.includes('*Saldo saat ini:* Rp237.694'), reply);
  assert(reply.includes('1. Tetapkan *budget harian Rp30.000*.'), reply);
  const emojiCount = (reply.match(/\p{Extended_Pictographic}/gu) ?? []).length;
  assert(emojiCount <= 2, `emoji must be capped at 2, got ${emojiCount}: ${reply}`);
  // Prompt membawa aturan format WhatsApp murni + cek konsistensi angka.
  const ctx = aiCalls.at(-1)!.context;
  assert(ctx.includes('Format WhatsApp murni'), ctx);
  assert(ctx.includes('DILARANG heading'), ctx);
  assert(ctx.includes('Cek konsistensi angka'), ctx);
  assert(ctx.includes('DI ATAS batas aman'), ctx);
  assert(ctx.length <= 8000, 'context must stay slim');
  // Fixture persis balasan 21.32 lewat jalur AI umum.
  aiAnswerText = '*Total pengeluaran untuk **fm** bulan Desember:*\n💸 **Rp 49.000** (13 transaksi).';
  await send('total fm bulan ini berapa');
  const reply2 = latestReply();
  assert(!reply2.includes('**'), reply2);
  assert(reply2.includes('*Total pengeluaran untuk fm bulan Desember:*'), reply2);
  assert(reply2.includes('*Rp49.000* (13 transaksi)'), reply2);
  assert(active().length === 1, 'AI path must not mutate transactions');
});
Deno.test('hypothetical and habit evaluation reach reasoning AI with slim context', async () => {
  setup();
  db.transactions = [
    { id: 'e1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 50000, date: '2026-12-20', title: 'kopi' },
  ];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', type: 'expense', groupBy: 'category', metric: 'sum', limit: 5 });
  aiAnswerText = 'Kalau jajan dipotong 50%, kamu hemat separuh total jajan bulan ini; asumsinya pola lain tetap.';
  await send('kalau saya kurangi jajan 50% bulan depan hemat berapa menurutmu');
  assert(aiCalls.length >= 1, 'hypothetical must reach AI');
  assert(aiCalls.at(-1)!.context.includes('Bernalar'), aiCalls.at(-1)!.context);
  assert(aiCalls.at(-1)!.context.length <= 8000, 'stage-2 context must stay slim');
  assert(latestReply().includes('50%'), latestReply());
});
Deno.test('gateway provider sends personal replies via gateway, not Fonnte', async () => {
  setup(); useGatewayProvider();
  const result = await send('menu');
  assert(result.status === 200);
  assert(gatewayCalls.length === 1, `expected 1 gateway call, got ${gatewayCalls.length}`);
  assert(gatewayCalls[0].to === '628123456789', gatewayCalls[0].to);
  assert(gatewayCalls[0].auth === 'Bearer test-gateway-token');
  assert(gatewayCalls[0].message.includes('Pencatatan cepat'));
  assert(replies.length === 0, 'Fonnte must not be used when gateway succeeds');
});
Deno.test('gateway failure falls back to Fonnte so the bot stays alive', async () => {
  setup(); useGatewayProvider(); gatewayOK = false;
  const result = await send('menu');
  assert(result.status === 200);
  assert(gatewayCalls.length === 1);
  assert(replies.length >= 1 && latestReply().includes('Pencatatan cepat'), 'reply must fall back to Fonnte');
});
Deno.test('group replies stay on Fonnte even when provider is gateway', async () => {
  setup(); useGatewayProvider();
  await send('makan 25rb cash', 'group-gateway-provider', { group: '120000000000@g.us', participant: '628123456789' });
  assert(active().length === 1);
  assert(gatewayCalls.length === 0, 'gateway must not receive group targets');
  assert(replies.length >= 1, 'group reply must go via Fonnte');
});
Deno.test('webhook secret: wrong or missing gateway secret is rejected, Fonnte without header still works', async () => {
  setup(); Deno.env.set('BYDRZ_WA_WEBHOOK_SECRET', 'test-webhook-secret');
  const payload = { sender: '628123456789', message: 'makan 25rb cash', name: 'Abi', timestamp: 1793007377, gateway: 'bydrz-wa', device: '628000000000', raw: { id: 'gw-secret-1', remoteJid: '628123456789@s.whatsapp.net' } };
  assert((await sendRaw(payload, { 'x-bydrz-wa-secret': 'wrong' })).status === 401);
  assert((await sendRaw(payload)).status === 401);
  assert(active().length === 0, 'rejected payloads must not mutate finances');
  const okRes = await sendRaw(payload, { 'x-bydrz-wa-secret': 'test-webhook-secret' });
  assert(okRes.status === 200);
  assert(active().length === 1);
  assert(String((await okRes.json()).reply ?? '').includes('Tercatat'), 'verified gateway reply must return in HTTP body');
  assert(replies.length === 0, 'verified gateway must not reply via Fonnte');
  // Fonnte lama tanpa header tetap diterima selama migrasi.
  assert((await send('menu')).status === 200);
});
Deno.test('gateway payload parses and deduplicates by raw.id', async () => {
  setup(); Deno.env.set('BYDRZ_WA_WEBHOOK_SECRET', 'test-webhook-secret');
  const payload = { sender: '628123456789', message: 'makan 25rb cash', name: 'Abi', timestamp: 1793007377, gateway: 'bydrz-wa', device: '628000000000', raw: { id: 'gw-dedup-1', remoteJid: '628123456789@s.whatsapp.net' } };
  const headers = { 'x-bydrz-wa-secret': 'test-webhook-secret' };
  const first = await sendRaw(payload, headers);
  assert(first.status === 200);
  assert(active().length === 1);
  assert(String((await first.json()).reply ?? '').includes('Tercatat'));
  const retry = await sendRaw(payload, headers);
  assert((await retry.json()).duplicate === true);
  assert(active().length === 1, 'raw.id retry must not double-record');
});
Deno.test('signed gateway payload without Supabase env secret returns reply in HTTP body', async () => {
  setup(); // BYDRZ_WA_WEBHOOK_SECRET sengaja tidak diset
  const payload = { sender: '628123456789', message: 'menu', name: 'Abi', timestamp: 1793007377, gateway: 'bydrz-wa', device: '628000000000', raw: { id: 'gw-signed-1', remoteJid: '628123456789@s.whatsapp.net' } };
  const res = await sendRaw(payload, await gatewayHeaders(payload));
  assert(res.status === 200);
  const data = await res.json();
  assert(String(data.reply ?? '').includes('Pencatatan cepat'), 'reply must be in HTTP body for gateway to send');
  assert(replies.length === 0, 'Fonnte must not be used for verified gateway');
  assert(gatewayCalls.length === 0, 'gateway send API must not be used');
});
Deno.test('forged gateway payload without valid signature is rejected and mutates nothing', async () => {
  setup();
  const payload = { sender: '628123456789', message: 'makan 25rb cash', name: 'Abi', timestamp: 1793007377, gateway: 'bydrz-wa', device: '628000000000', raw: { id: 'gw-forged-1', remoteJid: '628123456789@s.whatsapp.net' } };
  assert((await sendRaw(payload)).status === 401, 'unsigned gateway payload must be rejected');
  const t = Math.floor(Date.now() / 1000);
  assert((await sendRaw(payload, { 'x-bydrz-wa-signature': `t=${t},v1=${'0'.repeat(64)}` })).status === 401, 'bad signature must be rejected');
  assert(active().length === 0, 'forged payloads must not mutate finances');
  assert(replies.length === 0);
});

// ---- Bank kasus bahasa natural (tes awal rutin, mock AI 0 token) ----
function bankSeed() {
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ago = (n: number) => { const d = new Date(jakarta); d.setDate(jakarta.getDate() - n); return iso(d); };
  db.categories.push(
    { id: 'jajan-id', user_id: 'user-1', name: 'Jajan', type: 'expense' },
    { id: 'bensin-id', user_id: 'user-1', name: 'Bensin', type: 'expense' },
  );
  db.transactions = [
    { id: 'bk1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 20000, date: ago(0), title: 'momoyo' },
    { id: 'bk2', user_id: 'user-1', category_id: 'jajan-id', account_id: 'bank-id', type: 'expense', amount: 30000, date: ago(1), title: 'kopi' },
    { id: 'bk3', user_id: 'user-1', category_id: 'bensin-id', account_id: 'cash-id', type: 'expense', amount: 45000, date: ago(6), title: 'pertalite' },
    { id: 'bk4', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 100000, date: iso(new Date(jakarta.getFullYear(), jakarta.getMonth() - 1, 15)), title: 'makan bulan lalu' },
  ];
  return { jakarta, iso, ago };
}
Deno.test('bank: sapaan/kemampuan/luar cakupan satu tahap konteks ramping, tanpa filter sampah', async () => {
  setup(); bankSeed();
  for (const msg of ['halo kak', 'kamu bisa apa aja?', 'bisa bantu apa', 'siapa presiden indonesia', 'cuaca besok gimana']) {
    aiCalls = [];
    await send(msg);
    assert(aiCalls.length === 1, `${msg} must be one-stage, got ${aiCalls.length}`);
    assert(!aiCalls[0].question.startsWith('[QUERY_SPEC]'), msg);
    assert(aiCalls[0].context.length < 2000, `${msg} context must stay slim, got ${aiCalls[0].context.length}`);
    const filter = db.whatsapp_message_logs.at(-1).parsed.filter;
    assert(!filter?.titleContains, `${msg} must not store garbage filter: ${JSON.stringify(filter)}`);
  }
  assert(active().length === 4, 'small talk must not mutate transactions');
});
Deno.test('bank: slang brp/bln/kmrn tidak jadi kata kunci filter, periode terbaca', async () => {
  setup(); const { ago } = bankSeed();
  aiSpecAnswer = '{"source":"none"}';
  await send('brp pengeluaran bln ini');
  let filter = db.whatsapp_message_logs.at(-1).parsed.filter;
  assert(filter?.titleContains !== 'bln', JSON.stringify(filter));
  await send('pengeluaran kmrn brp');
  filter = db.whatsapp_message_logs.at(-1).parsed.filter;
  assert(filter?.titleContains !== 'kmrn', JSON.stringify(filter));
  assert(!filter || (filter.dateFrom === ago(1) && filter.periodLabel === 'kemarin'), JSON.stringify(filter));
  await send('bandingkan bulan ini vs bulan lalu');
  filter = db.whatsapp_message_logs.at(-1).parsed.filter;
  assert(!filter?.titleContains, `comparison must not store title filter: ${JSON.stringify(filter)}`);
});
Deno.test('bank: obrolan mirip perintah tidak kena klarifikasi nominal', async () => {
  setup(); bankSeed();
  for (const msg of ['kemarin aku makan momoyo enak', 'tadi jajan kopi enak', 'makan siang tadi enak banget ya']) {
    await send(msg);
    assert(!latestReply().includes('nominalnya belum ada'), `${msg} -> ${latestReply()}`);
  }
  assert(active().length === 4, 'chat must not record transactions');
  // Bentuk perintah tidak lengkap tetap klarifikasi, bukan AI.
  aiCalls = [];
  await send('makan cash');
  assert(latestReply().includes('nominalnya belum ada'), latestReply());
  assert(aiCalls.length === 0);
});
Deno.test('bank: follow-up ambigu tanpa konteks minta klarifikasi, tanpa AI', async () => {
  for (const msg of ['detailnya dong', 'tolong rincikan', 'coba jabarkan', 'yang terbesar apa', 'totalnya']) {
    setup();
    await send(msg);
    assert(latestReply().includes('Maksudnya yang mana'), `${msg} -> ${latestReply()}`);
    assert(aiCalls.length === 0, `${msg} must not call AI without context`);
  }
});
Deno.test('bank: varian breakdown dong/tolong nyambung ke topik sebelumnya', async () => {
  setup(); bankSeed();
  aiSpecAnswer = JSON.stringify({ source: 'transactions', type: 'expense', groupBy: 'none', metric: 'sum', limit: 5 });
  aiAnswerText = 'Total pengeluaran bulan ini Rp95.000.';
  await send('total pengeluaran bulan ini berapa');
  for (const [msg, label] of [['per kategori dong', 'per kategori'], ['breakdown per akun dong', 'per akun'], ['detailnya dong', 'per kategori']] as const) {
    aiCalls = [];
    aiAnswerText = `Rincian ${label} bulan ini dari data.`;
    await send(msg);
    assert(aiCalls.length === 1, `${msg} must be one breakdown call, got ${aiCalls.length}`);
    assert(aiCalls[0].context.includes(`Rincian pengeluaran ${label} bulan ini`), `${msg}: ${aiCalls[0].context}`);
    assert(db.whatsapp_message_logs.at(-1).parsed.topicQuestion === 'total pengeluaran bulan ini berapa', msg);
  }
});
Deno.test('bank: ganti topik eksplisit melepas filter Momoyo + periode lama', async () => {
  setup(); const { ago } = bankSeed();
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'momoyo', type: 'expense', groupBy: 'none', metric: 'sum', limit: 5 });
  aiAnswerText = 'Total Momoyo bulan ini Rp20.000.';
  await send('total momoyo bulan ini');
  aiSpecAnswer = JSON.stringify({ source: 'transactions', category: 'Jajan', type: 'expense', dateFrom: ago(1), dateTo: ago(1), groupBy: 'none', metric: 'sum', limit: 5 });
  aiAnswerText = 'Jajan kemarin Rp30.000 (kopi).';
  await send('jajan kmrn totalnya brp');
  const ctx = aiCalls.at(-1)!.context;
  const resultLine = ctx.split('\n').find((l: string) => l.startsWith('Hasil query database')) ?? '';
  assert(!resultLine.includes('momoyo'), `carried Momoyo must not narrow new topic: ${resultLine}`);
  assert(ctx.includes('kopi') && ctx.includes('30.000'), ctx);
  assert(latestReply().includes('30.000'), latestReply());
});
Deno.test('bank: follow-up per kategori menghormati periode 7 hari terakhir dan minggu lalu', async () => {
  setup(); bankSeed();
  aiSpecAnswer = '{"source":"none"}';
  aiAnswerText = 'Pengeluaran 7 hari terakhir Rp95.000.';
  await send('pengeluaran 7 hari terakhir berapa');
  aiCalls = []; aiAnswerText = 'Per kategori 7 hari terakhir.';
  await send('per kategori');
  assert(aiCalls[0].context.includes('per kategori 7 hari terakhir'), aiCalls[0].context);
  setup(); bankSeed();
  aiSpecAnswer = '{"source":"none"}';
  aiAnswerText = 'Pengeluaran minggu lalu dari data.';
  await send('total pengeluaran minggu lalu berapa');
  aiCalls = []; aiAnswerText = 'Per kategori minggu lalu.';
  await send('per kategori');
  assert(aiCalls[0].context.includes('per kategori minggu lalu'), aiCalls[0].context);
});
Deno.test('bank: data kosong jujur, hasil query kosong dinyatakan ke AI dan fallback', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'momoyo', type: 'expense', dateFrom: iso(new Date(jakarta.getFullYear(), jakarta.getMonth(), 1)), dateTo: iso(jakarta), groupBy: 'none', metric: 'sum', limit: 5 });
  aiAnswerText = 'Belum ada transaksi Momoyo bulan ini, kosong.';
  await send('total momoyo bulan ini');
  const ctx = aiCalls.at(-1)!.context;
  assert(ctx.includes('Kosong, tidak ada transaksi yang cocok'), ctx);
  assert(ctx.includes('Bila hasil query kosong, katakan kosong'), ctx);
  aiOK = false;
  await send('per kategori');
  assert(latestReply().includes('Belum ada'), latestReply());
  assert(!/Rp[1-9]/.test(latestReply()), `empty fallback must not invent amounts: ${latestReply()}`);
});
Deno.test('bank: saran bertahan slang sampe gajian satu panggilan fakta pasti', async () => {
  setup(); bankSeed();
  aiAnswerText = 'Saldo dan batas aman harianmu cukup bila Jajan ditekan.';
  await send('uangku cukup ga sampe akhir bulan');
  assert(aiCalls.length === 1, `survival slang must be one call, got ${aiCalls.length}`);
  assert(aiCalls[0].context.includes('Fakta pasti'), aiCalls[0].context);
  assert(aiCalls[0].context.includes('Batas aman'), aiCalls[0].context);
});

Deno.test('bank: rantai Indomie — tanggal brp aja daftar tanggal konteks, bukan error format (laporan 2026-12-25 17.20)', async () => {
  setup();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const thisMonthDay = (day: number) => iso(new Date(jakarta.getFullYear(), jakarta.getMonth(), day));
  const todayDay = jakarta.getDate();
  const todayIso = iso(jakarta);
  // Indomie bulan ini: total Rp27.500 seperti transkrip; pengeluaran lain
  // besar di tanggal sama tidak boleh ikut.
  const indomieDays = [...new Set([todayDay, Math.max(1, todayDay - 3), Math.max(1, todayDay - 7)])].sort((a, b) => a - b);
  const indomieAmounts = [15000, 7500, 5000].slice(0, indomieDays.length);
  // Sesuaikan agar total tetap 27.500 walau awal bulan tanggal berimpit.
  indomieAmounts[0] += 27500 - indomieAmounts.reduce((a, b) => a + b, 0);
  const indomie = indomieDays.map((day, i) => ({
    id: `in${i}`, user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id',
    type: 'expense', amount: indomieAmounts[i], date: thisMonthDay(day), title: 'Indomie',
  }));
  db.transactions = [
    ...indomie,
    { id: 'ox1', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 500000, date: thisMonthDay(indomieDays[0]), title: 'belanja besar' },
  ];
  const txCountBefore = active().length;
  // 1) "kapan terakhir beli Indomie" benar seperti transkrip.
  const lastAmount = indomieAmounts[indomieAmounts.length - 1];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'indomie', type: 'expense', sort: 'date', order: 'desc', groupBy: 'none', metric: 'sum', limit: 5 });
  aiAnswerText = `*Terakhir beli Indomie:*\n${todayIso}, Rp${lastAmount.toLocaleString('id-ID')} (kategori Makan, akun Cash).`;
  await send('kapan terakhir beli Indomie');
  assert(latestReply().includes(todayIso), latestReply());
  // 2) "brp kali beli Indomie bulan ini": spec AI sengaja mengarang
  //    dateTo akhir bulan (30) — backend wajib menormalkan ke hari ini
  //    agar label/query 01 s.d. hari ini, bukan 01-30.
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'indomie', type: 'expense', dateFrom: thisMonthDay(1), dateTo: thisMonthDay(30), groupBy: 'none', metric: 'count', limit: 10 });
  aiAnswerText = `*Beli Indomie bulan ini (01-${String(todayDay).padStart(2, '0')}):*\n${indomie.length} kali. Total Rp27.500.`;
  await send('brp kali beli Indomie bulan ini');
  const stage2Ctx = aiCalls.at(-1)!.context;
  assert(stage2Ctx.includes(`Periode ${thisMonthDay(1)} s.d. ${todayIso}`), stage2Ctx);
  assert(!stage2Ctx.includes(`s.d. ${thisMonthDay(30)}`), stage2Ctx);
  const savedFilter = db.whatsapp_message_logs.at(-1).parsed.filter;
  assert(savedFilter?.titleContains === 'indomie' && savedFilter?.dateTo === todayIso, JSON.stringify(savedFilter));
  // 3) "tanggal brp aja" + variannya: daftar tanggal Indomie saja,
  //    deterministik 0 panggilan AI, tanpa Rp0, tanpa error format.
  for (const msg of ['tanggal brp aja', 'tanggal berapa saja', 'tgl brp aja', 'tanggalnya kapan aja', 'hari apa aja', 'list tanggalnya', 'kapan aja belinya']) {
    aiCalls = [];
    await send(msg);
    const reply = latestReply();
    assert(!reply.includes('Format tanggal tidak valid'), `${msg} -> ${reply}`);
    assert(reply.includes('Tanggal transaksi Indomie'), `${msg} -> ${reply}`);
    assert(!reply.includes('Rp0'), `${msg} must not list empty dates: ${reply}`);
    assert(!reply.includes('500.000'), `${msg} must stay on Indomie filter: ${reply}`);
    const dateLines = reply.split('\n').filter((l: string) => l.startsWith('• '));
    assert(dateLines.length === indomieDays.length, `${msg}: expected ${indomieDays.length} date lines: ${reply}`);
    assert(reply.includes('Total: Rp27.500'), `${msg} -> ${reply}`);
    assert(aiCalls.length === 0, `${msg} must be deterministic, got ${aiCalls.length} AI calls`);
  }
  assert(active().length === txCountBefore, 'date list follow-up must not mutate transactions');
  // 4) Tanpa konteks aktif: klarifikasi ramah, bukan error format, 0 AI.
  for (const msg of ['tanggal brp aja', 'kapan aja belinya']) {
    setup();
    await send(msg);
    assert(latestReply().includes('Maksudnya yang mana'), `${msg} -> ${latestReply()}`);
    assert(!latestReply().includes('Format tanggal'), latestReply());
    assert(aiCalls.length === 0, `${msg} without context must not call AI`);
  }
  // 5) Perintah input tanggal eksplisit tetap edit tanggal transaksi
  //    terakhir, termasuk error format untuk percobaan angka yang salah.
  setup();
  await send('makan 25rb cash');
  await send('tanggal 01/06');
  assert(latestReply().includes('Tanggal Berhasil Diubah'), latestReply());
  await send('tanggal 32/13');
  assert(latestReply().includes('Format tanggal tidak valid'), latestReply());
});

// ---- Shared AI Engine HW: state, koreksi, multi-intent (brief 2026-12-25 18.50) ----
// Data dummy setara kasus aktual: Jajan November tertinggi 22 Nov,
// Rp53.266 dari 4 transaksi. Pengeluaran lain besar tidak boleh ikut.
function novemberSeed() {
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const year = jakarta.getMonth() + 1 >= 11 ? jakarta.getFullYear() : jakarta.getFullYear() - 1;
  const nov = (day: number) => `${year}-11-${String(day).padStart(2, '0')}`;
  db.categories.push({ id: 'jajan-id', user_id: 'user-1', name: 'Jajan', type: 'expense' });
  db.transactions = [
    { id: 'n1', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 15000, date: nov(22), title: 'kopi susu' },
    { id: 'n2', user_id: 'user-1', category_id: 'jajan-id', account_id: 'bank-id', type: 'expense', amount: 12266, date: nov(22), title: 'roti bakar' },
    { id: 'n3', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 18000, date: nov(22), title: 'momoyo' },
    { id: 'n4', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 8000, date: nov(22), title: 'gorengan' },
    { id: 'n5', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 20000, date: nov(10), title: 'kopi' },
    { id: 'n6', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 30000, date: nov(3), title: 'mie ayam' },
    { id: 'n7', user_id: 'user-1', category_id: 'food-id', account_id: 'cash-id', type: 'expense', amount: 900000, date: nov(22), title: 'belanja bulanan' },
    { id: 'n8', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'income', amount: 999000, date: nov(22), title: 'jajan masuk' },
    { id: 'n9', user_id: 'user-1', category_id: 'jajan-id', account_id: 'cash-id', type: 'expense', amount: 40000, date: `${year}-10-15`, title: 'kopi oktober' },
  ];
  return { year, nov };
}
const NOV_PEAK_SPEC = (year: number) => JSON.stringify({ source: 'transactions', category: 'Jajan', type: 'expense', dateFrom: `${year}-11-01`, dateTo: `${year}-11-30`, groupBy: 'day', metric: 'sum', order: 'desc', limit: 5 });

Deno.test('shared-engine: November paling banyak jajan + apa aja = tanggal+total+detail satu respons', async () => {
  setup(); const { year } = novemberSeed();
  aiSpecAnswer = NOV_PEAK_SPEC(year);
  // AI tahap-2 disimulasikan menjawab sebagian (hanya tanggal+total):
  // validasi kelengkapan wajib melengkapi detail 4 transaksi.
  aiAnswerText = `Paling banyak jajan tanggal 22 November ${year}, total Rp53.266.`;
  await send('Bulan November paling banyak jajan tanggal berapa dan apa aja?');
  const reply = latestReply();
  assert(reply.includes('22 November'), reply);
  assert(reply.includes('53.266'), reply);
  for (const title of ['kopi susu', 'roti bakar', 'momoyo', 'gorengan']) {
    assert(reply.toLowerCase().includes(title), `detail ${title} missing: ${reply}`);
  }
  assert(!reply.includes('belanja bulanan') && !reply.includes('999.000'), reply);
  const state = db.whatsapp_message_logs.at(-1).parsed.state;
  assert(state?.entities?.category === 'Jajan' && state?.selected?.date === `${year}-11-22`, JSON.stringify(state));
  assert(state?.period?.start === `${year}-11-01` && state?.period?.end === `${year}-11-30`, JSON.stringify(state));
  assert(active().length === 9, 'AI query must not mutate transactions');
});

Deno.test('shared-engine: follow-up apa aja yang dibeli memakai state 22 Nov, bukan periode baru', async () => {
  setup(); const { year } = novemberSeed();
  aiSpecAnswer = NOV_PEAK_SPEC(year);
  aiAnswerText = `Paling banyak jajan 22 November ${year} Rp53.266 dari 4 transaksi.`;
  await send('Bulan November paling banyak jajan tanggal berapa dan apa aja?');
  // Planner disimulasikan salah ganti periode 30 hari terakhir: state menang.
  aiCalls = [];
  aiSpecAnswer = JSON.stringify({ source: 'transactions', category: 'Jajan', type: 'expense', groupBy: 'none', metric: 'sum', limit: 10 });
  aiAnswerText = 'Detail 30 hari terakhir (salah, tidak boleh terkirim).';
  await send('Apa aja yang dibeli?');
  const reply = latestReply();
  for (const title of ['kopi susu', 'roti bakar', 'momoyo', 'gorengan']) {
    assert(reply.toLowerCase().includes(title), `detail ${title} missing: ${reply}`);
  }
  assert(reply.includes('22 November') && reply.includes('53.266'), reply);
  assert(!reply.includes('30 hari'), reply);
});

Deno.test('shared-engine: koreksi typo harusnya bulan merekonstruksi pertanyaan November', async () => {
  setup(); const { year } = novemberSeed();
  aiSpecAnswer = NOV_PEAK_SPEC(year);
  aiAnswerText = `Paling banyak jajan 22 November ${year} Rp53.266.`;
  await send('Bukan November paling banyak jajan tanggal berapa dan apa aja?');
  // Planner koreksi mengembalikan pertanyaan terkoreksi + plan.
  aiSpecAnswer = JSON.stringify({
    correctedQuestion: 'Bulan November paling banyak jajan tanggal berapa dan apa aja?',
    steps: [JSON.parse(NOV_PEAK_SPEC(year))],
    mustAnswer: ['tanggal tertinggi', 'total', 'detail transaksi'],
  });
  aiAnswerText = `Paling banyak jajan 22 November ${year}, total Rp53.266 dari 4 transaksi.`;
  await send('Typo harusnya bulan.');
  const reply = latestReply();
  assert(reply.includes('22 November') && reply.includes('53.266'), reply);
  for (const title of ['kopi susu', 'roti bakar', 'momoyo', 'gorengan']) {
    assert(reply.toLowerCase().includes(title), `detail ${title} missing after correction: ${reply}`);
  }
  const parsed = db.whatsapp_message_logs.at(-1).parsed;
  assert(String(parsed.topicQuestion).startsWith('Bulan November'), JSON.stringify(parsed.topicQuestion));
  assert(parsed.state?.selected?.date === `${year}-11-22`, JSON.stringify(parsed.state));
});

Deno.test('shared-engine bank: vektor periode deterministik (test vector bersama HW/WMS)', async () => {
  setup(); bankSeed();
  const jakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = iso(jakarta);
  const y = jakarta.getFullYear(), m = jakarta.getMonth();
  const shift = (n: number) => { const d = new Date(jakarta); d.setDate(jakarta.getDate() + n); return iso(d); };
  const monday = shift(-((jakarta.getDay() + 6) % 7));
  const monthNameYear = (monthIdx: number) => (monthIdx + 1 > m + 1 ? y - 1 : y);
  const cases: Array<[string, string, string]> = [
    ['total pengeluaran bulan ini berapa', iso(new Date(y, m, 1)), today],
    ['total pengeluaran bulan lalu berapa', iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))],
    ['total pengeluaran minggu ini berapa', monday, today],
    ['total pengeluaran minggu lalu berapa', shift(-((jakarta.getDay() + 6) % 7) - 7), shift(-((jakarta.getDay() + 6) % 7) - 1)],
    ['pengeluaran kemarin berapa', shift(-1), shift(-1)],
    ['pengeluaran hari ini berapa', today, today],
    ['pengeluaran 30 hari terakhir berapa', shift(-29), today],
    ['pengeluaran 7 hari terakhir berapa', shift(-6), today],
    ['total jajan November berapa', `${monthNameYear(10)}-11-01`, `${monthNameYear(10)}-11-30`],
    ['total jajan Oktober berapa', `${monthNameYear(9)}-10-01`, `${monthNameYear(9)}-10-31`],
    ['total jajan Januari berapa', `${monthNameYear(0)}-01-01`, `${monthNameYear(0)}-01-31`],
    ['total jajan November 2025 berapa', '2025-11-01', '2025-11-30'],
    ['berapa jajan 22 November', `${monthNameYear(10)}-11-22`, `${monthNameYear(10)}-11-22`],
  ];
  for (const [msg, from, to] of cases) {
    aiCalls = [];
    // Spec planner sengaja salah periode: backend deterministik menang.
    aiSpecAnswer = JSON.stringify({ source: 'transactions', type: 'expense', dateFrom: '2000-01-01', dateTo: '2000-01-31', groupBy: 'none', metric: 'sum', limit: 5 });
    aiAnswerText = 'Totalnya dari data.';
    await send(msg);
    assert(aiCalls.length > 0, `${msg}: no AI call, reply=${latestReply()}`);
    const ctx = aiCalls.at(-1)!.context;
    assert(ctx.includes(`Periode ${from} s.d. ${to}`) || ctx.includes(`pada ${from} s.d. ${to}`), `${msg}: expected ${from}..${to}`);
  }
});

Deno.test('shared-engine bank: varian koreksi mempertahankan parameter lama', async () => {
  const chains: Array<{ first: string; correction: string; planCorrected: string | null }> = [
    { first: 'Bukan November paling banyak jajan tanggal berapa dan apa aja?', correction: 'maksud saya bulan', planCorrected: null },
    { first: 'Bulan November paling banyak makan tanggal berapa dan apa aja?', correction: 'bukan makan tapi jajan', planCorrected: 'Bulan November paling banyak jajan tanggal berapa dan apa aja?' },
    { first: 'Bulan Oktober paling banyak jajan tanggal berapa dan apa aja?', correction: 'ganti November', planCorrected: 'Bulan November paling banyak jajan tanggal berapa dan apa aja?' },
    { first: 'Bulan November paling banyak makan tanggal berapa dan apa aja?', correction: 'harusnya jajan', planCorrected: null },
    { first: 'Bulan November paling banyak jajan tanggal berapa dan apa aja?', correction: 'yang sebelumnya aja', planCorrected: null },
  ];
  for (const chain of chains) {
    setup(); const { year } = novemberSeed();
    aiSpecAnswer = NOV_PEAK_SPEC(year);
    aiAnswerText = `Paling banyak 22 November ${year} Rp53.266.`;
    await send(chain.first);
    aiSpecAnswer = chain.planCorrected
      ? JSON.stringify({ correctedQuestion: chain.planCorrected, steps: [JSON.parse(NOV_PEAK_SPEC(year))], mustAnswer: ['tanggal tertinggi', 'total', 'detail transaksi'] })
      : NOV_PEAK_SPEC(year);
    aiAnswerText = `Paling banyak jajan 22 November ${year}, total Rp53.266 dari 4 transaksi.`;
    await send(chain.correction);
    const reply = latestReply();
    assert(reply.includes('22 November') && reply.includes('53.266'), `${chain.correction} -> ${reply}`);
    for (const title of ['kopi susu', 'roti bakar', 'momoyo', 'gorengan']) {
      assert(reply.toLowerCase().includes(title), `${chain.correction}: detail ${title} missing: ${reply}`);
    }
    assert(active().length === 9, 'correction must not mutate transactions');
  }
});

Deno.test('shared-engine bank: follow-up state (detail/termahal/akun/total/periode sebelum/banding)', async () => {
  const cases: Array<[string, string[]]> = [
    ['apa aja yang dibeli?', ['kopi susu', 'gorengan', '53.266']],
    ['tampilkan detailnya', ['roti bakar', 'momoyo']],
    ['yang paling mahal apa?', ['momoyo', '18.000']],
    ['pakai akun apa?', ['Cash', 'Seabank']],
    ['total semuanya berapa?', ['103.266']],
    ['kalau minggu sebelumnya?', ['40.000']],
    ['bandingkan sama Oktober', ['103.266', '40.000', '63.266']],
  ];
  for (const [msg, expected] of cases) {
    setup(); const { year } = novemberSeed();
    aiSpecAnswer = NOV_PEAK_SPEC(year);
    aiAnswerText = `Paling banyak jajan 22 November ${year} Rp53.266 dari 4 transaksi.`;
    await send('Bulan November paling banyak jajan tanggal berapa dan apa aja?');
    aiCalls = [];
    await send(msg);
    const reply = latestReply();
    for (const text of expected) assert(reply.includes(text), `${msg}: expected ${text} in ${reply}`);
    assert(aiCalls.length === 0, `${msg} from state must be deterministic, got ${aiCalls.length} AI calls`);
  }
});

Deno.test('shared-engine bank: multi-intent plan multi-step + placeholder topDate', async () => {
  setup(); const { year } = novemberSeed();
  aiSpecAnswer = JSON.stringify({
    steps: [
      { tool: 'query_transactions', args: { category: 'Jajan', type: 'expense', dateFrom: `${year}-11-01`, dateTo: `${year}-11-30`, groupBy: 'day', metric: 'sum', order: 'desc', limit: 5 } },
      { tool: 'query_transactions', args: { category: 'Jajan', type: 'expense', dateFrom: '$prev.topDate', dateTo: '$prev.topDate', groupBy: 'none', metric: 'sum', sort: 'amount', limit: 31 } },
    ],
    mustAnswer: ['tanggal tertinggi', 'total', 'detail transaksi'],
  });
  aiAnswerText = `Jajan November paling gede 22 November ${year} Rp53.266.`;
  await send('November jajan paling gede hari apa, sebutin transaksinya');
  let reply = latestReply();
  for (const title of ['kopi susu', 'roti bakar', 'momoyo', 'gorengan']) {
    assert(reply.toLowerCase().includes(title), `multi-step detail ${title} missing: ${reply}`);
  }
  const log = db.whatsapp_message_logs.at(-1).parsed;
  assert(log.aiLog?.tools?.length === 2, JSON.stringify(log.aiLog));
  assert(log.state?.selected?.ids?.length === 4, JSON.stringify(log.state?.selected));
  // Plan di luar allowlist ditolak, tidak dieksekusi.
  aiSpecAnswer = JSON.stringify({ steps: [{ tool: 'query_transactions', args: { sql: 'DROP TABLE transactions' } }] });
  await send('menurutmu pengeluaran bulan ini sudah berapa totalnya?');
  const ctx = aiCalls.at(-1)!.context;
  assert(!ctx.includes('Hasil query langkah'), ctx.slice(0, 300));
  assert(active().length === 9, 'rejected plan must not mutate transactions');
});

Deno.test('shared-engine bank: pindah topik melepas state lama + isolasi antar pengguna', async () => {
  setup(); const { year } = novemberSeed();
  aiSpecAnswer = NOV_PEAK_SPEC(year);
  aiAnswerText = `Paling banyak jajan 22 November ${year} Rp53.266.`;
  await send('Bulan November paling banyak jajan tanggal berapa dan apa aja?');
  // Pengguna lain tidak mewarisi state pengguna pertama.
  await sendRaw({ sender: '628999999999', message: 'apa aja yang dibeli?', id: 'iso-1' });
  assert(!latestReply().includes('kopi susu'), `state leaked to other user: ${latestReply()}`);
  // Pindah topik eksplisit: selected tanggal November dibuang.
  aiSpecAnswer = JSON.stringify({ source: 'transactions', titleContains: 'momoyo', type: 'expense', groupBy: 'none', metric: 'sum', limit: 5 });
  aiAnswerText = 'Total Momoyo Rp18.000.';
  await send('total momoyo berapa');
  const state = db.whatsapp_message_logs.at(-1).parsed.state;
  assert(state?.entities?.titleContains === 'momoyo', JSON.stringify(state));
  assert(!state?.selected?.date, `stale selected date kept: ${JSON.stringify(state?.selected)}`);
});


Deno.test('TTL konteks 2 jam + token/model/provider terukur per pesan di aiLog', async () => {
  setup(); const { year } = novemberSeed();
  aiSpecAnswer = NOV_PEAK_SPEC(year);
  aiAnswerText = `Paling banyak jajan 22 November ${year} Rp53.266 dari 4 transaksi.`;
  aiMetaSpec = { provider: 'groq', model: 'openai/gpt-oss-120b', usage: { promptTokens: 100, completionTokens: 20, totalTokens: 120 } };
  aiMetaAnswer = { provider: 'groq', model: 'openai/gpt-oss-120b', usage: { prompt_tokens: 200, completion_tokens: 50, total_tokens: 250 } };
  await send('Bulan November paling banyak jajan tanggal berapa dan apa aja?');
  let log = db.whatsapp_message_logs.at(-1).parsed;
  assert(log.state?.ttlSec === 7200, JSON.stringify(log.state));
  assert(log.aiLog?.provider === 'groq' && log.aiLog?.model === 'openai/gpt-oss-120b', JSON.stringify(log.aiLog));
  assert(log.aiLog?.usage?.prompt === 300 && log.aiLog?.usage?.completion === 70 && log.aiLog?.usage?.total === 370, JSON.stringify(log.aiLog?.usage));
  assert(log.aiLog?.aiCalls?.length === 2, JSON.stringify(log.aiLog?.aiCalls));
  // Umur konteks 90 menit: masih dalam TTL 2 jam, follow-up state nyambung
  // deterministik dan tercatat usage 0.
  for (const row of db.whatsapp_message_logs) row.created_at = new Date(Date.now() - 90 * 60 * 1000).toISOString();
  aiCalls = [];
  await send('apa aja yang dibeli?');
  assert(latestReply().includes('kopi susu'), latestReply());
  assert(aiCalls.length === 0, 'state follow-up must stay deterministic');
  log = db.whatsapp_message_logs.at(-1).parsed;
  assert(log.aiLog?.usage?.total === 0, JSON.stringify(log.aiLog));
  // Lewat 120 menit: konteks kedaluwarsa aman, detail lama tidak bocor.
  for (const row of db.whatsapp_message_logs) row.created_at = new Date(Date.now() - 121 * 60 * 1000).toISOString();
  await send('apa aja yang dibeli?');
  assert(!latestReply().includes('kopi susu'), `expired context leaked: ${latestReply()}`);
  // Backward-compatible: usage absen dari n8n tetap dijawab, usage null.
  setup();
  await send('halo, kamu bisa apa aja?');
  log = db.whatsapp_message_logs.at(-1).parsed;
  assert(latestReply().length > 0, 'answer without usage must still reply');
  assert(log.aiLog && log.aiLog.usage === null && log.aiLog.model === null, JSON.stringify(log.aiLog));
});

// The fake is intentionally scoped to this test process; never calls real WhatsApp APIs.
Deno.test('cleanup network stub', () => { globalThis.fetch = originalFetch; });
