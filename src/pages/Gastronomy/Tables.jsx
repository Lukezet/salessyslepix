import { useCallback, useEffect, useState } from "react";
import { getTables, minutesSince, tableStateLabel } from "../../services/gastronomy";
import { hasPermission } from "../../services/permissions";
import { useAuth } from "../../store/auth";
import { formatPrice } from "../../utils/format";
import TableAccount from "./TableAccount";
import TablesConfig from "./TablesConfig";

const REFRESH_MS = 10000;

export default function Tables() {
  const canManage = useAuth((state) => hasPermission(state, "catalog.manage"));
  const [tables, setTables] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const [openId, setOpenId] = useState(null);
  const [configuring, setConfiguring] = useState(false);

  const load = useCallback(async () => {
    try { setTables(await getTables()); setNow(Date.now()); setStatus("ready"); setError(""); }
    catch (cause) { setError(cause.message || "No se pudieron cargar las mesas."); setStatus((current) => (current === "loading" ? "error" : current)); }
  }, []);
  // Con la cuenta abierta la grilla no se refresca: se vuelve a cargar al regresar.
  useEffect(() => {
    if (openId !== null) return;
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load, openId]);

  if (openId !== null) return <TableAccount id={openId} onBack={() => setOpenId(null)} />;
  if (status === "loading") return <p role="status">Cargando mesas…</p>;
  if (status === "error") return <p role="alert">{error} <button type="button" className="underline" onClick={load}>Reintentar</button></p>;

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Mesas</h1>
      {canManage && <button type="button" className="admin-secondary gx-touch px-3" onClick={() => setConfiguring(true)}>Configurar mesas</button>}
    </div>
    {error && <p role="alert" className="rounded-xl border border-red-400 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {tables.length === 0
      ? <p className="text-slate-600">Todavía no hay mesas cargadas.{canManage ? " Tocá «Configurar mesas» para crearlas." : " Pedile a un administrador que las cree."}</p>
      : <ul className="gx-tables">
        {tables.map((table) => <li key={table.id}><button type="button" className="gx-table w-full" data-state={table.state} onClick={() => setOpenId(table.id)}>
          <span className="block text-lg font-bold">{table.name}</span>
          <span className="block text-sm font-semibold">{tableStateLabel(table.state)}</span>
          {table.state !== "free" && <span className="block text-sm text-slate-600">{formatPrice(table.total)}{table.openedAt && ` · ${minutesSince(table.openedAt, now)} min`}</span>}
        </button></li>)}
      </ul>}
    {configuring && <TablesConfig tables={tables} onSaved={load} onClose={() => setConfiguring(false)} />}
  </div>;
}
