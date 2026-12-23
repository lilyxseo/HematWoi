/* @vitest-environment jsdom */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'

const insightApi = vi.hoisted(() => ({
  formatAmount: vi.fn((value: number) => String(value)),
  getBudgetProgressMTD: vi.fn(),
  getDueDebtsIn7Days: vi.fn(),
  getTopSpendingMTD: vi.fn(),
  getUncategorizedCount: vi.fn(),
  getWeeklyTrend: vi.fn(),
}))

vi.mock('../../lib/api-insights', () => insightApi)
vi.mock('../../hooks/useSupabaseUser', () => ({
  default: () => ({ user: null, loading: false }),
}))
vi.mock('../../hooks/useTransactionFormPrefetch', () => ({
  useTransactionFormPrefetch: () => ({ prefetchAddForm: vi.fn() }),
}))

import FinancialInsights from './FinancialInsights'

describe('FinancialInsights mode tamu', () => {
  it('menampilkan ajakan masuk tanpa banner error dan tanpa menjalankan query insight', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <FinancialInsights periodEnd="2026-12-31" />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByText(/Insight keuangan tersedia setelah masuk/i)).toBeInTheDocument()
    expect(screen.queryByText(/Gagal memuat insight keuangan/i)).not.toBeInTheDocument()
    expect(insightApi.getTopSpendingMTD).not.toHaveBeenCalled()
    expect(insightApi.getBudgetProgressMTD).not.toHaveBeenCalled()
    expect(insightApi.getDueDebtsIn7Days).not.toHaveBeenCalled()
    expect(insightApi.getUncategorizedCount).not.toHaveBeenCalled()
    expect(insightApi.getWeeklyTrend).not.toHaveBeenCalled()
  })
})
