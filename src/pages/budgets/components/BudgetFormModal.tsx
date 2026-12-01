import Modal from "../../../components/Modal.jsx";
import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { ExpenseCategory } from '../../../lib/budgetApi';

export interface BudgetFormValues {
  period: string;
  name: string;
  category_ids: string[];
  amount_planned: number;
  carryover_enabled: boolean;
  notes: string;
}

interface BudgetFormModalProps {
  open: boolean;
  title: string;
  categories: ExpenseCategory[];
  initialValues: BudgetFormValues;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (values: BudgetFormValues) => Promise<void> | void;
}

const ID_NUMBER_FORMATTER = new Intl.NumberFormat('id-ID');

function formatAmountDisplay(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  return ID_NUMBER_FORMATTER.format(value);
}

function parseAmountInput(input: string): { display: string; value: number } {
  const digits = input.replace(/\D/g, '');
  if (!digits) {
    return { display: '', value: 0 };
  }
  const numeric = Number.parseInt(digits, 10);
  return {
    display: ID_NUMBER_FORMATTER.format(numeric),
    value: numeric,
  };
}

function validate(values: BudgetFormValues) {
  const errors: Partial<Record<keyof BudgetFormValues, string>> = {};
  if (!values.period) {
    errors.period = 'Periode wajib diisi';
  }
  if (!values.name.trim()) {
    errors.name = 'Nama budget wajib diisi';
  }
  if (!values.category_ids.length) {
    errors.category_ids = 'Pilih minimal 1 kategori';
  }
  if (!Number.isFinite(values.amount_planned) || values.amount_planned <= 0) {
    errors.amount_planned = 'Nilai anggaran harus lebih dari 0';
  }
  return errors;
}

