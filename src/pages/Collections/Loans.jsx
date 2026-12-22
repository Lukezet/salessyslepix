import { useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { deleteLoan, getLoans } from "../../services/collections";
import { FREQUENCIES, LOAN_STATUSES, formatCustomerNumber, formatDay } from "../../services/collectionsRules";
import { formatPrice } from "../../utils/format";
import { LoadState, Pager, inputClass, useLoad } from "./shared";

const PAGE_SIZE = 20;

export default function Loans() {
  const { base, canManage } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const customerId = params.get("cliente") || undefined;
  const status = params.get("estado") || undefined;
  const page = Number(params.get("pagina")) || 1;
  const list = useLoad(() => getLoans({ customerId, status, page, pageSize: PAGE_SIZE }), `${customerId}|${status}|${page}`);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const update = (changes) => setParams((current) => {
    for (const [key, value] of Object.entries(changes)) { if (value) current.set(key, value); else current.delete(key); }
    return current;
  });
  const remove = async (loan) => {
    if (!window.confirm(`¿Seguro que querés eliminar el préstamo de ${loan.customer.name} por ${formatPrice(loan.principal)}?`)) return;
    setBusy(true); setError("");
    try { await deleteLoan(loan.id); list.reload(); }
    catch (cause) { setError(cause.message || "No se pudo eliminar el préstamo."); }
    finally { setBusy(false); }
  };
  const customerName = customerId && list.data?.items[0]?.customer.name;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{customerName ? `Préstamos de ${customerName}` : "Préstamos"}</h1>
      {canManage && <Link className="gx-cta" to={`${base}/prestamos/nuevo`}>Nuevo préstamo</Link>}
    </div>
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-sm font-semibold">Estado
        <select className={inputClass} value={status ?? ""} onChange={(event) => update({ estado: event.target.value, pagina: "" })}>
          <option value="">Todos</option>
          {Object.entries(LOAN_STATUSES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      {customerId && <Link className="underline" to={`${base}/prestamos`}>Ver todos los clientes</Link>}
    </div>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <LoadState {...list} empty={list.data?.items.length === 0 && "No hay préstamos para mostrar."}>
      <div className="admin-card overflow-x-auto rounded-2xl border border-slate-300">
        <table className="w-full text-left text-sm">
          <thead><tr>{["Cliente", "Monto", "Fecha", "Cuotas", "Por cobrar", "Estado", "Acciones"].map((title) => <th key={title} className="p-3">{title}</th>)}</tr></thead>
          <tbody>{list.data?.items.map((loan) => <tr key={loan.id} className="border-t border-slate-200">
            <td className="p-3">{formatCustomerNumber(loan.customer.number)}<br /><strong>{loan.customer.name}</strong></td>
            <td className="p-3 whitespace-nowrap">{formatPrice(loan.principal)}</td>
            <td className="p-3 whitespace-nowrap">{formatDay(loan.startDate)}</td>
            <td className="p-3 whitespace-nowrap">{loan.installments} · {FREQUENCIES[loan.frequency]}</td>
            <td className="p-3 whitespace-nowrap">{formatPrice(loan.pending)}{loan.overdue > 0 && <span className="block text-red-700">Vencido {formatPrice(loan.overdue)}</span>}</td>
            <td className="p-3 whitespace-nowrap">{LOAN_STATUSES[loan.status] ?? loan.status}</td>
            <td className="p-3"><div className="flex gap-2">
              <Link className="admin-secondary gx-touch px-3" to={`${base}/prestamos/${loan.id}`}>Ver</Link>
              {canManage && <>
                <Link className="admin-secondary gx-touch px-3" to={`${base}/prestamos/${loan.id}/duplicar`}>Duplicar</Link>
                <Link className="admin-secondary gx-touch px-3" to={`${base}/prestamos/${loan.id}/editar`}>Editar</Link>
                <button type="button" className="admin-secondary gx-touch px-3" disabled={busy} onClick={() => remove(loan)}>Eliminar</button>
              </>}
            </div></td>
          </tr>)}</tbody>
        </table>
      </div>
      <Pager page={page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={(next) => update({ pagina: String(next) })} />
    </LoadState>
  </div>;
}
