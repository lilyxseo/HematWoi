import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const require = createRequire(process.env.HW_PLAYWRIGHT_ROOT + "/package.json");
const { chromium } = require("playwright");
const origin = "http://127.0.0.1:4173";
const mockHost = "ux-audit.supabase.invalid";
const userId = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
const accountId = "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb";
const categoryId = "cccccccc-cccc-4ccc-accc-cccccccccccc";
const user = {
  id: userId, aud: "authenticated", role: "authenticated",
  email: "ux-fixture@example.invalid", app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: { full_name: "Pengguna Uji" }, created_at: "2025-01-01T00:00:00Z",
  email_confirmed_at: "2025-01-01T00:00:00Z"
};
const now = new Date();
const stamp = now.toISOString();
const date = stamp.slice(0, 10);
const token = [ { alg: "HS256", typ: "JWT" }, { sub: userId, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now()/1000) + 3600, iat: Math.floor(Date.now()/1000) } ].map(x => Buffer.from(JSON.stringify(x)).toString("base64url")).join(".") + ".fixture";
const session = { access_token: token, refresh_token: "fixture", token_type: "bearer", expires_at: Math.floor(Date.now()/1000) + 3600, expires_in: 3600, user };
const routes = [
  ["/", "Dashboard"],
  ["/transactions","Transaksi"], ["/transaction/add","Tambah Transaksi"],
  ["/transactions/new","Tambah Transaksi"], ["/calendar","Kalender"],
  ["/reports","Reports"], ["/reports/pro","Reports Pro"],
  ["/financial-health","Financial Health"], ["/budgets","Anggaran"],
  ["/budgets/simulation/salary","Simulasi Gajian"], ["/debts","Hutang"],
  ["/goals","Goals"], ["/challenges","Tantangan"], ["/categories","Manajemen Kategori"],
  ["/wishlist","Wishlist"], ["/accounts","Akun"], ["/subscriptions","Langganan"],
  ["/data","Data"], ["/import","Impor mutasi"], ["/settings","Pengaturan"],
  ["/profile","Profil"], ["/admin","Admin Panel"]
];
const authRoutes = [["/auth","Masuk ke HematWoi"],["/login","Masuk ke HematWoi"],["/register","Buat akun HematWoi"],["/forgot-password","Lupa Kata Sandi"],["/auth/update-password","Buat Kata Sandi Baru"],["/auth/callback","Gagal menghubungkan"]];
const result = { routes: [], actions: [], warnings: [], failures: [] };
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
await mkdir("ux-audit-output", { recursive: true });

function fixtures(theme, modalFixture = false) {
  const week = new Date(date + "T00:00:00Z");
  week.setUTCDate(week.getUTCDate() - (week.getUTCDay() + 6) % 7);
  const weekStart = week.toISOString().slice(0,10);
  const budget = { id: "eeeeeeee-eeee-4eee-aeee-eeeeeeeeeeee", user_id: userId, name: "Anggaran Uji", category_id: categoryId, amount_planned: 500000, planned_amount: 500000, carryover_enabled: false, notes: "Catatan uji", period_month: date.slice(0,7) + "-01", created_at: stamp, updated_at: stamp, category: { id: categoryId, name: "Makan", type: "expense" } };
  return {
    ...(modalFixture ? { budgets: [budget], budgets_weekly: [{ ...budget, id: "ffffffff-ffff-4fff-afff-ffffffffffff", name: "Anggaran Mingguan Uji", week_start: weekStart }] } : {}),
    accounts: [{ id: accountId, user_id: userId, name: "Akun Uji", type: "bank", balance: 1250000, initial_balance: 1250000, created_at: stamp, updated_at: stamp }],
    categories: [{ id: categoryId, user_id: userId, name: "Makan", type: "expense", color: "#16a34a", created_at: stamp, updated_at: stamp }, ...(modalFixture ? Array.from({length: 45}, (_,i) => ({id: "audit-category-"+i, user_id: userId, name: "Kategori pengeluaran panjang "+i, type: "expense", group_name: "Kelompok "+Math.floor(i/10), created_at: stamp, updated_at: stamp })) : [])],
    transactions: [{ id: "dddddddd-dddd-4ddd-addd-dddddddddddd", user_id: userId, title: "Transaksi uji dengan nama panjang untuk memeriksa layout responsif", amount: 15000, type: "expense", date, account_id: accountId, category_id: categoryId, created_at: stamp, inserted_at: stamp, updated_at: stamp, deleted_at: null }],
    user_profiles: [{ id: userId, user_id: userId, role: "admin", is_active: true, full_name: "Pengguna Uji", username: "uxfixture", email: user.email, theme, currency: "IDR", locale: "id-ID", timezone: "Asia/Jakarta", updated_at: stamp }],
    app_sidebar_items: routes.filter(([path]) => !["/transactions/new","/transaction/add","/import"].includes(path)).map(([route,title], position) => ({ id: "menu-" + position, route, title, position, access_level: route === "/admin" ? "admin" : "user", is_enabled: true, category: "Menu", icon_name: "list" }))
  };
}

