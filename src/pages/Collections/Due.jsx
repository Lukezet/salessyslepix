import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { getDue } from "../../services/collections";
import { formatCustomerNumber, formatDay } from "../../services/collectionsRules";
import { formatPrice } from "../../utils/format";
import PaymentModal from "./PaymentModal";
import { LoadState, useLoad } from "./shared";

export default function Due() {
  const { base } = useOutletContext();
  const due = useLoad(getDue);
  const [paying, setPaying] = useState(null);
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold">Cobrar hoy</h1>
    <p className="text-slate-600">Cuotas vencidas y las que vencen hoy, de la más vieja a la más nueva.</p>
    <LoadState {...due} empty={due.data?.length === 0 && "No hay nada para cobrar hoy."}>
      <ul className="space-y-3">
        {due.data?.map((item) => <li key={item.installmentId} className="admin-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300 p-4">
          <div className="min-w-0">
            <Link to={`${base}/prestamos/${item.loanId}`} className="font-bold underline">{formatCustomerNumber(item.customer.number)} {item.customer.name}</Link>
            <p className="text-sm text-slate-600">Cuota {item.number} · vence {formatDay(item.dueDate)}{item.overdue && <strong className="ml-2 text-red-700">Vencida</strong>}</p>
          </div>
          <div className="flex items-center gap-3">
            <strong>{formatPrice(item.remaining)}</strong>
            <button type="button" className="gx-cta" onClick={() => setPaying(item)} aria-label={`Cobrar cuota ${item.number} de ${item.customer.name}`}>Cobrar</button>
          </div>
        </li>)}
      </ul>
    </LoadState>
    {paying && <PaymentModal title={`Cobrar a ${paying.customer.name}`} loanId={paying.loanId} remaining={paying.remaining} onPaid={due.reload} onClose={() => setPaying(null)} />}
  </div>;
}
