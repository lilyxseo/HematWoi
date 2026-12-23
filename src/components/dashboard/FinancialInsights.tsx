import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTransactionFormPrefetch } from '../../hooks/useTransactionFormPrefetch'
import { AlertTriangle, CalendarClock, Flame, Info, Sparkles, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import Card, { CardBody, CardHeader } from '../Card'
import FinancialInsightItem, { FinancialInsightItemSkeleton } from './FinancialInsightItem'
import {
  formatAmount,
  getBudgetProgressMTD,
  getDueDebtsIn7Days,
  getTopSpendingMTD,
  getUncategorizedCount,
  getWeeklyTrend,
} from '../../lib/api-insights'
import type { BudgetProgressInsight, DueItemInsight } from '../../lib/api-insights'
import { formatMoney } from '../../lib/format'
import useSupabaseUser from '../../hooks/useSupabaseUser'

const percentageFormatter = new Intl.NumberFormat('id-ID', {
  style: 'percent',
  maximumFractionDigits: 0,
})

function toMonthKey(value?: string): string | null {
  if (!value) return null
  if (/^\d{4}-\d{2}$/.test(value)) return value
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.slice(0, 7)
  return null
}

interface FinancialInsightsProps {
  periodEnd?: string
}

export default function FinancialInsights({ periodEnd }: FinancialInsightsProps) {
  const navigate = useNavigate()
  const { prefetchAddForm } = useTransactionFormPrefetch()
  const { user, loading: authLoading } = useSupabaseUser()
  const periodMonth = useMemo(() => toMonthKey(periodEnd) ?? undefined, [periodEnd])
  // Insight membaca data akun di Supabase, jadi query hanya jalan bila ada
  // sesi. Tamu/mode lokal tidak boleh memicu error "belum masuk".
  const insightsEnabled = Boolean(user?.id)

  const topSpendingQuery = useQuery({
    queryKey: ['financial-insights', 'top-spending', user?.id, periodMonth],
    queryFn: () => getTopSpendingMTD(periodMonth),
    enabled: insightsEnabled,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  })

  const budgetQuery = useQuery({
    queryKey: ['financial-insights', 'budgets', user?.id, periodMonth],
    queryFn: () => getBudgetProgressMTD(periodMonth),
    enabled: insightsEnabled,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  })

  const debtQuery = useQuery({
    queryKey: ['financial-insights', 'debts-due', user?.id],
    queryFn: () => getDueDebtsIn7Days(),
    enabled: insightsEnabled,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  })

  const uncategorizedQuery = useQuery({
    queryKey: ['financial-insights', 'uncategorized', user?.id, periodMonth],
    queryFn: () => getUncategorizedCount(periodMonth),
    enabled: insightsEnabled,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  })

  const weeklyTrendQuery = useQuery({
    queryKey: ['financial-insights', 'weekly-trend', user?.id, periodMonth],
    queryFn: () => getWeeklyTrend(periodMonth),
    enabled: insightsEnabled,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  })

  const isLoading =
    authLoading ||
    topSpendingQuery.isLoading ||
    budgetQuery.isLoading ||
    debtQuery.isLoading ||
    uncategorizedQuery.isLoading ||
    weeklyTrendQuery.isLoading

  const isError =
    topSpendingQuery.isError ||
    budgetQuery.isError ||
    debtQuery.isError ||
    uncategorizedQuery.isError ||
    weeklyTrendQuery.isError

  const retry = () => {
    void Promise.all([
      topSpendingQuery.refetch(),
      budgetQuery.refetch(),
      debtQuery.refetch(),
      uncategorizedQuery.refetch(),
      weeklyTrendQuery.refetch(),
    ])
  }

  const topSpending = topSpendingQuery.data ?? null
  const { nearLimit = [], overLimit = [] } = budgetQuery.data ?? {}
  const debts = debtQuery.data ?? []
  const uncategorized = uncategorizedQuery.data ?? 0
  const weeklyTrend = weeklyTrendQuery.data

  const limitedNear = nearLimit.slice(0, 3)
  const overLimitCount = overLimit.length
  const hasWarnings = limitedNear.length > 0 || overLimitCount > 0 || debts.length > 0 || uncategorized > 0

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/70 p-5 shadow-sm">
      <CardHeader
        title="Financial Insights"
        subtext="Ringkasan cepat kondisi keuanganmu bulan ini."
        className="mb-5"
      />

      {!authLoading && !user ? (
        <CardBody className="grid gap-3">
          <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-surface-alt/60 p-4 text-sm text-muted">
            <p>Insight keuangan tersedia setelah masuk, karena datanya diambil dari akunmu.</p>
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="inline-flex items-center justify-center self-start rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              Masuk
            </button>
          </div>
        </CardBody>
      ) : isError ? (
        <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-600 dark:text-rose-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>Gagal memuat insight keuangan. Coba lagi ya.</p>
            <button
              type="button"
              onClick={retry}
              className="inline-flex items-center justify-center rounded-full bg-rose-500/90 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      ) : null}

      {!authLoading && !user ? null : isLoading ? (
        <CardBody className="grid gap-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <FinancialInsightItemSkeleton key={`skeleton-${index}`} />
          ))}
        </CardBody>
      ) : (
        <CardBody className="grid gap-3">
          {topSpending ? (
            <FinancialInsightItem
              icon={<Flame className="h-5 w-5 text-rose-500" aria-hidden="true" />}
              title={`Pengeluaran terbesar: ${topSpending.categoryName}`}
              subtitle={
                <>
                  Total <span className="hw-money">{formatMoney(topSpending.amount, 'IDR')}</span>
                  {topSpending.share ? ` • ${percentageFormatter.format(topSpending.share)}` : ''}
                </>
              }
              tone="accent"
              onClick={() => navigate('/transactions?filter=top-spending')}
              ariaLabel={`Lihat pengeluaran terbesar kategori ${topSpending.categoryName}`}
            />
          ) : (
            <FinancialInsightItem
              icon={<Wallet className="h-5 w-5 text-[color:var(--accent-dark)]" aria-hidden="true" />}
              title="Belum ada pengeluaran tercatat"
              subtitle="Catat transaksi untuk melihat insight pengeluaran."
              tone="info"
              onClick={() => {
                prefetchAddForm()
                navigate('/transaction/add')
              }}
              ariaLabel="Tambah transaksi baru"
            />
          )}

          {limitedNear.length > 0
            ? limitedNear.map((item) => (
                <BudgetInsightRow
                  key={`near-${item.id}`}
                  item={item}
                  tone="warning"
                  navigate={navigate}
                  periodMonth={periodMonth}
                />
              ))
            : null}

          {overLimitCount > 0 ? (
            <FinancialInsightItem
              icon={<Flame className="h-5 w-5 text-rose-500" aria-hidden="true" />}
              title={`${overLimitCount} kategori melebihi limit budget`}
              subtitle="Segera evaluasi pengeluaranmu agar kembali aman."
              tone="danger"
              onClick={() => navigate('/budgets?tab=monthly&filter=over-limit')}
            />
          ) : null}

          {debts.slice(0, 3).map((item) => (
            <DebtInsightRow key={`${item.kind}-${item.id}`} item={item} navigate={navigate} />
          ))}

          {weeklyTrend ? (
            <FinancialInsightItem
              icon={
                weeklyTrend.changePct >= 0 ? (
                  <TrendingUp className="h-5 w-5 text-rose-500" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-5 w-5 text-emerald-500" aria-hidden="true" />
                )
              }
              title={
                weeklyTrend.changePct >= 0
                  ? 'Pengeluaran naik dibanding minggu lalu'
                  : 'Pengeluaran turun dibanding minggu lalu'
              }
              subtitle={
                <>
                  MTD <span className="hw-money">{formatMoney(weeklyTrend.current, 'IDR')}</span> • Minggu lalu{' '}
                  <span className="hw-money">{formatMoney(Math.abs(weeklyTrend.previous), 'IDR')}</span>
                </>
              }
              badge={{
                label: `${weeklyTrend.changePct >= 0 ? '+' : ''}${weeklyTrend.changePct.toFixed(0)}%`,
                tone: weeklyTrend.changePct >= 0 ? 'danger' : 'accent',
              }}
              tone={weeklyTrend.changePct >= 0 ? 'warning' : 'accent'}
              onClick={() => navigate('/transactions?filter=weekly-trend')}
            />
          ) : null}

          {uncategorized > 0 ? (
            <FinancialInsightItem
              icon={<Info className="h-5 w-5 text-sky-500" aria-hidden="true" />}
              title={`${uncategorized} transaksi belum dikategorikan`}
              subtitle="Selesaikan kategorinya agar laporan lebih akurat."
              tone="accent"
              onClick={() => navigate('/transactions?filter=uncategorized')}
            />
          ) : null}

          {!hasWarnings ? (
            <div className="mt-2 flex flex-col gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-200">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-200">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold">Semua aman. Tetap lanjut hemat! 🎉</p>
                  <p className="text-xs text-emerald-700/80 dark:text-emerald-200/80">
                    Insight terlihat stabil. Pantau terus agar tetap konsisten.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/budgets')}
                className="inline-flex items-center justify-center self-start rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                Lihat detail budget
              </button>
            </div>
          ) : null}
        </CardBody>
      )}
    </Card>
  )
}