async function newPage({ width, height = 900, theme, signedIn, modalFixture = false }) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, serviceWorkers: "block", reducedMotion: "reduce", timezoneId: "Asia/Jakarta" });
  const tables = fixtures(theme, modalFixture);
  await context.addInitScript(({ session, signedIn, theme, userId }) => {
    localStorage.setItem("hw:connectionMode", signedIn ? "online" : "local");
    localStorage.setItem("hw:mode", signedIn ? "online" : "local");
    localStorage.setItem("hwTheme", JSON.stringify({ mode: theme, brand: { h: 262, s: 83, l: 67 } }));
    for (let i = -1; i <= 1; i++) {
      const keyDate = new Date(Date.now() + i * 86400000).toISOString().slice(0,10);
      localStorage.setItem("hw_digest_seen_" + keyDate + "_" + userId, "1");
    }
    if (signedIn) localStorage.setItem("sb-ux-audit-auth-token", JSON.stringify(session));
  }, { session, signedIn, theme, userId });
  const errors = [];
  const page = await context.newPage();
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", async route => {
    const req = route.request(), u = new URL(req.url());
    if (u.origin === origin) return route.continue();
    // Never allow an external request to the production database.
    if (u.hostname !== mockHost) return route.abort();
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS", "Access-Control-Expose-Headers": "Content-Range" };
    const reply = (data, status = 200, extra = {}) => route.fulfill({ status, contentType: "application/json", headers: { ...cors, ...extra }, body: JSON.stringify(data) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (u.pathname.startsWith("/auth/v1/user")) return reply(signedIn ? user : { message: "No session" }, signedIn ? 200 : 401);
    if (u.pathname.startsWith("/auth/v1/recover")) return reply({});
    if (u.pathname.startsWith("/auth/v1/token")) return reply(session);
    if (u.pathname.startsWith("/rest/v1/rpc/")) {
      if (u.pathname.endsWith("/get_account_type_balances")) return reply([{ cash_balance: 0, non_cash_balance: 1250000, total_balance: 1250000 }]);
      return reply([]);
    }
    if (u.pathname.startsWith("/rest/v1/")) {
      const name = u.pathname.split("/").at(-1);
      const rows = tables[name] || [];
      const object = (req.headers().accept || "").includes("vnd.pgrst.object");
      const payload = object ? (rows[0] || null) : rows;
      return reply(payload, 200, { "Content-Range": rows.length ? "0-" + (rows.length - 1) + "/" + rows.length : "*/0" });
    }
    if (u.pathname.startsWith("/functions/v1/chatgpt-read")) return reply({ accounts: tables.accounts });
    return reply([]);
  });
  return { context, page, errors };
}
async function heading(page, title) {
  await page.getByRole("heading", { name: title, exact: true }).first().waitFor({ state: "visible", timeout: 12000 });
}
async function checkRoute(page, errors, path, title, width, theme) {
  const startErrors = errors.length;
  await page.goto(origin + path, { waitUntil: "domcontentloaded", timeout: 20000 });
  await heading(page, title);
  await page.waitForTimeout(200);
  const view = await page.evaluate(() => {
    const viewport = window.innerWidth;
    const outside = [...document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea')].filter(el => {
      if (el.closest('[inert], [aria-hidden="true"]') || !el.getClientRects().length) return false;
      const r = el.getBoundingClientRect();
      if (r.width <= 2 || r.height <= 2 || r.bottom < 0 || r.top > window.innerHeight || (r.left >= -3 && r.right <= viewport + 3)) return false;
      for (let parent = el.parentElement; parent && parent !== document.body && parent !== document.documentElement; parent = parent.parentElement) {
        const css = getComputedStyle(parent), pr = parent.getBoundingClientRect();
        if ((css.overflowX === 'auto' || css.overflowX === 'scroll') && pr.left >= -3 && pr.right <= viewport + 3) return false;
      }
      return true;
    }).map(el => ({ label: (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.tagName).trim().slice(0, 100), left: Math.round(el.getBoundingClientRect().left), right: Math.round(el.getBoundingClientRect().right) }));
    return { viewport, width: document.documentElement.scrollWidth, outside };
  });
  const runtime = errors.slice(startErrors);
  assert.equal(new URL(page.url()).pathname, path);
  assert.equal(runtime.length, 0, runtime.join("; "));
  assert.equal(await page.getByText("Ups, ada yang salah", { exact: true }).count(), 0, "error boundary");
  const entry = { path, width, theme, outside: view.outside, documentWidth: view.width };
  result.routes.push(entry);
  if (view.outside.length || view.width > width + 3) result.warnings.push(entry);
  const file = (path === "/" ? "dashboard" : path.slice(1).replaceAll("/", "-")) + "-" + width + "-" + theme + ".png";
  await page.screenshot({ path: "ux-audit-output/" + file, animations: "disabled" });
}
async function auditConfig(config) {
  const online = await newPage({ ...config, signedIn: true });
  for (const [path,title] of routes) {
    try { await checkRoute(online.page, online.errors, path, title, config.width, config.theme); }
    catch (e) { result.failures.push({ path, ...config, error: String(e).slice(0,500) }); console.log("ROUTE FAIL", path, config.width, e.message); }
  }
  await online.context.close();
  const guest = await newPage({ ...config, signedIn: false });
  for (const [path,title] of authRoutes) {
    try { await checkRoute(guest.page, guest.errors, path, title, config.width, config.theme); }
    catch(e) { result.failures.push({ path, ...config, error: String(e).slice(0,500) }); console.log("ROUTE FAIL", path, config.width, e.message); }
  }
  await guest.context.close();
}
async function action(name, fn) {
  try { await fn(); result.actions.push({ name, passed: true }); console.log("ACTION PASS", name); }
  catch (e) { result.actions.push({ name, passed: false, error: String(e).slice(0,500) }); result.failures.push({ action: name, error: String(e).slice(0,500) }); console.log("ACTION FAIL",name,e.message); }
}
try {
  await Promise.all([
    auditConfig({ width: 320, theme: "light" }),
    auditConfig({ width: 768, theme: "dark" }),
    auditConfig({ width: 1440, theme: "light" }),
    auditConfig({ width: 390, theme: "dark" })
  ]);
  const fixture = await newPage({ width: 390, theme: "light", signedIn: true });
  const p = fixture.page;
  await action("mobile menu, navigation and focused form back", async () => {
    await p.goto(origin + "/transactions"); await heading(p, "Transaksi");
    await p.getByRole("button", { name: "Buka navigasi" }).click();
    await p.getByRole("dialog", { name: "Navigasi", exact: true }).waitFor({ state: "visible" });
    await p.getByRole("button", { name: "Tutup navigasi" }).click();
    await p.getByRole("navigation", { name: "Navigasi utama seluler" }).getByRole("link", { name: "Tambah transaksi" }).click();
    await heading(p, "Tambah Transaksi");
    await p.getByRole("button", { name: "Kembali ke transaksi" }).click(); await heading(p, "Transaksi");
  });
  await action("settings privacy and theme", async () => {
    await p.goto(origin + "/settings"); await heading(p, "Pengaturan");
    const privacy = p.getByLabel("Sembunyikan nominal", { exact: true }); await privacy.check();
    assert.equal(await p.locator("html").evaluate(el => el.classList.contains("hw-privacy-mode")), true);
    const dark = p.getByLabel("Mode gelap", { exact: true }); await dark.check();
    await p.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    const mode = p.getByLabel("Mode", { exact: true });
    await mode.selectOption("local");
    await p.getByRole("heading", { name: "Cadangan Data Lokal" }).waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => localStorage.getItem("hw:connectionMode")), "local");
  });
  await action("calendar month navigation", async () => {
    await p.goto(origin + "/calendar"); await heading(p, "Kalender");
    await p.getByRole("button", { name: "Bulan berikutnya" }).click();
    await p.getByRole("button", { name: "Bulan sebelumnya" }).click();
    await p.getByRole("button", { name: "Kembali ke hari ini" }).click();
  });
  await action("report detail tabs", async () => {
    await p.goto(origin + "/reports/pro"); await heading(p, "Reports Pro");
    const trends = p.getByRole("tab", { name: "Daily / Weekly Trends" });
    await trends.click();
    assert.equal(await trends.getAttribute("aria-selected"), "true");
    const categories = p.getByRole("tab", { name: "Category Breakdown" });
    await categories.click();
    assert.equal(await categories.getAttribute("aria-selected"), "true");
  });
  await action("challenge create, edit, view, end using local fixture", async () => {
    await p.goto(origin + "/challenges"); await heading(p, "Tantangan");
    await p.getByRole("button", { name: "Buat Tantangan" }).click();
    const dialog = p.getByRole("dialog", { name: "Buat Tantangan" });
    await dialog.getByLabel("Judul").fill("Audit UI");
    await dialog.getByLabel("Kategori").fill("Kategori Uji");
    await dialog.getByRole("button", { name: "Simpan Tantangan" }).click();
    await p.getByRole("button", { name: "Edit", exact: true }).first().click();
    const edit = p.getByRole("dialog", { name: "Edit Tantangan" });
    await edit.getByLabel("Judul").fill("Audit UI revisi");
    await edit.getByRole("button", { name: "Simpan Tantangan" }).click();
    await p.getByRole("heading", { name: "Audit UI revisi" }).waitFor();
    await p.getByRole("button", { name: "Detail", exact: true }).first().click();
    await p.getByRole("dialog", { name: "Audit UI revisi" }).getByRole("button", { name: "Tutup dialog" }).click();
    p.once("dialog", dialog => dialog.accept());
    await p.getByRole("button", { name: "Akhiri", exact: true }).first().click();
    await p.getByRole("button", { name: /Selesai \/ berakhir/ }).click();
    await p.getByRole("heading", { name: "Audit UI revisi" }).waitFor();
  });
  await fixture.context.close();
  // Open actual dialogs, not merely their parent pages, at short desktop and mobile heights.
  for (const config of [{width:1280,height:600,theme:"light"},{width:1366,height:641,theme:"dark"},{width:390,height:600,theme:"dark"}]) {
    const {page: modalPage,context: modalContext} = await newPage({...config, signedIn:true, modalFixture:true});
    const label = config.width + "x" + config.height;
    async function assertDialog(saveName) {
      const dialog = modalPage.getByRole("dialog").last();
      await dialog.waitFor({state:"visible"});
      const save = dialog.getByRole("button",{name:saveName,exact:true}).last();
      await save.waitFor({state:"visible"});
      const panel = await dialog.boundingBox();
      assert.ok(panel && panel.x >= -1 && panel.y >= -1 && panel.y+panel.height <= config.height+1 && panel.x+panel.width <= config.width+1, "Dialog clipped: "+JSON.stringify(panel));
      const title = dialog.getByRole("heading").first();
      if(await title.count()){ const header = await title.boundingBox(); assert.ok(header && header.y >= 0 && header.y+header.height <= config.height, "Dialog heading clipped"); }
      const box = await save.boundingBox();
      assert.ok(box && box.x >= -1 && box.y >= -1 && box.y + box.height <= config.height + 1 && box.x + box.width <= config.width + 1, "Save button clipped: " + JSON.stringify(box));
      assert.ok(await save.evaluate(el => {const r=el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}), "Save button covered");
      await modalPage.screenshot({path:"ux-audit-output/modal-"+label+"-"+String(saveName).replace(/[^a-z0-9]/gi,"-")+".png"});
      return dialog;
    }
    await action("monthly budget edit modal "+label, async () => {
      await modalPage.goto(origin+"/budgets"); await heading(modalPage,"Anggaran");
      await modalPage.getByRole("button",{name:"Edit",exact:true}).first().click({timeout:12000});
      const dialog = await assertDialog("Simpan anggaran");
      const name = dialog.getByPlaceholder("Contoh: Kebutuhan Pokok");
      assert.equal(await name.inputValue(),"Anggaran Uji");
      await name.fill("Anggaran Uji revisi");
      await dialog.locator("textarea").fill("Catatan responsif");
      assert.equal(await dialog.locator("textarea").inputValue(),"Catatan responsif");
      await assertDialog("Simpan anggaran");
      await dialog.getByRole("button",{name:"Batal",exact:true}).click();
      await dialog.waitFor({state:"hidden"});
    });
    await action("weekly budget edit modal "+label, async () => {
      await modalPage.goto(origin+"/budgets"); await heading(modalPage,"Anggaran");
      await modalPage.getByRole("button",{name:"Mingguan",exact:true}).click();
      await modalPage.getByRole("button",{name:"Edit Anggaran Mingguan Uji",exact:true}).click({timeout:12000});
      const dialog = await assertDialog("Simpan");
      const name = dialog.getByPlaceholder("Contoh: Makan Harian");
      assert.equal(await name.inputValue(),"Anggaran Mingguan Uji");
      await name.fill("Mingguan revisi");
      await dialog.locator("textarea").fill("Catatan responsif");
      await assertDialog("Simpan");
      await dialog.getByRole("button",{name:"Batal",exact:true}).click();
      await dialog.waitFor({state:"hidden"});
    });
    for(const [path,title,openName,saveName] of [
      ["/accounts","Akun","Tambah Akun","Simpan"],
      ["/debts","Hutang","Tambah Hutang/Piutang","Tambah"],
      ["/goals","Goals","Tambah Goal","Simpan Goal"],
      ["/wishlist","Wishlist","Tambah Wishlist","Tambah Wishlist"],
      ["/subscriptions","Langganan","Tambah Langganan","Simpan"]
    ]) {
      await action("open form "+path+" "+label,async()=>{
        await modalPage.goto(origin+path); await heading(modalPage,title);
        await modalPage.getByRole("button",{name:openName,exact:true}).first().click({timeout:12000});
        const dialog = await assertDialog(saveName);
        await dialog.getByRole("button",{name:"Batal",exact:true}).click();
        await dialog.waitFor({state:"hidden"});
      });
    }
    await modalContext.close();
  }
  const guest = await newPage({ width: 390, theme: "light", signedIn: false });
  await action("forgot password route and mocked recovery submission", async () => {
    const p = guest.page;
    await p.goto(origin + "/auth"); await heading(p, "Masuk ke HematWoi");
    await p.getByRole("link", { name: "Lupa kata sandi?" }).click();
    await heading(p, "Lupa Kata Sandi");
    await p.getByLabel("Email").fill("ux-fixture@example.invalid");
    await p.getByRole("button", { name: "Kirim Tautan Pemulihan" }).click();
    await p.getByText("Jika akun terdaftar", { exact: false }).waitFor();
  });
  await guest.context.close();
} finally {
  await browser.close();
  await writeFile("ux-audit-output/report.json", JSON.stringify(result, null, 2));
  console.log("AUDIT_SUMMARY", JSON.stringify({ routeChecks: result.routes.length, actions: result.actions, warnings: result.warnings, failures: result.failures }));
}
if (result.failures.length) process.exitCode = 1;
