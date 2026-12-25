import { useCallback, useEffect, useMemo, useState } from 'react';
import Page from '../layout/Page.jsx';
import PageHeader from '../layout/PageHeader.jsx';
import Section from '../layout/Section.jsx';
import SummaryCards from '../components/subscriptions/SummaryCards';
import SubscriptionsFilterBar, {
  type SubscriptionFilterState,
  type FilterOption,
} from '../components/subscriptions/SubscriptionsFilterBar';
import SubscriptionCard from '../components/subscriptions/SubscriptionCard';
import UpcomingTable from '../components/subscriptions/UpcomingTable';
import UpcomingCardList from '../components/subscriptions/UpcomingCardList';
import SubscriptionForm, {
  type SubscriptionFormSubmitPayload,
} from '../components/subscriptions/SubscriptionForm';
import ErrorBoundary from '../components/system/ErrorBoundary';
import { useToast } from '../context/ToastContext.jsx';
import {
  createSubscription,
  deleteSubscription,
  getMonthlyForecast,
  listSubscriptions,
  listUpcoming,
  markPaid,
  skipOnce,
  updateSubscription,
  type SubscriptionChargeRecord,
  type SubscriptionRecord,
} from '../lib/api-subscriptions';
import { exportSubscriptionsCsv } from '../lib/subscriptions-csv';
import { jakartaTodayIso, localDateIso } from '../lib/jakartaDate';
import { supabase } from '../lib/supabase';
import useSupabaseUser from '../hooks/useSupabaseUser';

const DEFAULT_FILTERS: SubscriptionFilterState = {
  q: '',
  status: 'all',
  categoryId: 'all',
  accountId: 'all',
  unit: 'all',
  dueFrom: null,
  dueTo: null,
  createdFrom: null,
  createdTo: null,
  sort: 'due-asc',
  open: false,
};

const emptySummary = {
  totalActive: 0,
  forecastAmount: 0,
  paidAmount: 0,
  dueSoonCount: 0,
  dueSoonAmount: 0,
};

function startOfMonthFrom(value?: string | null): string {
  if (value && value.length >= 7) {
    return `${value.slice(0, 7)}-01`;
  }
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  return localDateIso(monthStart);
}

function computeDueSoon(charges: SubscriptionChargeRecord[]) {
  const now = new Date();
  const limit = new Date(now);
  limit.setDate(limit.getDate() + 7);
  return charges
    .filter((charge) => {
      if (!charge.due_date) return false;
      if (charge.status === 'paid' || charge.status === 'skipped' || charge.status === 'canceled') {
        return false;
      }
      const due = new Date(charge.due_date);
      return due >= now && due <= limit;
    })
    .reduce(
      (acc, charge) => {
        acc.count += 1;
        acc.amount += Number.isFinite(charge.amount) ? charge.amount : 0;
        return acc;
      },
      { count: 0, amount: 0 },
    );
}

