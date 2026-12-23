import { useCallback, useEffect, useState } from 'react';
import {
  listWeeklyBudgets,
  type WeeklyBudgetCategorySummary,
  type WeeklyBudgetPeriod,
  type WeeklyBudgetWithSpent,
} from '../lib/budgetApi';

export interface UseWeeklyBudgetsResult {
  rows: WeeklyBudgetWithSpent[];
  summaryByCategory: WeeklyBudgetCategorySummary[];
  weeks: WeeklyBudgetPeriod[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useWeeklyBudgets(period: string, options: { enabled?: boolean } = {}): UseWeeklyBudgetsResult {
  const enabled = options.enabled ?? true;
  const [rows, setRows] = useState<WeeklyBudgetWithSpent[]>([]);
  const [summary, setSummary] = useState<WeeklyBudgetCategorySummary[]>([]);
  const [weeks, setWeeks] = useState<WeeklyBudgetPeriod[]>([]);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await listWeeklyBudgets(period);
    return result;
  }, [period]);

  useEffect(() => {
    if (!enabled) {
      setRows([]);
      setSummary([]);
      setWeeks([]);
      setError(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    load()
      .then((result) => {
        if (!active) return;
        setRows(result.rows);
        setSummary(result.summaryByCategory);
        setWeeks(result.weeks);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setRows([]);
        setSummary([]);
        setWeeks([]);
        setError(err instanceof Error ? err.message : 'Gagal memuat anggaran mingguan');
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [enabled, load]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await load();
      setRows(result.rows);
      setSummary(result.summaryByCategory);
      setWeeks(result.weeks);
    } catch (err) {
      setRows([]);
      setSummary([]);
      setWeeks([]);
      setError(err instanceof Error ? err.message : 'Gagal memuat anggaran mingguan');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [enabled, load]);

  return {
    rows,
    summaryByCategory: summary,
    weeks,
    loading,
    error,
    refresh,
  };
}

