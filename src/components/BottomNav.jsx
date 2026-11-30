import { NavLink } from "react-router-dom";
import { BarChart3, Home, ListChecks, Plus, Wallet } from "lucide-react";
import { useTransactionFormPrefetch } from "../hooks/useTransactionFormPrefetch";

const items = [
  { to: "/", label: "Beranda", icon: Home, end: true },
  { to: "/transactions", label: "Transaksi", icon: ListChecks },
  { to: "/transaction/add", label: "Tambah", icon: Plus, primary: true },
  { to: "/budgets", label: "Anggaran", icon: Wallet },
  { to: "/reports", label: "Laporan", icon: BarChart3 },
];

export default function BottomNav() {
  const { prefetchAddForm } = useTransactionFormPrefetch();

  return (
    <nav
      aria-label="Navigasi utama seluler"
      className="fixed inset-x-0 bottom-0 z-[55] border-t border-border bg-surface-1/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgb(0_0_0/0.06)] backdrop-blur md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ to, label, icon: Icon, primary, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end ?? false}
            onMouseEnter={primary ? prefetchAddForm : undefined}
            onFocus={primary ? prefetchAddForm : undefined}
            onTouchStart={primary ? prefetchAddForm : undefined}
            className={({ isActive }) =>
              `flex min-h-[64px] min-w-0 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${isActive ? "text-brand" : "text-muted hover:text-text"}`
            }
            aria-label={label === "Tambah" ? "Tambah transaksi" : label}
          >
            <span className={primary ? "flex h-9 w-9 items-center justify-center rounded-2xl bg-brand text-white shadow-sm" : "flex h-7 w-7 items-center justify-center"}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
