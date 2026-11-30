import { PlusCircle, Wallet, CreditCard } from "lucide-react";
import Card, { CardHeader } from "./Card";
import QuickActionCard from "./dashboard/QuickActionCard";
import { useTransactionFormPrefetch } from "../hooks/useTransactionFormPrefetch";

export default function QuickActions() {
  const { prefetchAddForm } = useTransactionFormPrefetch();
  const actions = [
    {
      to: "/transaction/add",
      label: "Tambah Transaksi",
      icon: PlusCircle,
      shortcut: "Catat pemasukan, pengeluaran, atau transfer",
      onMouseEnter: prefetchAddForm,
      onTouchStart: prefetchAddForm,
      onClick: prefetchAddForm,
    },
    {
      to: "/budgets",
      label: "Kelola Anggaran",
      icon: Wallet,
      shortcut: "Atur batas pengeluaran",
    },
    {
      to: "/subscriptions",
      label: "Kelola Langganan",
      icon: CreditCard,
      shortcut: "Pantau tagihan rutin",
    },
  ];

  return (
    <Card className="h-full">
      <CardHeader
        title="Aksi Cepat"
        subtext="Akses cepat ke aksi favoritmu"
      />
      <div className="grid grid-cols-1 gap-4">
        {actions.map((action) => (
          <QuickActionCard
            key={action.to}
            to={action.to}
            icon={action.icon}
            title={action.label}
            hint={action.shortcut}
            onMouseEnter={action.onMouseEnter}
            onTouchStart={action.onTouchStart}
            onClick={action.onClick}
          />
        ))}
      </div>
    </Card>
  );
}
