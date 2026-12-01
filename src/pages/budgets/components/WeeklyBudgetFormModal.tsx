import Modal from "../../../components/Modal.jsx";
import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { ExpenseCategory } from '../../../lib/budgetApi';

export interface WeeklyBudgetFormValues {
  week_start: string;
  name: string;
  category_ids: string[];
  amount_planned: number;
  carryover_enabled: boolean;
  notes: string;
}

interface WeeklyBudgetFormModalProps {
  open: boolean;
  title: string;
  categories: ExpenseCategory[];
  initialValues: WeeklyBudgetFormValues;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (values: WeeklyBudgetFormValues) => Promise<void> | void;
}

const ID_FORMATTER = new Intl.NumberFormat('id-ID');
const DATE_FORMATTER = new Intl.DateTimeFormat('id-ID', { month: 'long', day: 'numeric' });

function formatAmountDisplay(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  return ID_FORMATTER.format(value);
}

function parseAmountInput(input: string): { display: string; value: number } {
  const digits = input.replace(/\D/g, '');
  if (!digits) return { display: '', value: 0 };
  const numeric = Number.parseInt(digits, 10);
  return {
    display: ID_FORMATTER.format(numeric),
    value: numeric,
  };
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeWeekStart(value: string): { start: string; end: string } {
  if (!value) {
    return { start: '', end: '' };
  }
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return { start: value, end: value };
  }
  const day = date.getDay();
  const diff = day === 0 ? 6 : day - 1;
  date.setDate(date.getDate() - diff);
  const end = new Date(date);
  end.setDate(end.getDate() + 6);
  return { start: toIsoDate(date), end: toIsoDate(end) };
}

function validate(values: WeeklyBudgetFormValues) {
  const errors: Partial<Record<keyof WeeklyBudgetFormValues, string>> = {};
  if (!values.week_start) {
    errors.week_start = 'Tanggal minggu wajib diisi';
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

export default function WeeklyBudgetFormModal({
  open,
  title,
  categories,
  initialValues,
  submitting,
  onClose,
  onSubmit,
}: WeeklyBudgetFormModalProps) {
  const [values, setValues] = useState<WeeklyBudgetFormValues>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof WeeklyBudgetFormValues, string>>>({});
  const [amountInput, setAmountInput] = useState('');
  const [weekLabel, setWeekLabel] = useState('');

  useEffect(() => {
    if (open) {
      setValues(initialValues);
      setErrors({});
      setAmountInput(formatAmountDisplay(initialValues.amount_planned));
      if (initialValues.week_start) {
        const { start, end } = normalizeWeekStart(initialValues.week_start);
        setWeekLabel(`${DATE_FORMATTER.format(new Date(`${start}T00:00:00`))} – ${DATE_FORMATTER.format(new Date(`${end}T00:00:00`))}`);
      } else {
        setWeekLabel('');
      }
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

  const handleChange = (
    field: keyof WeeklyBudgetFormValues,
    value: string | number | boolean
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const handleWeekChange = (input: string) => {
    const { start, end } = normalizeWeekStart(input);
    setValues((prev) => ({ ...prev, week_start: start }));
    if (start && end) {
      setWeekLabel(`${DATE_FORMATTER.format(new Date(`${start}T00:00:00`))} – ${DATE_FORMATTER.format(new Date(`${end}T00:00:00`))}`);
    } else {
      setWeekLabel('');
    }
  };

  const handleAmountChange = (value: string) => {
    const parsed = parseAmountInput(value);
    setAmountInput(parsed.display);
    setValues((prev) => ({ ...prev, amount_planned: parsed.value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const noteText = typeof values.notes === 'string' ? values.notes.trim() : '';
    const nextValues = { ...values, notes: noteText };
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
              className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-text shadow-sm transition hover:bg-border/60"
            >
              Batal
            </button>
            <button
              type="submit" form="weekly-budget-form"
              disabled={submitting}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-brand-foreground shadow transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-ring)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>}>
      <p className="mb-4 text-sm text-muted">Atur target mingguan agar pengeluaran tetap terkontrol.</p>
        <form id="weekly-budget-form" className="flex min-w-0 flex-col gap-4" onSubmit={handleSubmit}>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300">
              Minggu mulai
              <input
                type="date"
                value={values.week_start}
                onChange={(event) => handleWeekChange(event.target.value)}
                className="h-11 w-full min-w-0 rounded-2xl border border-border bg-surface px-4 text-sm text-text shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                required
              />
              {weekLabel ? (
                <span className="text-xs text-muted">Periode Senin–Minggu: {weekLabel}</span>
              ) : null}
              {errors.week_start ? <span className="text-xs font-medium text-rose-500">{errors.week_start}</span> : null}
            </label>

            <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300">
              Nama Budget
              <input
                type="text"
                value={values.name}
                onChange={(event) => handleChange('name', event.target.value)}
                className="h-11 w-full min-w-0 rounded-2xl border border-border bg-surface px-4 text-sm text-text shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                placeholder="Contoh: Makan Harian"
                required
              />
              {errors.name ? <span className="text-xs font-medium text-rose-500">{errors.name}</span> : null}
            </label>
          </div>

          <div className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300">
            Kategori (bisa lebih dari satu)
            <div className="max-h-40 sm:max-h-48 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface/80 p-2">
              <div className="flex flex-wrap gap-2">
                {groupedCategories.ungrouped.map((category) => {
                  const active = values.category_ids.includes(category.id);
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => {
                        setValues((prev) => ({
                          ...prev,
                          category_ids: active
                            ? prev.category_ids.filter((id) => id !== category.id)
                            : [...prev.category_ids, category.id],
                        }));
                      }}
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
                        const active = values.category_ids.includes(category.id);
                        return (
                          <button
                            key={category.id}
                            type="button"
                            onClick={() => {
                              setValues((prev) => ({
                                ...prev,
                                category_ids: active
                                  ? prev.category_ids.filter((id) => id !== category.id)
                                  : [...prev.category_ids, category.id],
                              }));
                            }}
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
            {errors.category_ids ? <span className="text-xs font-medium text-rose-500">{errors.category_ids}</span> : null}
          </div>


          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300">
            Nominal
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={amountInput}
                onChange={(event) => handleAmountChange(event.target.value)}
                className="h-11 w-full min-w-0 rounded-2xl border border-border bg-surface px-4 text-sm text-text shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                placeholder="0"
              />
              <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                IDR
              </span>
            </div>
            {errors.amount_planned ? <span className="text-xs font-medium text-rose-500">{errors.amount_planned}</span> : null}
          </label>

          <label className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface px-4 py-3 text-sm font-medium text-text shadow-sm transition">
            <span>Aktifkan carryover ke minggu berikutnya</span>
            <button
              type="button"
              role="switch" aria-checked={values.carryover_enabled} aria-label="Aktifkan carryover" onClick={() => handleChange('carryover_enabled', !values.carryover_enabled)}
              className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer items-center rounded-full ${
                values.carryover_enabled ? 'bg-brand/80' : 'bg-border/80'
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
            Catatan
            <textarea
              value={values.notes}
              onChange={(event) => handleChange('notes', event.target.value)}
              className="h-28 w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-text shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              placeholder="Opsional"
            />
          </label>

        </form>
    </Modal>
  );
}
