import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Routes,
  Route,
  Navigate,
  Outlet,
  useNavigate,
  useLocation,
} from "react-router-dom";

import AppSidebar from "./layout/AppSidebar";
import MainLayout from "./layout/MainLayout";
import AppTopbar from "./layout/AppTopbar";
import BottomNav from "./components/BottomNav";
import SettingsPanel from "./components/SettingsPanel";
import BootGate from "./components/BootGate";

import Dashboard from "./pages/Dashboard";
import Transactions from "./pages/Transactions";
import Budgets from "./pages/Budgets";
import SalarySimulationPage from "./pages/budgets/simulation/salary/SalarySimulationPage";
import DebtsPage from "./pages/Debts";
import Categories from "./pages/Categories";
import CalendarPage from "./pages/CalendarPage";
import DataPage from "./pages/DataPage";
import TransactionAdd from "./pages/TransactionAdd";
import Subscriptions from "./pages/Subscriptions";
import ReportsPage from "./pages/Reports";
import ReportsProPage from "./pages/reports/ReportsProPage";
import ImportWizard from "./pages/ImportWizard";
import GoalsPage from "./pages/Goals";
import FinancialHealth from "./pages/FinancialHealth";
import SettingsPage from "./pages/SettingsPage";
import ProfilePage from "./pages/Profile";
import AccountsPage from "./pages/AccountsPage";
import AuthLogin from "./pages/AuthLogin";
import RegisterPage from "./pages/RegisterPage";
import AdminPage from "./pages/AdminPage";
import ChallengesPage from "./pages/Challenges.jsx";
import WishlistPage from "./pages/WishlistPage";
import useChallenges from "./hooks/useChallenges.js";
import usePrefersReducedMotion from "./hooks/usePrefersReducedMotion.js";
import { useWidgetAutoSync } from "./hooks/useWidgetAutoSync";
import AuthGuard from "./components/AuthGuard";
import AdminGuard from "./components/AdminGuard";
import { DataProvider } from "./context/DataContext";

import { supabase } from "./lib/supabase";
import { syncGuestToCloud } from "./lib/sync";
import { playChaChing } from "./lib/walletSound";
import {
  listTransactions,
  addTransaction as apiAdd,
  updateTransaction as apiUpdate,
  upsertCategories,
  listCategories as apiListCategories,
} from "./lib/api";
import { removeTransaction as apiDelete } from "./lib/api-transactions";
import {
  clearCloudDataMeta,
  markCloudDataFetched,
  shouldFetchCloudData,
} from "./lib/cloudCache";
import { onDataInvalidation } from "./lib/dataInvalidation";

import CategoryProvider from "./context/CategoryContext";
import ToastProvider, { useToast } from "./context/ToastContext";
import UserProfileProvider from "./context/UserProfileContext.jsx";
import { PrivacyProvider } from "./context/PrivacyContext";
import { loadSubscriptions, findUpcoming } from "./lib/subscriptions";
import { allocateIncome } from "./lib/goals";
import { ModeProvider, useMode } from "./hooks/useMode";
import AuthCallback from "./pages/AuthCallback";
import PasswordRecovery from "./pages/PasswordRecovery";
import NativeGoogleLogin from "./pages/NativeGoogleLogin";
import MobileGoogleCallback from "./routes/MobileGoogleCallback";
import { App as CapacitorApp } from "@capacitor/app";
import {
  isNativePlatform,
  registerNativeDeepLinkHandler,
  setNativeBrandPreference,
  setNativeLastUserPreference,
  setNativeThemePreference,
} from "./lib/native";
import { registerNativeAuthDeeplinkHandler } from "./lib/native-auth";

const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);

function isAllowedInternalHost(hostname) {
  if (!hostname) return false;
  const normalized = hostname.toLowerCase();
  return (
    normalized === "hemat-woi.me" ||
    normalized === "www.hemat-woi.me" ||
    normalized.endsWith(".hemat-woi.me") ||
    normalized.endsWith(".vercel.app")
  );
}

function resolveInternalRouteFromUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const protocol = parsed.protocol.toLowerCase();
    const hostname = parsed.hostname?.toLowerCase() ?? "";
    const path = parsed.pathname || "/";
    const search = parsed.search || "";
    const route = (path.startsWith("/") ? path : `/${path}`) + search;
    if (protocol === "app:" && hostname === "hematwoi") {
      return route;
    }
    if (protocol === "https:" && isAllowedInternalHost(hostname)) {
      return route;
    }
  } catch (error) {
    console.warn("[deeplink] Failed to parse url", error);
  }
  return null;
}

const defaultCategories = {
  income: ["Gaji", "Bonus", "Lainnya"],
  expense: [
    "Makan",
    "Transport",
    "Belanja",
    "Tagihan",
    "Tabungan",
    "Kesehatan",
    "Hiburan",
    "Lainnya",
  ],
};

const BRAND_PRESETS = {
  blue: { h: 211, s: 92, l: 60 },
  teal: { h: 174, s: 70, l: 50 },
  violet: { h: 262, s: 83, l: 67 },
  amber: { h: 38, s: 92, l: 50 },
  rose: { h: 347, s: 77, l: 60 },
};

const CLOUD_CACHE_KEYS = {
  categories: "categories",
  transactions: "transactions",
  budgets: "budgets",
  budgetStatus: "budget-status",
};

const CLOUD_FETCH_TTL = {
  categories: 30 * 60 * 1000,
  transactions: 5 * 60 * 1000,
  budgets: 15 * 60 * 1000,
  budgetStatus: 10 * 60 * 1000,
};

function normalizeBudgetRecord(budget, overrides = {}) {
  if (!budget) return null;

  const {
    amount,
    amount_planned,
    carryover,
    carryover_enabled,
    note,
    notes,
    limit,
    cap,
    month,
    ...rest
  } = budget;

  const {
    amount_planned: overridePlanned,
    carryover_enabled: overrideCarryover,
    notes: overrideNotes,
    month: overrideMonth,
    ...extra
  } = overrides;

  const plannedSource =
    overridePlanned ?? amount_planned ?? amount ?? limit ?? cap ?? 0;
  const plannedValue = Number(plannedSource);
  const normalizedPlanned = Number.isFinite(plannedValue)
    ? plannedValue
    : 0;

  const carryoverSource =
    overrideCarryover ?? carryover_enabled ?? carryover ?? false;
  const normalizedCarryover =
    typeof carryoverSource === "string"
      ? carryoverSource === "true"
      : Boolean(carryoverSource);

  const resolvedNotes = overrideNotes ?? notes ?? note ?? null;

  const monthSource = overrideMonth ?? month;
  const normalizedMonth = monthSource ? String(monthSource).slice(0, 7) : null;

  return {
    ...rest,
    ...extra,
    month: normalizedMonth,
    amount_planned: normalizedPlanned,
    carryover_enabled: normalizedCarryover,
    notes: resolvedNotes,
  };
}