export default function SubscriptionsPage() {
  const { addToast } = useToast();
  const { user, loading: userLoading } = useSupabaseUser();
  const isAuthenticated = Boolean(user?.id);
  const [filters, setFilters] = useState<SubscriptionFilterState>(DEFAULT_FILTERS);
  const [categories, setCategories] = useState<FilterOption[]>([]);
  const [accounts, setAccounts] = useState<FilterOption[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [upcomingRaw, setUpcomingRaw] = useState<SubscriptionChargeRecord[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [loadingUpcoming, setLoadingUpcoming] = useState(false);
  const [summary, setSummary] = useState(emptySummary);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SubscriptionRecord | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [selectedChargeIds, setSelectedChargeIds] = useState<string[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [autoCreateTransaction, setAutoCreateTransaction] = useState(true);

  useEffect(() => {
    let active = true;

    if (!isAuthenticated) {
      setCategories([]);
      setAccounts([]);
      return () => {
        active = false;
      };
    }

    async function fetchOptions() {
      try {
        const [catRes, accRes] = await Promise.all([
          supabase.from('categories').select('id, name').order('name'),
          supabase.from('accounts').select('id, name').order('name'),
        ]);
        if (!active) return;
        if (catRes.error) throw catRes.error;
        if (accRes.error) throw accRes.error;
        const catOptions: FilterOption[] = (catRes.data ?? [])
          .filter((row): row is { id: string; name: string } => Boolean(row?.id))
          .map((row) => ({ id: row.id!, name: row.name ?? 'Kategori' }));
        const accOptions: FilterOption[] = (accRes.data ?? [])
          .filter((row): row is { id: string; name: string } => Boolean(row?.id))
          .map((row) => ({ id: row.id!, name: row.name ?? 'Akun' }));
        setCategories(catOptions);
        setAccounts(accOptions);
      } catch (error) {
        if (!active) return;
        const message =
          error instanceof Error && error.message
            ? error.message
            : 'Gagal memuat referensi. Cek koneksi atau ulangi.';
        addToast(`Gagal memuat kategori/akun: ${message}`, 'danger');
      }
    }

    fetchOptions();
    return () => {
      active = false;
    };
  }, [addToast, isAuthenticated]);

  useEffect(() => {
    let active = true;

    if (!isAuthenticated) {
      setSubscriptions([]);
      setUpcomingRaw([]);
      setSummary(emptySummary);
      setLoadingSubs(false);
      setLoadingUpcoming(false);
      setSummaryLoading(false);
      return () => {
        active = false;
      };
    }

    async function fetchSubscriptions() {
      setLoadingSubs(true);
      try {
        const data = await listSubscriptions({
          q: filters.q,
          status: filters.status === 'all' ? undefined : filters.status,
          categoryId: filters.categoryId === 'all' ? undefined : filters.categoryId,
          accountId: filters.accountId === 'all' ? undefined : filters.accountId,
          unit: filters.unit === 'all' ? undefined : filters.unit,
          dueFrom: filters.dueFrom ?? undefined,
          dueTo: filters.dueTo ?? undefined,
          createdFrom: filters.createdFrom ?? undefined,
          createdTo: filters.createdTo ?? undefined,
          sort: filters.sort,
        });
        if (!active) return;
        setSubscriptions(Array.isArray(data) ? data : []);
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : 'Gagal memuat/simpan. Cek koneksi atau ulangi.';
        addToast(message, 'danger');
      } finally {
        if (active) setLoadingSubs(false);
      }
    }

    async function fetchUpcoming() {
      setLoadingUpcoming(true);
      try {
        const dueFrom = filters.dueFrom ?? jakartaTodayIso();
        const params = {
          dueFrom,
          dueTo: filters.dueTo ?? undefined,
          includePaid: false,
        } as const;
        const data = await listUpcoming(params);
        if (!active) return;
        setUpcomingRaw(Array.isArray(data) ? data : []);
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : 'Gagal memuat tagihan. Cek koneksi atau ulangi.';
        addToast(message, 'danger');
      } finally {
        if (active) setLoadingUpcoming(false);
      }
    }

    async function fetchSummary() {
      setSummaryLoading(true);
      try {
        const period = startOfMonthFrom(filters.dueFrom);
        const row = await getMonthlyForecast(period);
        if (!active) return;
        setSummary((prev) => ({
          ...prev,
          forecastAmount: row?.due_amount ?? 0,
          paidAmount: row?.paid_amount ?? 0,
        }));
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : 'Gagal memuat ringkasan. Cek koneksi atau ulangi.';
        addToast(message, 'danger');
      } finally {
        if (active) setSummaryLoading(false);
      }
    }

    fetchSubscriptions();
    fetchUpcoming();
    fetchSummary();

    return () => {
      active = false;
    };
  }, [filters, addToast, isAuthenticated]);

  const upcoming = useMemo(() => {
    if (!Array.isArray(upcomingRaw)) return [];
    return upcomingRaw.filter((charge) => {
      const subscription = charge.subscription;
      if (!subscription) return true;
      if (filters.status !== 'all' && subscription.status !== filters.status) return false;
      if (filters.categoryId !== 'all' && subscription.category_id !== filters.categoryId) return false;
      if (filters.accountId !== 'all' && subscription.account_id !== filters.accountId) return false;
      if (filters.unit !== 'all' && subscription.interval_unit !== filters.unit) return false;
      if (filters.q) {
        const term = filters.q.toLowerCase();
        const matchName = subscription.name?.toLowerCase().includes(term);
        const matchVendor = subscription.vendor?.toLowerCase().includes(term);
        if (!matchName && !matchVendor) {
          return false;
        }
      }
      return true;
    });
  }, [upcomingRaw, filters]);

  useEffect(() => {
    setSelectedChargeIds((prev) => prev.filter((id) => upcoming.some((charge) => charge.id === id)));
  }, [upcoming]);

  useEffect(() => {
    const dueSoon = computeDueSoon(upcoming);
    setSummary((prev) => ({
      ...prev,
      totalActive: subscriptions.filter((sub) => sub.status === 'active').length,
      dueSoonCount: dueSoon.count,
      dueSoonAmount: dueSoon.amount,
    }));
  }, [subscriptions, upcoming]);

  const handleFilterChange = useCallback((next: Partial<SubscriptionFilterState>) => {
    setFilters((prev) => ({ ...prev, ...next }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const handleOpenForm = useCallback(() => {
    if (!isAuthenticated) {
      addToast('Masuk untuk menambah langganan.', 'danger');
      return;
    }
    setEditing(null);
    setFormOpen(true);
  }, [isAuthenticated, addToast]);

  const handleEdit = useCallback((id: string) => {
    const target = subscriptions.find((item) => item.id === id) ?? null;
    if (!target) {
      addToast('Langganan tidak ditemukan', 'danger');
      return;
    }
    setEditing(target);
    setFormOpen(true);
  }, [subscriptions, addToast]);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    setEditing(null);
  }, []);

  const refreshData = useCallback(async () => {
    if (!isAuthenticated) {
      setSubscriptions([]);
      setUpcomingRaw([]);
      setSummary(emptySummary);
      return;
    }
    try {
      const [subs, charges] = await Promise.all([
        listSubscriptions({
          q: filters.q,
          status: filters.status === 'all' ? undefined : filters.status,
          categoryId: filters.categoryId === 'all' ? undefined : filters.categoryId,
          accountId: filters.accountId === 'all' ? undefined : filters.accountId,
          unit: filters.unit === 'all' ? undefined : filters.unit,
          dueFrom: filters.dueFrom ?? undefined,
          dueTo: filters.dueTo ?? undefined,
          createdFrom: filters.createdFrom ?? undefined,
          createdTo: filters.createdTo ?? undefined,
          sort: filters.sort,
        }),
        listUpcoming({
          dueFrom: filters.dueFrom ?? jakartaTodayIso(),
          dueTo: filters.dueTo ?? undefined,
          includePaid: false,
        }),
      ]);
      setSubscriptions(Array.isArray(subs) ? subs : []);
      setUpcomingRaw(Array.isArray(charges) ? charges : []);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memuat ulang data. Cek koneksi atau ulangi.';
      addToast(message, 'danger');
    }
  }, [filters, addToast, isAuthenticated]);

  const handleFormSubmit = useCallback(
    async (payload: SubscriptionFormSubmitPayload) => {
      setSavingForm(true);
      try {
        if (payload.id) {
          await updateSubscription(payload.id, payload);
          addToast('Langganan diperbarui.', 'success');
        } else {
          await createSubscription(payload);
          addToast('Langganan ditambahkan.', 'success');
        }
        closeForm();
        await refreshData();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Gagal menyimpan. Cek koneksi atau ulangi.';
        addToast(message, 'danger');
        throw error;
      } finally {
        setSavingForm(false);
      }
    },
    [addToast, closeForm, refreshData],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      if (!globalThis.confirm?.('Yakin ingin menghapus langganan ini?')) {
        return;
      }
      try {
        await deleteSubscription(id);
        addToast('Langganan dihapus.', 'success');
        await refreshData();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Gagal menghapus. Cek koneksi atau ulangi.';
        addToast(message, 'danger');
      }
    },
    [addToast, refreshData],
  );

  const handleToggleStatus = useCallback(
    async (id: string, next: SubscriptionRecord['status']) => {
      try {
        await updateSubscription(id, { status: next });
        addToast('Status langganan diperbarui.', 'success');
        await refreshData();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Gagal mengubah status. Cek koneksi atau ulangi.';
        addToast(message, 'danger');
      }
    },
    [addToast, refreshData],
  );

  const handleMarkPaid = useCallback(
    async (chargeId: string) => {
      try {
        const result = await markPaid(chargeId, { createTransaction: autoCreateTransaction });
        if (result.transactionError) {
          addToast('Tagihan dibayar, namun transaksi tidak tercatat.', 'warning');
        } else {
          addToast('Tagihan ditandai paid.', 'success');
        }
        await refreshData();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Gagal menandai paid. Cek koneksi atau ulangi.';
        addToast(message, 'danger');
      }
    },
    [addToast, refreshData, autoCreateTransaction],
  );

  const handleSkip = useCallback(
    async (chargeId: string, dueDate: string) => {
      try {
        const charge = upcoming.find((item) => item.id === chargeId);
        if (!charge) {
          addToast('Tagihan tidak ditemukan.', 'danger');
          return;
        }
        const subscriptionId = charge.subscription_id ?? charge.subscription?.id;
        if (!subscriptionId) {
          addToast('Langganan tidak ditemukan.', 'danger');
          return;
        }
        if (!dueDate) {
          addToast('Tanggal jatuh tempo tidak valid.', 'danger');
          return;
        }
        await skipOnce(subscriptionId, dueDate);
        addToast('Tagihan diskip sekali.', 'success');
        await refreshData();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Gagal skip tagihan. Cek koneksi atau ulangi.';
        addToast(message, 'danger');
      }
    },
    [addToast, refreshData, upcoming],
  );

  const toggleSelectCharge = useCallback((id: string, selected: boolean) => {
    setSelectedChargeIds((prev) => {
      const set = new Set(prev);
      if (selected) {
        set.add(id);
      } else {
        set.delete(id);
      }
      return Array.from(set);
    });
  }, []);

  const toggleSelectAll = useCallback((selected: boolean) => {
    if (!selected) {
      setSelectedChargeIds([]);
      return;
    }
    setSelectedChargeIds(upcoming.map((charge) => charge.id));
  }, [upcoming]);

  const handleBulkMarkPaid = useCallback(async () => {
    if (!selectedChargeIds.length) return;
    setBulkProcessing(true);
    let hasError = false;
    let hasWarning = false;
    try {
      for (const id of selectedChargeIds) {
        try {
          const result = await markPaid(id, { createTransaction: autoCreateTransaction });
          if (result.transactionError) {
            hasWarning = true;
          }
        } catch (error) {
          hasError = true;
          const message = error instanceof Error ? error.message : 'Gagal memproses salah satu tagihan.';
          addToast(message, 'danger');
        }
      }
      if (!hasError) {
        addToast('Tagihan terpilih ditandai paid.', 'success');
      }
      if (hasWarning) {
        addToast('Sebagian transaksi gagal dibuat.', 'warning');
      }
      setSelectedChargeIds([]);
      await refreshData();
    } finally {
      setBulkProcessing(false);
    }
  }, [selectedChargeIds, autoCreateTransaction, refreshData, addToast]);

  const handleBulkSkip = useCallback(async () => {
    if (!selectedChargeIds.length) return;
    setBulkProcessing(true);
    let hasError = false;
    try {
      for (const id of selectedChargeIds) {
        const charge = upcoming.find((item) => item.id === id);
        if (!charge) continue;
        const subscriptionId = charge.subscription_id ?? charge.subscription?.id;
        if (!subscriptionId) {
          hasError = true;
          addToast('Langganan tidak ditemukan.', 'danger');
          continue;
        }
        if (!charge.due_date) {
          hasError = true;
          addToast('Tanggal jatuh tempo tidak valid.', 'danger');
          continue;
        }
        try {
          await skipOnce(subscriptionId, charge.due_date);
        } catch (error) {
          hasError = true;
          const message = error instanceof Error ? error.message : 'Gagal skip salah satu tagihan.';
          addToast(message, 'danger');
        }
      }
      if (!hasError) {
        addToast('Tagihan terpilih diskip sekali.', 'success');
      }
      setSelectedChargeIds([]);
      await refreshData();
    } finally {
      setBulkProcessing(false);
    }
  }, [selectedChargeIds, upcoming, refreshData, addToast]);

  const handleExport = useCallback(async () => {
    try {
      await exportSubscriptionsCsv({
        subscriptions,
        charges: upcoming,
        filters,
      });
      addToast('CSV langganan siap diunduh.', 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal mengekspor CSV. Cek koneksi atau ulangi.';
      addToast(message, 'danger');
    }
  }, [subscriptions, upcoming, filters, addToast]);

  useEffect(() => {
    if (import.meta.env?.VITE_ENABLE_REALTIME !== 'true' || !isAuthenticated) {
      return;
    }
    const channel = supabase
      .channel('subscriptions-stream')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscriptions' }, () => {
        refreshData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscription_charges' }, () => {
        refreshData();
      })
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [refreshData, isAuthenticated]);

  const bulkCount = selectedChargeIds.length;

  return (
    <ErrorBoundary>
      <Page>
        <PageHeader
          title="Langganan"
          description="Kelola semua langganan, jadwal tagihan, dan riwayat pembayaran."
        >
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-11 items-center gap-2 rounded-2xl border border-border bg-surface-2 px-4 text-sm font-semibold text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
            disabled={!isAuthenticated}
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleOpenForm}
            className="inline-flex h-11 items-center gap-2 rounded-2xl border border-primary bg-primary px-4 text-sm font-semibold text-white shadow focus:outline-none focus:ring-2 focus:ring-primary/40"
            disabled={!isAuthenticated}
          >
            Tambah Langganan
          </button>
        </PageHeader>

        <Section first>
          {!userLoading && !isAuthenticated ? (
            <div className="mb-6 rounded-3xl border border-dashed border-border bg-surface-2/70 px-4 py-3 text-sm text-muted">
              Mode offline aktif. Masuk ke akun HematWoi untuk menyinkronkan dan mengelola data langganan Anda.
            </div>
          ) : null}
          <SummaryCards
            totalActive={summary.totalActive}
            forecastAmount={summary.forecastAmount}
            paidAmount={summary.paidAmount}
            dueSoonCount={summary.dueSoonCount}
            dueSoonAmount={summary.dueSoonAmount}
            loading={summaryLoading}
          />
        </Section>

        <Section>
          <SubscriptionsFilterBar
            filters={filters}
            onChange={handleFilterChange}
            onReset={handleResetFilters}
            categories={categories}
            accounts={accounts}
          />
        </Section>

        <Section>
          <div className="grid gap-4">
            {loadingSubs && (
              <div className="rounded-3xl border border-border-subtle bg-surface px-4 py-6 text-center text-sm text-muted">
                Memuat langganan…
              </div>
            )}
            {!loadingSubs && Array.isArray(subscriptions) && subscriptions.length === 0 && (
              <div className="rounded-3xl border border-border-subtle bg-surface px-4 py-6 text-center text-sm text-muted">
                Belum ada langganan. Tambah langganan pertama Anda.
              </div>
            )}
            {!loadingSubs && Array.isArray(subscriptions) && subscriptions.length > 0 && (
              <div className="grid gap-4">
                {subscriptions.map((subscription) => (
                  <SubscriptionCard
                    key={subscription.id}
                    subscription={subscription}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onToggleStatus={handleToggleStatus}
                  />
                ))}
              </div>
            )}
          </div>
        </Section>

        <Section>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 rounded-3xl border border-border-subtle bg-surface px-4 py-3 shadow-sm shadow-black/5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-text">Upcoming charges</h3>
                <p className="text-xs text-muted">Pantau tagihan 90 hari ke depan dan lakukan aksi cepat.</p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={autoCreateTransaction}
                  onChange={(event) => setAutoCreateTransaction(event.target.checked)}
                  className="h-4 w-4 rounded border-border text-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <span>Buat transaksi otomatis saat Paid</span>
              </label>
            </div>
            {bulkCount > 0 && (
              <div className="sticky top-[72px] z-20 flex flex-col gap-2 rounded-3xl border border-border-subtle bg-surface px-4 py-3 shadow-md shadow-black/10 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm text-text">
                  {bulkCount} tagihan dipilih
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleBulkMarkPaid}
                    disabled={bulkProcessing}
                    className="inline-flex h-10 items-center rounded-2xl border border-primary bg-primary/90 px-4 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    Tandai Paid ({bulkCount})
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkSkip}
                    disabled={bulkProcessing}
                    className="inline-flex h-10 items-center rounded-2xl border border-border bg-surface-2 px-4 text-sm font-semibold text-text focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    Skip ({bulkCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedChargeIds([])}
                    className="inline-flex h-10 items-center rounded-2xl border border-border bg-surface-2 px-4 text-sm font-semibold text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    Batalkan
                  </button>
                </div>
              </div>
            )}
            <UpcomingTable
              charges={upcoming}
              selectedIds={selectedChargeIds}
              loading={loadingUpcoming}
              onToggleSelect={toggleSelectCharge}
              onToggleSelectAll={toggleSelectAll}
              onMarkPaid={handleMarkPaid}
              onSkip={handleSkip}
            />
            <UpcomingCardList
              charges={upcoming}
              selectedIds={selectedChargeIds}
              loading={loadingUpcoming}
              onToggleSelect={toggleSelectCharge}
              onMarkPaid={handleMarkPaid}
              onSkip={handleSkip}
            />
          </div>
        </Section>
      </Page>

      <SubscriptionForm
        open={formOpen}
        initial={editing}
        categories={categories}
        accounts={accounts}
        saving={savingForm}
        onClose={closeForm}
        onSubmit={handleFormSubmit}
      />
    </ErrorBoundary>
  );
}
