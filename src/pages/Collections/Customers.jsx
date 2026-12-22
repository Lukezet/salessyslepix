import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import Modal from "../Gastronomy/Modal";
import { getCustomers, updateCustomer } from "../../services/collections";
import { customerPayload, formatCustomerNumber } from "../../services/collectionsRules";
import { formatPrice } from "../../utils/format";
import CustomerFields from "./CustomerFields";
import { LoadState, Pager, inputClass, useLoad } from "./shared";

const PAGE_SIZE = 20;

export default function Customers() {
  const { base, canManage } = useOutletContext();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState({ q: "", page: 1 });
  const [editing, setEditing] = useState(null);
  useEffect(() => {
    const timer = setTimeout(() => setQuery((current) => (current.q === search.trim() ? current : { q: search.trim(), page: 1 })), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const list = useLoad(() => getCustomers({ ...query, q: query.q || undefined, pageSize: PAGE_SIZE }), JSON.stringify(query));
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold">Clientes</h1>
    <label className="block text-sm font-semibold">¿Qué préstamos o clientes buscás?
      <input type="search" className={inputClass} placeholder="Buscar por nombre, DNI o número de cliente" value={search} onChange={(event) => setSearch(event.target.value)} />
    </label>
    <LoadState {...list} empty={list.data?.items.length === 0 && (query.q ? "Sin resultados. Probá con otra búsqueda." : "Todavía no hay clientes. Se crean al cargar el primer préstamo.")}>
      <div className="admin-card overflow-x-auto rounded-2xl border border-slate-300">
        <table className="w-full text-left text-sm">
          <thead><tr><th className="p-3">#N Cliente</th><th className="p-3">Nombre</th><th className="p-3">DNI</th><th className="p-3">Préstamos</th><th className="p-3">Por cobrar</th>{canManage && <th className="p-3"><span className="sr-only">Acciones</span></th>}</tr></thead>
          <tbody>{list.data?.items.map((customer) => <tr key={customer.id} className="border-t border-slate-200">
            <td className="p-3 whitespace-nowrap">{formatCustomerNumber(customer.number)}</td>
            <td className="p-3"><Link className="gx-touch inline-flex items-center font-semibold underline" to={`${base}/prestamos?cliente=${customer.id}`}>{customer.name}</Link></td>
            <td className="p-3">{customer.documentNumber || "—"}</td>
            <td className="p-3">{customer.loans}</td>
            <td className="p-3 whitespace-nowrap">{formatPrice(customer.pending)}</td>
            {canManage && <td className="p-3"><button type="button" className="admin-secondary gx-touch px-3" onClick={() => setEditing(customer)} aria-label={`Editar a ${customer.name}`}>Editar</button></td>}
          </tr>)}</tbody>
        </table>
      </div>
      <Pager page={query.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={(page) => setQuery({ ...query, page })} />
    </LoadState>
    {editing && <CustomerModal customer={editing} onSaved={list.reload} onClose={() => setEditing(null)} />}
  </div>;
}

function CustomerModal({ customer, onSaved, onClose }) {
  const [form, setForm] = useState(() => Object.fromEntries(["number", "name", "documentNumber", "phone", "address"].map((key) => [key, String(customer[key] ?? "")])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try { await updateCustomer(customer.id, customerPayload(form)); onSaved(); onClose(); }
    catch (cause) { setError(cause.message || "No se pudo guardar el cliente."); setBusy(false); }
  };
  return <Modal title="Editar cliente" onClose={busy ? () => {} : onClose}>
    <form onSubmit={submit} className="space-y-3">
      <CustomerFields value={form} onChange={setForm} />
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="gx-cta w-full" disabled={busy}>{busy ? "Guardando…" : "Guardar cliente"}</button>
    </form>
  </Modal>;
}