export default function BudgetFormModal({
  open,
  title,
  categories,
  initialValues,
  submitting,
  onClose,
  onSubmit,
}: BudgetFormModalProps) {
  const [values, setValues] = useState<BudgetFormValues>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof BudgetFormValues, string>>>({});
  const [amountInput, setAmountInput] = useState('');

  useEffect(() => {
    if (open) {
      setValues(initialValues);
      setErrors({});
      setAmountInput(formatAmountDisplay(initialValues.amount_planned));
    }
  }, [open, initialValues]);

  const groupedCategories = useMemo(() => {
    const groups = new Map<string, ExpenseCategory[]>();
    const ungrouped: ExpenseCategory[] = [];

    for (const category of categories) {
      const groupName = category.group_name?.trim();
      if (groupName) {
        const list = groups.get(groupName) ?? [];
        list.push(category);
        groups.set(groupName, list);
      } else {
        ungrouped.push(category);
      }
    }

    return {
      ungrouped,
      groups: Array.from(groups.entries()),
    };
  }, [categories]);

  const emptyMessage = useMemo(() => {
    if (categories.length === 0) {
      return 'Belum ada kategori pengeluaran';
    }
    return null;
  }, [categories.length]);

  const handleChange = (field: keyof BudgetFormValues, value: string | number | boolean | string[]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const selectedCategorySet = useMemo(() => new Set(values.category_ids), [values.category_ids]);

  const toggleCategory = (categoryId: string) => {
    setValues((prev) => {
      const exists = prev.category_ids.includes(categoryId);
      return {
        ...prev,
        category_ids: exists
          ? prev.category_ids.filter((id) => id !== categoryId)
          : [...prev.category_ids, categoryId],
      };
    });
  };

  const handleAmountChange = (value: string) => {
    const parsed = parseAmountInput(value);
    setAmountInput(parsed.display);
    setValues((prev) => ({ ...prev, amount_planned: parsed.value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const nextValues = { ...values, name: values.name.trim(), notes: values.notes.trim() };
    const validation = validate(nextValues);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    await onSubmit({
      ...nextValues,
      amount_planned: Number(nextValues.amount_planned),
    });
  };

  if (!open) return null;

  return (
    <Modal open={open} title={title} onClose={onClose} busy={Boolean(submitting)} maxWidthClassName="max-w-2xl"
      footer={<><button
              type="button"
              onClick={onClose} disabled={Boolean(submitting)}
              className="h-11 rounded-xl border border-border px-6 text-sm font-semibold text-text transition hover:border-brand/40 hover:bg-brand/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              Batal
            </button>
            <button
              type="submit" form="monthly-budget-form"
              disabled={submitting}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-6 text-sm font-semibold text-brand-foreground shadow transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-ring)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan anggaran'}
            </button>
          </>}>
      <p className="mb-4 text-sm text-muted">Tetapkan target anggaran untuk kategori pengeluaranmu.</p>
        <form id="monthly-budget-form" className="flex min-w-0 flex-col gap-4" onSubmit={handleSubmit}>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">

          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300">
            Nama Budget
            <input
              type="text"
              value={values.name}
              onChange={(event) => handleChange('name', event.target.value)}
              placeholder="Contoh: Kebutuhan Pokok"
              className="h-11 w-full min-w-0 rounded-2xl border border-border bg-surface px-4 text-sm text-text shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              required
            />
            {errors.name ? <span className="text-xs font-medium text-rose-500">{errors.name}</span> : null}
          </label>

            <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300">
              Periode
              <input
                type="month"
                value={values.period}
                onChange={(event) => handleChange('period', event.target.value)}
                className="h-11 w-full min-w-0 rounded-2xl border border-border bg-surface px-4 text-sm text-text shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                required
              />
              {errors.period ? <span className="text-xs font-medium text-rose-500">{errors.period}</span> : null}
            </label>

            <div className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300 sm:col-span-2">
              Kategori (bisa lebih dari satu)
              <div className="max-h-40 sm:max-h-48 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface/80 p-2">
                <div className="flex flex-wrap gap-2">
                  {groupedCategories.ungrouped.map((category) => {
                    const active = selectedCategorySet.has(category.id);
                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => toggleCategory(category.id)}
                        className={`max-w-full break-words rounded-full px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'bg-brand/20 text-brand ring-1 ring-brand/40'
                            : 'bg-muted/20 text-muted-foreground hover:text-text'
                        }`}
                      >
                        {category.name}
                      </button>
                    );
                  })}
                  {groupedCategories.groups.map(([groupName, groupCategories]) => (
                    <div key={groupName} className="w-full">
                      <p className="mb-2 mt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {groupName}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {groupCategories.map((category) => {
                          const active = selectedCategorySet.has(category.id);
                          return (
                            <button
                              key={category.id}
                              type="button"
                              onClick={() => toggleCategory(category.id)}
                              className={`max-w-full break-words rounded-full px-3 py-1.5 text-xs font-medium transition ${
                                active
                                  ? 'bg-brand/20 text-brand ring-1 ring-brand/40'
                                  : 'bg-muted/20 text-muted-foreground hover:text-text'
                              }`}
                            >
                              {category.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              {errors.category_ids ? (
                <span className="text-xs font-medium text-rose-500">{errors.category_ids}</span>
              ) : emptyMessage ? (
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{emptyMessage}</span>
              ) : null}
            </div>
          </div>

          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300">
            Nominal Anggaran (IDR)
            <input
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(event) => handleAmountChange(event.target.value)}
              placeholder="Masukkan nominal"
              className="h-11 w-full min-w-0 rounded-2xl border border-border bg-surface px-4 text-sm text-text shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              required
            />
            {errors.amount_planned ? <span className="text-xs font-medium text-rose-500">{errors.amount_planned}</span> : null}
          </label>

          <label className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface px-4 py-3 text-sm font-medium text-text shadow-sm transition">
            <span>Aktifkan carryover ke bulan berikutnya</span>
            <button
              type="button"
              role="switch" aria-checked={values.carryover_enabled} aria-label="Aktifkan carryover" onClick={() => handleChange('carryover_enabled', !values.carryover_enabled)}
              className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer items-center rounded-full ${
                values.carryover_enabled
                  ? 'bg-brand/80'
                  : 'bg-border/80'
              }`}
            >
              <span
                className={`ml-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                  values.carryover_enabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </label>

          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300">
            Catatan (opsional)
            <textarea
              rows={3}
              value={values.notes}
              onChange={(event) => handleChange('notes', event.target.value)}
              className="min-h-[96px] rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-text shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              placeholder="Catatan tambahan untuk anggaran ini"
            />
          </label>

        </form>
    </Modal>
  );
}
