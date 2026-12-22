import { FilePlus, ListChecks } from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import { getSummary } from "../../services/collections";
import { argentinaToday, formatDay } from "../../services/collectionsRules";
import { formatPrice } from "../../utils/format";
import { LoadState, useLoad } from "./shared";

const CARDS = [
  ["lent", "Capital prestado"], ["expectedInterest", "Interés esperado"], ["collected", "Cobrado"], ["pending", "Por cobrar"],
  ["overdue", "Vencido"], ["collectedToday", "Cobrado hoy"], ["activeLoans", "Préstamos activos", true], ["customers", "Clientes", true],
];

const ACCESS = [
  { to: "prestamos/nuevo", label: "Crear un nuevo préstamo", Icon: FilePlus },
  { to: "prestamos", label: "Ver lista de préstamos", Icon: ListChecks },
];

export default function CollectionsHome() {
  const { base } = useOutletContext();
  const summary = useLoad(getSummary);
  return <div className="space-y-5">
    <div>
      <h1 className="text-2xl font-bold">¡Bienvenido!</h1>
      <p className="text-slate-600">Creá nuevos préstamos o entrá a la lista de los que ya tenés guardados. Hoy es {formatDay(argentinaToday())}.</p>
    </div>
    <h2 className="text-center text-lg font-semibold">¿Qué querés hacer hoy?</h2>
    <div className="grid gap-4 sm:grid-cols-2">
      {ACCESS.map((item) =>
        <Link key={item.to} to={`${base}/${item.to}`} className="admin-card flex flex-col items-center gap-3 rounded-2xl border border-slate-300 p-8 text-center text-lg font-bold">
          <item.Icon size={72} aria-hidden="true" />{item.label}
        </Link>)}
    </div>
    <LoadState {...summary}>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CARDS.map(([key, label, count]) => <div key={key} className="admin-card min-w-0 rounded-2xl border border-slate-300 p-4">
          <dt className="text-sm text-slate-600">{label}</dt>
          <dd className="break-words text-xl font-bold">{count ? summary.data?.[key] : formatPrice(summary.data?.[key])}</dd>
        </div>)}
      </dl>
    </LoadState>
  </div>;
}