function loadInitial() {
  try {
    const raw = localStorage.getItem("hematwoi:v3");
    if (!raw)
      return {
        txs: [],
        cat: defaultCategories,
        budgets: [],
        goals: [],
        envelopes: [],
        budgetStatus: [],
      };
    const parsed = JSON.parse(raw);
    return {
      txs: parsed.txs || [],
      cat: parsed.cat || defaultCategories,
      budgets: Array.isArray(parsed.budgets)
        ? parsed.budgets
            .map((item) => normalizeBudgetRecord(item))
            .filter(Boolean)
        : [],
      goals: parsed.goals || [],
      envelopes: parsed.envelopes || [],
      budgetStatus: Array.isArray(parsed.budgetStatus)
        ? parsed.budgetStatus
        : [],
    };
  } catch {
    return {
      txs: [],
      cat: defaultCategories,
      budgets: [],
      goals: [],
      envelopes: [],
      budgetStatus: [],
    };
  }
}

function ProtectedAppContainer({
  theme,
  setTheme,
  brand,
  setBrand,
}) {
  const location = useLocation();
  const prefersReducedMotion = usePrefersReducedMotion();
  const hideNav = ["/transaction/add", "/transactions/new", "/add"].includes(location.pathname);
  const previousPathnameRef = useRef(location.pathname);

  useEffect(() => {
    if (previousPathnameRef.current === location.pathname) {
      return;
    }
    previousPathnameRef.current = location.pathname;

    const frame = requestAnimationFrame(() => {
      const behavior = prefersReducedMotion ? "auto" : "smooth";
      const scroller = document.getElementById("main");

      if (location.hash) {
        const target = document.getElementById(location.hash.slice(1));
        if (target) {
          target.scrollIntoView({ behavior, block: "start" });
          return;
        }
      }

      if (scroller) {
        scroller.scrollTo({ top: 0, behavior });
        return;
      }

      window.scrollTo({ top: 0, behavior });
    });

    return () => cancelAnimationFrame(frame);
  }, [
    location.pathname,
    location.hash,
    prefersReducedMotion,
  ]);

  return (
    <MainLayout
      hideSidebar={hideNav}
      sidebar={
        !hideNav ? (
          <AppSidebar
            theme={theme}
            setTheme={setTheme}
            brand={brand}
            setBrand={setBrand}
          />
        ) : null
      }
      topbar={
        <AppTopbar focusedForm={hideNav} />
      }
    >
      <div className={hideNav ? "flex min-h-full flex-col" : "flex min-h-full flex-col pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0"}>
        <div className="mx-auto w-full min-w-0 max-w-[1440px] px-2 py-4 sm:px-4 sm:py-6 xl:px-6 xl:py-8">
          <Outlet />
        </div>
      </div>
      {!hideNav && <BottomNav />}
    </MainLayout>
  );
}