function BudgetInsightRow({
  item,
  tone,
  navigate,
  periodMonth,
}: {
  item: BudgetProgressInsight
  tone: 'warning' | 'danger'
  navigate: (to: string) => void
  periodMonth?: string
}) {
  const progressLabel = percentageFormatter.format(Math.min(item.progress, 1))
  const subtitle = (
    <>
      <span className="hw-money">{formatMoney(item.actual, 'IDR')}</span> dari{' '}
      <span className="hw-money">{formatMoney(item.planned, 'IDR')}</span> terpakai
    </>
  )
  const handleClick = () => {
    const params = new URLSearchParams()
    params.set('range', 'month')
    if (periodMonth) {
      params.set('month', periodMonth)
    }
    if (item.categoryId) {
      params.set('categories', item.categoryId)
    }
    navigate(`/transactions?${params.toString()}`)
  }
  return (
    <FinancialInsightItem
      icon={tone === 'warning' ? <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden="true" /> : <Flame className="h-5 w-5 text-rose-500" aria-hidden="true" />}
      title={`${item.categoryName}`}
      subtitle={subtitle}
      badge={{ label: progressLabel, tone: tone === 'warning' ? 'warning' : 'danger', tooltip: `${progressLabel} dari limit ${formatAmount(item.planned)}` }}
      tone={tone}
      onClick={handleClick}
      progress={item.progress}
    />
  )
}

function DebtInsightRow({ item, navigate }: { item: DueItemInsight; navigate: (to: string) => void }) {
  const dueDate = new Date(item.dueDate)
  const formatter = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
  const dueLabel = formatter.format(dueDate)
  const subtitle = `${item.subtitle} • ${dueLabel}`
  return (
    <FinancialInsightItem
      icon={<CalendarClock className="h-5 w-5 text-[color:var(--accent-dark)]" aria-hidden="true" />}
      title={`${item.kind === 'subscription' ? 'Tagihan' : 'Hutang'} jatuh tempo ${item.daysLeft === 0 ? 'hari ini' : `H-${item.daysLeft}`}`}
      subtitle={
        <>
          {subtitle} • <span className="hw-money">{formatMoney(item.amount, 'IDR')}</span>
        </>
      }
      badge={{ label: item.daysLeft === 0 ? 'Hari ini' : `H-${item.daysLeft}`, tone: item.daysLeft <= 1 ? 'danger' : 'warning' }}
      tone={item.daysLeft <= 1 ? 'danger' : 'warning'}
      onClick={() => navigate('/debts?filter=due-7')}
    />
  )
}
