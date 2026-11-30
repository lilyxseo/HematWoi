import { ChevronRight } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";

const LABELS = {
  "/": "Beranda",
  "/transactions": "Transaksi",
  "/transaction/add": "Tambah Transaksi",
  "/transactions/new": "Tambah Transaksi",
  "/calendar": "Kalender",
  "/reports": "Laporan",
  "/reports/pro": "Laporan Pro",
  "/financial-health": "Kesehatan Keuangan",
  "/budgets": "Anggaran",
  "/budgets/simulation/salary": "Simulasi Gajian",
  "/debts": "Hutang",
  "/goals": "Target",
  "/challenges": "Tantangan",
  "/categories": "Kategori",
  "/wishlist": "Wishlist",
  "/accounts": "Akun",
  "/subscriptions": "Langganan",
  "/data": "Data",
  "/import": "Impor Data",
  "/settings": "Pengaturan",
  "/admin": "Admin",
  "/profile": "Profil",
};

const PARENTS = {
  "/transaction/add": "/transactions",
  "/transactions/new": "/transactions",
  "/reports/pro": "/reports",
  "/budgets/simulation/salary": "/budgets",
  "/import": "/data",
};

function getTrail(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return [];
  const parent = PARENTS[path];
  return ["/", ...(parent ? [parent] : []), path];
}

export default function Breadcrumbs() {
  const { pathname } = useLocation();
  const trail = getTrail(pathname);
  if (!trail.length) return null;

  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted">
      <ol className="flex min-w-0 flex-wrap items-center gap-1.5">
        {trail.map((path, index) => {
          const isCurrent = index === trail.length - 1;
          const label = LABELS[path] || decodeURIComponent(path.split("/").pop() || "");
          return (
            <li key={path} className="flex min-w-0 items-center gap-1.5">
              {index > 0 && <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
              {isCurrent ? (
                <span aria-current="page" className="max-w-[16rem] truncate font-semibold text-text">{label}</span>
              ) : (
                <NavLink to={path} className="rounded-md hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  {label}
                </NavLink>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