function AppShell({ prefs, setPrefs }) {
  const { mode, setMode } = useMode();
  const [data, setData] = useState(loadInitial);
  const [filter, setFilter] = useState({
    type: "all",
    q: "",
    month: "all",
    category: "all",
    sort: "date-desc",
  });
  const currentMonth = new Date().toISOString().slice(0, 7);
  const storedTheme = () => {
    try {
      const t = JSON.parse(localStorage.getItem('hwTheme') || '{}');
      return t.mode || 'system';
    } catch {
      return 'system';
    }
  };
  const storedBrand = () => {
    try {
      const t = JSON.parse(localStorage.getItem('hwTheme') || '{}');
      return t.brand || BRAND_PRESETS.violet;
    } catch {
      return BRAND_PRESETS.violet;
    }
  };
  const [theme, setTheme] = useState(storedTheme);
  const [brand, setBrand] = useState(storedBrand);
  useEffect(() => {
    const syncThemeFromSettings = (event) => {
      const next = typeof event.detail === "string" ? event.detail : event.detail?.mode;
      if (next === "dark" || next === "light" || next === "system") setTheme(next);
    };
    window.addEventListener("hw:theme-mode", syncThemeFromSettings);
    window.addEventListener("hematwoi:theme-mode-updated", syncThemeFromSettings);
    return () => {
      window.removeEventListener("hw:theme-mode", syncThemeFromSettings);
      window.removeEventListener("hematwoi:theme-mode-updated", syncThemeFromSettings);
    };
  }, []);

  useEffect(() => {
    const applyDisplayPrefs = () => {
      try {
        const prefs = JSON.parse(localStorage.getItem("hw:prefs") || "{}");
        document.documentElement.dataset.density = prefs.density === "compact" ? "compact" : "comfortable";
      } catch { /* use default density */ }
    };
    applyDisplayPrefs();
    window.addEventListener("hw:display-preferences", applyDisplayPrefs);
    return () => window.removeEventListener("hw:display-preferences", applyDisplayPrefs);
  }, []);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sessionUser, setSessionUser] = useState(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [profileSyncEnabled, setProfileSyncEnabled] = useState(true);
  const syncedUsersRef = useRef(new Set());
  const budgetRetryTimeoutRef = useRef(null);
  const budgetRetryVisibilityHandlerRef = useRef(null);
  const budgetRetryOnlineHandlerRef = useRef(null);
  const budgetRetryAttemptRef = useRef(0);
  const lastCloudUserRef = useRef(null);
  const syncGuestData = useCallback(async (userId) => {
    if (!userId) return;
    if (syncedUsersRef.current.has(userId)) return;
    try {
      await syncGuestToCloud(supabase, userId);
      syncedUsersRef.current.add(userId);
    } catch (error) {
      console.error('Gagal memindahkan data lokal ke cloud', error);
      syncedUsersRef.current.delete(userId);
    }
  }, []);
  const useCloud = mode === "online";
  useEffect(() => {
    if (!useCloud) {
      clearCloudDataMeta();
    }
  }, [useCloud]);
  const [catMeta, setCatMeta] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("hematwoi:v3:catMeta")) || {};
    } catch {
      return {};
    }
  });
  const [catMap, setCatMap] = useState({});
  const categoryNameById = useCallback(
    (id) => {
      if (!id) return null;
      for (const [name, value] of Object.entries(catMap)) {
        if (value === id) return name;
      }
      return null;
    },
    [catMap]
  );
  const [rules, setRules] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("hematwoi:v3:rules")) || {};
    } catch {
      return {};
    }
  });
  const [allocRules] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("hematwoi:v3:alloc")) || {
          goals: {},
          envelopes: {},
        }
      );
    } catch {
      return { goals: {}, envelopes: {} };
    }
  });
  const { addToast } = useToast();
  const { challenges, addChallenge, updateChallenge, removeChallenge } =
    useChallenges(data.txs);
  window.__hw_prefs = prefs;

  useEffect(() => {
    const currentId = sessionUser?.id ?? null;
    if (lastCloudUserRef.current !== currentId) {
      clearCloudDataMeta();
      lastCloudUserRef.current = currentId;
    }
  }, [sessionUser]);

  const navigate = useNavigate();

  useEffect(() => {
    if (!isNativePlatform()) return;
    const unregister = registerNativeAuthDeeplinkHandler((result) => {
      if (result.redirectPath) {
        navigate(result.redirectPath, { replace: true });
      }
      if (result.success) {
        addToast('Berhasil login dengan Google.', 'success');
      } else if (result.errorMessage) {
        addToast(result.errorMessage, 'error');
      }
    });
    return unregister;
  }, [navigate, addToast]);

  useEffect(() => {
    if (!isNativePlatform()) return;
    const unregister = registerNativeDeepLinkHandler(async (url) => {
      if (!url) return false;
      let parsed;
      try {
        parsed = new URL(url);
      } catch (error) {
        console.warn('[widget] Invalid deeplink url', error);
        return false;
      }
      if (parsed.protocol !== 'app:' || parsed.hostname !== 'hematwoi') {
        return false;
      }
      const path = parsed.pathname || '/';
      if (path === '/calendar') {
        const date = parsed.searchParams.get('d');
        const target = date ? `/calendar?d=${encodeURIComponent(date)}` : '/calendar';
        navigate(target, { replace: false });
        return true;
      }
      if (path === '/transactions/new') {
        navigate('/transaction/add', { replace: false });
        return true;
      }
      return false;
    });
    return unregister;
  }, [navigate]);

  useEffect(() => {
    if (!isNativePlatform()) return;
    let listener;
    const register = async () => {
      try {
        listener = await CapacitorApp.addListener('appUrlOpen', ({ url }) => {
          const route = resolveInternalRouteFromUrl(url);
          if (!route) return;
          navigate(route, { replace: false });
        });
      } catch (error) {
        console.error('[deeplink] Failed to register appUrlOpen listener', error);
      }
    };
    void register();
    return () => {
      if (listener && typeof listener.remove === 'function') {
        try {
          const removal = listener.remove();
          if (removal && typeof removal.catch === 'function') {
            removal.catch(() => {});
          }
        } catch (error) {
          console.warn('[deeplink] Failed to remove appUrlOpen listener', error);
        }
      }
    };
  }, [navigate]);


  const handleProfileSyncError = useCallback(
    (error, context) => {
      if (!error) return false;
      const code = error.code;
      const status = error.status ?? error.statusCode;
      const message = String(error.message || "").toLowerCase();
      const mentionsProfiles = message.includes("profile");
      const notFoundMessage =
        message.includes("not found") ||
        message.includes("does not exist") ||
        message.includes("unknown");
      const isMissingTable =
        code === "42P01" ||
        code === "PGRST116" ||
        code === "PGRST114" ||
        status === 404 ||
        (mentionsProfiles && notFoundMessage);
      if (isMissingTable) {
        if (profileSyncEnabled) {
          console.warn(
            `Menonaktifkan sinkronisasi profil karena tabel Supabase tidak tersedia (${context || "profiles"})`,
            error
          );
          setProfileSyncEnabled(false);
        }
        return true;
      }
      return false;
    },
    [profileSyncEnabled]
  );

  useEffect(() => {
    let isMounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!isMounted) return;
        const session = data.session ?? null;
        if (session?.user) {
          try {
            localStorage.setItem("hw:connectionMode", "online");
            localStorage.setItem("hw:mode", "online");
          } catch {
            /* ignore */
          }
          setMode("online");
          void syncGuestData(session.user.id);
        } else {
          syncedUsersRef.current.clear();
        }
        setSessionUser(session?.user ?? null);
        setSessionChecked(true);
      })
      .catch(() => {
        if (!isMounted) return;
        setSessionUser(null);
        setSessionChecked(true);
        syncedUsersRef.current.clear();
      });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      setSessionUser(session?.user ?? null);
      setSessionChecked(true);
      if (event === "SIGNED_IN") {
        try {
          localStorage.setItem("hw:connectionMode", "online");
          localStorage.setItem("hw:mode", "online");
        } catch {
          /* ignore */
        }
        setMode("online");
        if (session?.user?.id) {
          void syncGuestData(session.user.id);
        }
      }
      if (event === "SIGNED_OUT") {
        syncedUsersRef.current.clear();
      }
    });
    return () => {
      isMounted = false;
      sub.subscription?.unsubscribe();
    };
  }, [setMode, syncGuestData]);

  useEffect(() => {
    if (sessionChecked && !sessionUser && mode === "online") {
      setMode("local");
    }
  }, [sessionChecked, sessionUser, mode, setMode]);

  useEffect(() => {
    if (!isNativePlatform()) return;
    void setNativeLastUserPreference(sessionUser?.id ?? null);
  }, [sessionUser]);

  useEffect(() => {
    const root = document.documentElement;
    const sysDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const mode = theme === 'system' ? (sysDark ? 'dark' : 'light') : theme;
    root.setAttribute('data-theme', mode);
    localStorage.setItem('hwTheme', JSON.stringify({ mode: theme, brand }));
  }, [theme, brand]);

  useEffect(() => {
    if (!isNativePlatform()) return;
    void setNativeThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const root = document.documentElement;
    root.style.setProperty('--brand-h', String(brand.h));
    root.style.setProperty('--brand-s', `${brand.s}%`);
    root.style.setProperty('--brand-l', `${brand.l}%`);

    const currentTheme = root.getAttribute('data-theme') ?? 'light';
    const isDark = currentTheme === 'dark';

    const hoverLightness = clamp(brand.l + (isDark ? 6 : -7), isDark ? 18 : 8, isDark ? 96 : 92);
    const activeLightness = clamp(brand.l + (isDark ? 10 : -12), isDark ? 15 : 6, isDark ? 98 : 88);
    const softLightness = clamp(brand.l + 32, 70, 96);
    const ringLightness = clamp(brand.l + (isDark ? 4 : -14), 0, 100);

    root.style.setProperty('--color-primary-hover', `${brand.h} ${brand.s}% ${hoverLightness}%`);
    root.style.setProperty('--color-primary-active', `${brand.h} ${brand.s}% ${activeLightness}%`);
    root.style.setProperty('--color-primary-soft', `${brand.h} ${brand.s}% ${softLightness}%`);
    root.style.setProperty('--brand-soft', `hsl(${brand.h} ${brand.s}% ${softLightness}%)`);
    root.style.setProperty('--brand-ring', `hsl(${brand.h} ${brand.s}% ${ringLightness}%)`);
    root.style.setProperty('--brand', `hsl(${brand.h} ${brand.s}% ${brand.l}%)`);

    const useDarkForeground = brand.l > 70;
    root.style.setProperty(
      '--color-primary-foreground',
      useDarkForeground ? '0 0% 10%' : '0 0% 100%'
    );
    root.style.setProperty(
      '--brand-foreground',
      useDarkForeground ? '#0b1220' : '#ffffff'
    );
  }, [brand, theme]);

  useEffect(() => {
    const preset = BRAND_PRESETS[prefs.accent];
    if (preset) setBrand(preset);
  }, [prefs.accent]);

  useEffect(() => {
    if (!isNativePlatform()) return;
    void setNativeBrandPreference(brand, prefs.accent);
  }, [brand, prefs.accent]);

  const handleBrandChange = useCallback(
    (nextBrand) => {
      setBrand(nextBrand);
      setPrefs((prev) => {
        const matchedEntry = Object.entries(BRAND_PRESETS).find(
          ([, preset]) =>
            preset.h === nextBrand?.h &&
            preset.s === nextBrand?.s &&
            preset.l === nextBrand?.l
        );

        if (!matchedEntry) return prev;

        const [accent] = matchedEntry;
        if (prev.accent === accent) return prev;

        return {
          ...prev,
          accent,
        };
      });
    },
    [setBrand, setPrefs]
  );

  useEffect(() => {
    localStorage.setItem("hematwoi:v3:prefs", JSON.stringify(prefs));
    window.__hw_prefs = prefs;
  }, [prefs]);

  useEffect(() => {
    async function loadProfile() {
      if (!useCloud || !sessionUser || !profileSyncEnabled) return;
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("preferences")
          .eq("id", sessionUser.id)
          .maybeSingle();
        if (error) {
          if (!handleProfileSyncError(error, "load")) {
            console.error("Gagal memuat preferensi profil", error);
          }
          return;
        }
        if (data?.preferences) {
          const p = data.preferences || {};
          if (p.theme) setTheme(p.theme);
          setPrefs((prev) => ({ ...prev, ...p }));
        }
      } catch (err) {
        console.error("Gagal memuat preferensi profil", err);
      }
    }
    loadProfile();
  }, [useCloud, sessionUser, setPrefs, profileSyncEnabled, handleProfileSyncError]);

  useEffect(() => {
    async function saveProfile() {
      if (!useCloud || !sessionUser || !profileSyncEnabled) return;
      try {
        const preferences = { ...prefs, theme };
        const { error } = await supabase
          .from("profiles")
          .upsert({ id: sessionUser.id, preferences })
          .select("id")
          .maybeSingle();
        if (error && !handleProfileSyncError(error, "save")) {
          console.error("Gagal menyimpan preferensi profil", error);
        }
      } catch (err) {
        console.error("Gagal menyimpan preferensi profil", err);
      }
    }
    saveProfile();
  }, [theme, prefs, useCloud, sessionUser, profileSyncEnabled, handleProfileSyncError]);

  useEffect(() => {
    const applied = sessionStorage.getItem("hw:applied-default-month");
    if (applied) return;
    const now = new Date();
    const current = now.toISOString().slice(0, 7);
    const last = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      .toISOString()
      .slice(0, 7);
    if (prefs.defaultMonth === "current")
      setFilter((f) => ({ ...f, month: current }));
    else if (prefs.defaultMonth === "last")
      setFilter((f) => ({ ...f, month: last }));
    sessionStorage.setItem("hw:applied-default-month", "1");
  }, [prefs.defaultMonth]);

  useEffect(() => {
    const open = () => setSettingsOpen(true);
    window.addEventListener("hw:open-settings", open);
    return () => window.removeEventListener("hw:open-settings", open);
  }, []);

  useEffect(() => {
    localStorage.setItem("hematwoi:v3", JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    localStorage.setItem("hematwoi:v3:catMeta", JSON.stringify(catMeta));
  }, [catMeta]);

  useEffect(() => {
    localStorage.setItem("hematwoi:v3:rules", JSON.stringify(rules));
  }, [rules]);

  useEffect(() => {
    localStorage.setItem("hematwoi:v3:alloc", JSON.stringify(allocRules));
  }, [allocRules]);

  const fetchCategoriesCloud = useCallback(async () => {
    try {
      const rows = await apiListCategories();
      const map = {};
      const meta = {};
      const incomeRows = [];
      const expenseRows = [];
      (rows || []).forEach((r) => {
        if (!r?.name) return;
        map[r.name] = r.id;
        meta[r.name] = {
          color: r.color || "#64748b",
          type: r.type,
          sort: r.order_index ?? 0,
        };
        if (r.type === "income") incomeRows.push(r);
        else expenseRows.push(r);
      });
      const sortByOrder = (a, b) => {
        const orderA = a.order_index ?? 0;
        const orderB = b.order_index ?? 0;
        if (orderA !== orderB) return orderA - orderB;
        return a.name.localeCompare(b.name);
      };
      incomeRows.sort(sortByOrder);
      expenseRows.sort(sortByOrder);
      setCatMap(map);
      setCatMeta(meta);
      setData((d) => ({
        ...d,
        cat: {
          income: incomeRows.map((r) => r.name),
          expense: expenseRows.map((r) => r.name),
        },
      }));
      return true;
    } catch (e) {
      console.error("fetch categories failed", e);
      return false;
    }
  }, []);

  const fetchTxsCloud = useCallback(async () => {
    try {
      const res = await listTransactions({ pageSize: 1000 });
      setData((d) => ({ ...d, txs: res.rows || [] }));
      return true;
    } catch (e) {
      console.error("fetch transactions failed", e);
      return false;
    }
  }, []);

  const fetchBudgetsCloud = useCallback(async () => {
    try {
      if (!sessionUser) return false;
      const { data: rows, error } = await supabase
        .from("budgets")
        .select("id, month, amount_planned:planned, carryover_enabled, notes, category_id")
        .eq("user_id", sessionUser.id)
        .order("month", { ascending: false });
      if (error) throw error;
      const categoriesById = {};
      const missingIds = [];
      (rows || []).forEach((row) => {
        if (!row?.category_id) return;
        if (!categoryNameById(row.category_id)) {
          missingIds.push(row.category_id);
        }
      });
      const uniqueMissing = Array.from(new Set(missingIds));
      if (uniqueMissing.length) {
        const { data: catRows, error: catError } = await supabase
          .from("categories")
          .select("id, name")
          .eq("user_id", sessionUser.id)
          .in("id", uniqueMissing);
        if (!catError && Array.isArray(catRows)) {
          catRows.forEach((item) => {
            if (item?.id && item?.name) {
              categoriesById[item.id] = item.name;
            }
          });
        }
      }
      if (Object.keys(categoriesById).length) {
        setCatMap((prev) => {
          const next = { ...prev };
          Object.entries(categoriesById).forEach(([id, name]) => {
            if (name && !next[name]) next[name] = id;
          });
          return next;
        });
      }
      const mapped = (rows || [])
        .map((row) => {
          const categoryLabel =
            (row?.category_id &&
              (categoryNameById(row.category_id) ||
                categoriesById[row.category_id])) ||
            row?.category ||
            row?.category_name ||
            "Tanpa kategori";
          return normalizeBudgetRecord(row, { category: categoryLabel });
        })
        .filter(Boolean);
      setData((d) => ({ ...d, budgets: mapped }));
      budgetRetryAttemptRef.current = 0;
      return true;
    } catch (e) {
      console.error("fetch budgets failed", e);
      const isAbortError = e?.name === "AbortError";
      const message = typeof e?.message === "string" ? e.message : "";
      const isFailedToFetch =
        e instanceof TypeError && message.toLowerCase().includes("failed to fetch");
      if (isFailedToFetch && typeof document !== "undefined") {
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        if (budgetRetryTimeoutRef.current) {
          clearTimeout(budgetRetryTimeoutRef.current);
          budgetRetryTimeoutRef.current = null;
        }
        if (budgetRetryVisibilityHandlerRef.current) {
          document.removeEventListener(
            "visibilitychange",
            budgetRetryVisibilityHandlerRef.current
          );
          budgetRetryVisibilityHandlerRef.current = null;
        }
        if (offline) {
          addToast(
            "Gagal memuat data anggaran: Tidak ada koneksi internet. Kami akan mencoba lagi setelah tersambung.",
            "error"
          );
          if (!budgetRetryOnlineHandlerRef.current) {
            const onlineHandler = () => {
              window.removeEventListener("online", onlineHandler);
              budgetRetryOnlineHandlerRef.current = null;
              budgetRetryAttemptRef.current = 0;
              console.warn("[HW][budget] back online, retrying fetchBudgetsCloud");
              void fetchBudgetsCloud();
            };
            budgetRetryOnlineHandlerRef.current = onlineHandler;
            window.addEventListener("online", onlineHandler);
            console.warn("[HW][budget] offline, deferring retry until online");
          }
          return false;
        }
        const attempt = budgetRetryAttemptRef.current + 1;
        budgetRetryAttemptRef.current = attempt;
        const baseDelay = Math.min(30000, 2000 * 2 ** Math.min(attempt - 1, 4));
        const delay = baseDelay + Math.floor(Math.random() * 500);
        const retryFetch = () => {
          budgetRetryTimeoutRef.current = null;
          console.warn("[HW][budget] retrying fetchBudgetsCloud", {
            attempt,
            delayMs: delay,
          });
          void fetchBudgetsCloud();
        };
        if (document.visibilityState === "visible") {
          console.warn("[HW][budget] scheduling retry for fetchBudgetsCloud", {
            attempt,
            delayMs: delay,
          });
          budgetRetryTimeoutRef.current = setTimeout(retryFetch, delay);
        } else {
          const handler = () => {
            if (document.visibilityState === "visible") {
              document.removeEventListener("visibilitychange", handler);
              budgetRetryVisibilityHandlerRef.current = null;
              console.warn("[HW][budget] resuming retry after visibility change", {
                attempt,
                delayMs: delay,
              });
              retryFetch();
            }
          };
          budgetRetryVisibilityHandlerRef.current = handler;
          document.addEventListener("visibilitychange", handler);
        }
        return false;
      }
      if (isAbortError) return false;
      if (message && message.toLowerCase().includes("failed to fetch")) {
        return false;
      }
      const detail = message ? `: ${message}` : "";
      addToast(`Gagal memuat data anggaran${detail}`, "error");
      return false;
    }
  }, [sessionUser, categoryNameById, addToast]);

  useEffect(() => {
    return () => {
      if (budgetRetryTimeoutRef.current) {
        clearTimeout(budgetRetryTimeoutRef.current);
        budgetRetryTimeoutRef.current = null;
      }
      if (budgetRetryOnlineHandlerRef.current) {
        window.removeEventListener("online", budgetRetryOnlineHandlerRef.current);
        budgetRetryOnlineHandlerRef.current = null;
      }
      if (
        typeof document !== "undefined" &&
        budgetRetryVisibilityHandlerRef.current
      ) {
        document.removeEventListener(
          "visibilitychange",
          budgetRetryVisibilityHandlerRef.current
        );
        budgetRetryVisibilityHandlerRef.current = null;
      }
    };
  }, []);

  const fetchBudgetStatusCloud = useCallback(async () => {
    if (!sessionUser) return false;
    const toNumber = (value) => {
      const parsed = Number.parseFloat(value ?? 0);
      return Number.isFinite(parsed) ? parsed : 0;
    };
    try {
      const { data: rows, error } = await supabase
        .from("v_budget_status_month")
        .select("category_name, amount_planned, actual, pct")
        .order("pct", { ascending: false });
      if (error) throw error;
      const mapped = (rows || []).map((row) => ({
        category: row?.category_name || "Tanpa kategori",
        planned: toNumber(row?.amount_planned),
        actual: toNumber(row?.actual),
        pct: toNumber(row?.pct),
      }));
      setData((d) => ({ ...d, budgetStatus: mapped }));
      return true;
    } catch (e) {
      console.error("fetch budget status failed", e);
      setData((d) => ({ ...d, budgetStatus: [] }));
      return false;
    }
  }, [sessionUser]);

  const hasCategoryData = useMemo(() => {
    const income = Array.isArray(data.cat?.income) ? data.cat.income.length : 0;
    const expense = Array.isArray(data.cat?.expense) ? data.cat.expense.length : 0;
    return income + expense > 0;
  }, [data.cat]);
  const hasTransactionData = useMemo(() => data.txs.length > 0, [data.txs]);
  const hasBudgetData = useMemo(() => data.budgets.length > 0, [data.budgets]);
  const hasBudgetStatusData = useMemo(
    () => data.budgetStatus.length > 0,
    [data.budgetStatus]
  );

  const maybeFetchCloud = useCallback(
    async (
      key,
      fetcher,
      { hasData = false, ttl = 5 * 60 * 1000, force = false } = {}
    ) => {
      if (!force) {
        if (
          typeof document !== "undefined" &&
          document.visibilityState === "hidden"
        ) {
          return false;
        }
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          return false;
        }
        if (hasData && !shouldFetchCloudData(key, ttl)) {
          return false;
        }
      }
      const success = await fetcher();
      if (success) {
        markCloudDataFetched(key);
      }
      return success;
    },
    []
  );

  const refreshCloudData = useCallback(
    async ({ force = false } = {}) => {
      if (!useCloud || !sessionUser) return;
      await maybeFetchCloud(CLOUD_CACHE_KEYS.categories, fetchCategoriesCloud, {
        hasData: hasCategoryData,
        ttl: CLOUD_FETCH_TTL.categories,
        force,
      });
      await maybeFetchCloud(CLOUD_CACHE_KEYS.transactions, fetchTxsCloud, {
        hasData: hasTransactionData,
        ttl: CLOUD_FETCH_TTL.transactions,
        force,
      });
      await maybeFetchCloud(CLOUD_CACHE_KEYS.budgets, fetchBudgetsCloud, {
        hasData: hasBudgetData,
        ttl: CLOUD_FETCH_TTL.budgets,
        force,
      });
      await maybeFetchCloud(
        CLOUD_CACHE_KEYS.budgetStatus,
        fetchBudgetStatusCloud,
        {
          hasData: hasBudgetStatusData,
          ttl: CLOUD_FETCH_TTL.budgetStatus,
          force,
        }
      );
    },
    [
      useCloud,
      sessionUser,
      hasCategoryData,
      hasTransactionData,
      hasBudgetData,
      hasBudgetStatusData,
      maybeFetchCloud,
      fetchCategoriesCloud,
      fetchTxsCloud,
      fetchBudgetsCloud,
      fetchBudgetStatusCloud,
    ]
  );

  useEffect(() => {
    if (!useCloud || !sessionUser) return;
    void refreshCloudData();
  }, [useCloud, sessionUser, refreshCloudData]);

  useEffect(() => {
    if (!useCloud || !sessionUser) return;
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshCloudData();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [useCloud, sessionUser, refreshCloudData]);

  useEffect(() => {
    if (!useCloud || !sessionUser) return;
    const handleOnline = () => {
      void refreshCloudData();
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [useCloud, sessionUser, refreshCloudData]);

  useEffect(() => {
    const unsubscribe = onDataInvalidation((detail) => {
      if (!detail) return;
      if (detail.entity === "transactions" && Array.isArray(detail.ids)) {
        const idSet = new Set(detail.ids.map((id) => String(id)));
        setData((d) => ({
          ...d,
          txs: d.txs.filter((tx) => !idSet.has(String(tx.id))),
        }));
      }
      if (detail.entity === "budgets" && Array.isArray(detail.ids)) {
        const idSet = new Set(detail.ids.map((id) => String(id)));
        setData((d) => ({
          ...d,
          budgets: d.budgets.filter((row) => !idSet.has(String(row.id))),
        }));
      }
      if (detail.entity === "goals" && Array.isArray(detail.ids)) {
        const idSet = new Set(detail.ids.map((id) => String(id)));
        setData((d) => ({
          ...d,
          goals: d.goals.filter((row) => !idSet.has(String(row.id))),
        }));
      }
      if (useCloud && sessionUser) {
        void refreshCloudData({ force: true });
      }
    });
    return () => unsubscribe();
  }, [refreshCloudData, sessionUser, useCloud]);

  const addTx = async (tx) => {
    const alreadyPersisted = Boolean(tx && tx.__persisted);
    const payloadTx = alreadyPersisted ? { ...tx } : tx;
    if (alreadyPersisted) {
      delete payloadTx.__persisted;
    }
    const categoryId =
      payloadTx.category_id ??
      (payloadTx.category ? catMap[payloadTx.category] ?? null : null);
    const resolvedNote = payloadTx.notes ?? payloadTx.note ?? "";
    const receiptsPayload = Array.isArray(payloadTx.receipts) ? payloadTx.receipts : [];
    const merchantLabel = payloadTx.merchant_name ?? payloadTx.merchant ?? null;
    const accountLabel = payloadTx.account_name ?? payloadTx.account ?? null;
    const toAccountLabel = payloadTx.to_account_name ?? payloadTx.to_account ?? null;
    const baseCategoryName =
      payloadTx.category ?? payloadTx.category_name ?? categoryNameById(categoryId);

    const pushRecord = (record) => {
      const normalized = {
        ...record,
        amount: Number(record.amount ?? payloadTx.amount ?? 0),
      };
      setData((d) => {
        let goals = d.goals;
        let envelopes = d.envelopes;
        if (normalized.type === "income") {
          const alloc = allocateIncome(
            normalized.amount,
            d.goals,
            d.envelopes,
            allocRules
          );
          goals = alloc.goals;
          envelopes = alloc.envelopes;
        }
        return {
          ...d,
          txs: [normalized, ...d.txs],
          goals,
          envelopes,
        };
      });
      return normalized;
    };

    if (alreadyPersisted) {
      pushRecord({
        ...payloadTx,
        category: baseCategoryName,
        category_id: payloadTx.category_id ?? categoryId,
        note: payloadTx.note ?? resolvedNote,
        merchant: payloadTx.merchant ?? merchantLabel,
        account: payloadTx.account ?? accountLabel,
        to_account: payloadTx.to_account ?? toAccountLabel,
        receipts: receiptsPayload,
      });
    } else if (useCloud && sessionUser) {
      try {
        const saved = await apiAdd({
          date: payloadTx.date,
          type: payloadTx.type,
          amount: payloadTx.amount,
          notes: resolvedNote,
          title: payloadTx.title ?? null,
          category_id: categoryId || null,
          account_id: payloadTx.account_id || null,
          to_account_id: payloadTx.type === "transfer" ? payloadTx.to_account_id || null : null,
          merchant_id: payloadTx.merchant_id || null,
          receipts: receiptsPayload,
        });
        const resolvedCategory =
          baseCategoryName ??
          saved.category ??
          categoryNameById(saved.category_id) ??
          null;
        if (resolvedCategory && saved.category_id && !catMap[resolvedCategory]) {
          setCatMap((prev) => ({ ...prev, [resolvedCategory]: saved.category_id }));
        }
        pushRecord({
          ...saved,
          category: resolvedCategory,
          note: saved.note ?? resolvedNote,
          merchant: saved.merchant ?? merchantLabel,
          account: saved.account ?? accountLabel,
          to_account: saved.to_account ?? toAccountLabel,
        });
      } catch (e) {
        addToast("Gagal menambah transaksi: " + (e?.message || "Silakan coba lagi."), "error");
        return false;
      }
    } else {
      pushRecord({
        ...payloadTx,
        id: uid(),
        category: baseCategoryName,
        category_id: categoryId,
        note: resolvedNote,
        merchant: merchantLabel,
        account: accountLabel,
        to_account: toAccountLabel,
        receipts: receiptsPayload,
      });
    }

    if (categoryId && baseCategoryName && !catMap[baseCategoryName]) {
      setCatMap((prev) => ({ ...prev, [baseCategoryName]: categoryId }));
    }

    if (prefs.walletSound) playChaChing();
    return true;
  };

  const updateTx = async (id, patch) => {
    if (useCloud && sessionUser) {
      try {
        const payload = { ...patch };
        if (payload.category && catMap[payload.category]) {
          payload.category_id = catMap[payload.category];
        }
        if ("category_id" in payload) {
          payload.category_id = payload.category_id || null;
        }
        if ("account_id" in payload) {
          payload.account_id = payload.account_id || null;
        }
        if ("merchant_id" in payload) {
          payload.merchant_id = payload.merchant_id || null;
        }
        if ("parent_id" in payload) {
          payload.parent_id = payload.parent_id || null;
        }
        if ("transfer_group_id" in payload) {
          payload.transfer_group_id =
            payload.type === "transfer" ? payload.transfer_group_id || null : null;
        }
        if ("to_account_id" in payload) {
          payload.to_account_id =
            payload.type === "transfer" ? payload.to_account_id || null : null;
        }
        const saved = await apiUpdate(id, payload);
        const res = { ...saved, category: saved.category };
        setData((d) => ({
          ...d,
          txs: d.txs.map((t) => (t.id === id ? res : t)),
        }));
      } catch (e) {
        alert("Gagal mengupdate transaksi: " + e.message);
      }
    } else {
      setData((d) => ({
        ...d,
        txs: d.txs.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    }
  };

  const removeTx = async (id) => {
    if (useCloud && sessionUser) {
      try {
        await apiDelete(id);
        setData((d) => ({ ...d, txs: d.txs.filter((t) => t.id !== id) }));
      } catch (e) {
        alert("Gagal menghapus transaksi: " + e.message);
      }
    } else {
      setData((d) => ({ ...d, txs: d.txs.filter((t) => t.id !== id) }));
    }
  };

  const saveCategories = async (payload) => {
    setData((d) => ({ ...d, cat: payload }));
    if (useCloud && sessionUser) {
      try {
        const rows = await upsertCategories(payload);
        const map = {};
        rows.forEach((r) => (map[r.name] = r.id));
        setCatMap(map);
      } catch (e) {
        alert("Gagal menyimpan kategori: " + e.message);
      }
    }
  };

  useEffect(() => {
    const subs = loadSubscriptions();
    const upcoming = findUpcoming(subs);
    upcoming.forEach(({ sub, days }) => {
      if (days === 7) {
        addToast(`Langganan ${sub.name} jatuh tempo dalam 7 hari`);
      } else if (days === 1) {
        addToast(`Langganan ${sub.name} jatuh tempo besok`);
      } else if (days === 0) {
        addToast(`Langganan ${sub.name} jatuh tempo hari ini`);
        if (sub.autoDraft) {
          const ok = window.confirm(`Buat transaksi untuk ${sub.name}?`);
          if (ok) {
            addTx({
              date: new Date().toISOString().slice(0, 10),
              type: "expense",
              category: sub.category,
              amount: sub.amount,
              note: sub.note || "",
            });
          }
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addTx]);

  const months = useMemo(() => {
    const set = new Set(data.txs.map((t) => String(t.date).slice(0, 7)));
    return Array.from(set).sort().reverse();
  }, [data.txs]);

  const allCategories = useMemo(
    () => [...data.cat.income, ...data.cat.expense],
    [data.cat]
  );

  const filtered = useMemo(() => {
    let res = data.txs.filter((t) => {
      if (filter.type !== "all" && t.type !== filter.type) return false;
      if (filter.month !== "all" && String(t.date).slice(0, 7) !== filter.month)
        return false;
      if (filter.category !== "all" && t.category !== filter.category)
        return false;
      if (filter.q) {
        const q = filter.q.toLowerCase();
        const note = t.note?.toLowerCase() || "";
        const cat = t.category?.toLowerCase() || "";
        if (!note.includes(q) && !cat.includes(q)) return false;
      }
      return true;
    });

    res.sort((a, b) => {
      if (filter.sort === "amount-desc")
        return Number(b.amount) - Number(a.amount);
      if (filter.sort === "amount-asc")
        return Number(a.amount) - Number(b.amount);
      if (filter.sort === "date-asc")
        return new Date(a.date) - new Date(b.date);
      // default date-desc
      return new Date(b.date) - new Date(a.date);
    });

    return res;
  }, [data.txs, filter]);

  const stats = useMemo(() => {
    const income = filtered
      .filter((t) => t.type === "income")
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const expense = filtered
      .filter((t) => t.type === "expense")
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    return { income, expense, balance: income - expense };
  }, [filtered]);

  useWidgetAutoSync({
    transactions: data.txs,
    currency: prefs.currency,
    budgets: data.budgets,
    goals: data.goals,
  });

  return (
    <CategoryProvider catMeta={catMeta}>
      <BootGate>
        <>
          <Routes>
            <Route path="/auth" element={<AuthLogin />} />
            <Route path="/login" element={<AuthLogin />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<PasswordRecovery />} />
            <Route path="/auth/update-password" element={<PasswordRecovery update />} />
            <Route path="/native-google-login" element={<NativeGoogleLogin />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/auth/mobile/google" element={<MobileGoogleCallback />} />
            <Route element={<AuthGuard />}>
              <Route
                path="/"
                element={
                  <ProtectedAppContainer
                    theme={theme}
                    setTheme={setTheme}
                    brand={brand}
                    setBrand={handleBrandChange}
                  />
                }
              >
                <Route
                  index
                  element={
                    <Dashboard
                      stats={stats}
                      monthForReport={
                        filter.month === "all" ? currentMonth : filter.month
                      }
                      txs={data.txs}
                      budgets={data.budgets}
                      budgetStatus={data.budgetStatus}
                      months={months}
                      challenges={challenges}
                      prefs={prefs}
                    />
                  }
                />
                <Route
                  path="transactions"
                  element={
                    <Transactions
                      months={months}
                      categories={allCategories}
                      filter={filter}
                      setFilter={setFilter}
                      items={filtered}
                      onRemove={removeTx}
                      onUpdate={updateTx}
                    />
                  }
                />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="reports/pro" element={<ReportsProPage />} />
                <Route
                  path="financial-health"
                  element={<FinancialHealth />}
                />
                <Route
                  path="budgets"
                  element={<Budgets currentMonth={currentMonth} />}
                />
                <Route
                  path="budgets/simulation/salary"
                  element={<SalarySimulationPage />}
                />
                <Route path="debts" element={<DebtsPage />} />
                <Route path="goals" element={<GoalsPage />} />
                <Route
                  path="challenges"
                  element={
                    <ChallengesPage
                      challenges={challenges}
                      onAdd={addChallenge}
                      onUpdate={updateChallenge}
                      onRemove={removeChallenge}
                      txs={data.txs}
                    />
                  }
                />
                <Route
                  path="categories"
                  element={<Categories cat={data.cat} onSave={saveCategories} />}
                />
                <Route path="wishlist" element={<WishlistPage />} />
                <Route path="accounts" element={<AccountsPage />} />
                <Route
                  path="subscriptions"
                  element={<Subscriptions categories={data.cat} />}
                />
                <Route path="data" element={<DataPage />} />
                <Route
                  path="import"
                  element={
                    <ImportWizard
                      txs={data.txs}
                      onAdd={addTx}
                      categories={data.cat}
                      rules={rules}
                      setRules={setRules}
                      onCancel={() => navigate("/data")}
                    />
                  }
                />
                <Route
                  path="transaction/add"
                  element={<TransactionAdd onAdd={addTx} />}
                />
                <Route
                  path="transactions/new"
                  element={<TransactionAdd onAdd={addTx} />}
                />
                <Route
                  path="add"
                  element={<Navigate to="/transaction/add" replace />}
                />
                <Route path="settings" element={<SettingsPage />} />
                <Route
                  path="admin"
                  element={
                    <AdminGuard>
                      <AdminPage />
                    </AdminGuard>
                  }
                />
                <Route
                  path="profile"
                  element={<ProfilePage transactions={data.txs} challenges={challenges} />}
                />
                <Route path="dashboard" element={<Navigate to="/" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
          <SettingsPanel
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            value={{ theme, ...prefs }}
            onChange={(val) => {
              const {
                theme: nextTheme,
                density,
                defaultMonth,
                currency,
                accent,
                walletSound = false,
                walletSensitivity = "default",
                walletShowTips = true,
                lateMode = "auto",
                lateModeDay = 24,
                lateModeBalance = 0.4,
              } = val;
              setTheme(nextTheme);
              setPrefs({
                density,
                defaultMonth,
                currency,
                accent,
                walletSound,
                walletSensitivity,
                walletShowTips,
                lateMode,
                lateModeDay,
                lateModeBalance,
              });
            }}
          />
        </>
      </BootGate>
    </CategoryProvider>
  );
}

function AppContent() {
  const [prefs, setPrefs] = useState(() => {
    const raw = localStorage.getItem("hematwoi:v3:prefs");
    const base = {
      density: "comfortable",
      defaultMonth: "current",
      currency: "IDR",
      accent: "violet",
      walletSound: false,
      walletSensitivity: "default",
      walletShowTips: true,
      lateMode: "auto",
      lateModeDay: 24,
      lateModeBalance: 0.4,
    };
    if (!raw) return base;
    try {
      return { ...base, ...JSON.parse(raw) };
    } catch {
      return base;
    }
  });
  return (
    <AppShell prefs={prefs} setPrefs={setPrefs} />
  );
}

export default function App() {
  return (
    <ModeProvider>
      <UserProfileProvider>
        <ToastProvider>
          <DataProvider>
            <PrivacyProvider>
              <AppContent />
            </PrivacyProvider>
          </DataProvider>
        </ToastProvider>
      </UserProfileProvider>
    </ModeProvider>
  );
}
