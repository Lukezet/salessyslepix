import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { DEFAULT_PAYMENT_SETTINGS, PAYMENT_METHODS, addCashMovement, arqueoMethods, closeCash, getCurrentCash, openCash } from "../../services/gastronomy";
import { formatPrice } from "../../utils/format";
import { formatDateTime } from "../../utils/formatDateTime";
import { hasPermission } from "../../services/permissions";
import { useAuth } from "../../store/auth";
import Modal from "./Modal";
import PaymentMethodsConfig from "./PaymentMethodsConfig";

const isIn = (kind) => kind === 1 || String(kind).toLowerCase() === "in";
const amountOk = (value) => value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
const diffClass = (value) => (value === 0 ? "" : "font-bold text-red-700");

export default function Cash() {
  const { print, paymentSettings, setPaymentSettings } = useOutletContext();
  const canManage = useAuth((state) => hasPermission(state, "catalog.manage"));
  const [configuring, setConfiguring] = useState(false);
  const { enabled } = paymentSettings ?? DEFAULT_PAYMENT_SETTINGS;
  const [cash, setCash] = useState(undefined); // undefined: cargando · null: sin caja abierta
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState("");
  const [movement, setMovement] = useState({ kind: "2", amount: "", reason: "" });
  const [counted, setCounted] = useState({});
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [closed, setClosed] = useState(null);

  const load = useCallback(async () => {
    try { setCash(await getCurrentCash()); setError(""); }
    catch (cause) { setError(cause.message || "No se pudo cargar la caja."); setCash((current) => current ?? null); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (action) => {
    setBusy(true); setError("");
    try { await action(); } catch (cause) { setError(cause.message || "No se pudo completar la operación."); }
    finally { setBusy(false); }
  };
  const open = (event) => { event.preventDefault(); if (!amountOk(opening)) { setError("Ingresá el fondo inicial (0 o más)."); return; } run(async () => { await openCash(Number(opening)); setOpening(""); setClosed(null); await load(); }); };
  const addMovement = (event) => {
    event.preventDefault();
    if (!(Number(movement.amount) > 0) || !movement.reason.trim()) { setError("Cargá un monto mayor a 0 y el motivo."); return; }
    run(async () => { await addCashMovement(Number(movement.kind), Number(movement.amount), movement.reason.trim()); setMovement({ ...movement, amount: "", reason: "" }); await load(); });
  };
  const methods = cash ? [...new Set([...PAYMENT_METHODS, ...Object.keys(cash.expectedByMethod ?? {})])] : [];
  const countedNumbers = Object.fromEntries(methods.map((method) => [method, Number(counted[method]) || 0]));
  const close = () => run(async () => {
    const result = await closeCash(countedNumbers, note.trim());
    const expected = result.expectedByMethod ?? cash.expectedByMethod ?? {};
    const rows = arqueoMethods(enabled, expected, result.counted ?? countedNumbers, result.differenceByMethod).map((method) => {
      const real = result.counted?.[method] ?? countedNumbers[method] ?? 0;
      return { method, expected: expected[method] ?? 0, counted: real, difference: result.differenceByMethod?.[method] ?? real - (expected[method] ?? 0) };
    });
    setClosed({ methods: rows, note: note.trim(), closedAt: new Date().toISOString() });
    setConfirming(false); setCounted({}); setNote(""); await load();
  });

  if (cash === undefined) return error ? <p role="alert">{error}</p> : <p role="status">Cargando caja…</p>;
  const expected = cash?.expectedByMethod ?? {};
  const averageTicket = cash?.ordersCount ? cash.salesTotal / cash.ordersCount : 0;

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Caja</h1>
      {canManage && paymentSettings && <button type="button" className="admin-secondary gx-touch px-3" onClick={() => setConfiguring(true)}>Medios de pago</button>}
    </div>
    {error && <p role="alert" className="rounded-xl border border-red-400 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {closed && <section aria-label="Resumen del cierre" className="admin-glass space-y-2 rounded-2xl p-4">
      <h2 className="text-lg font-bold">Caja cerrada</h2>
      <ClosingTable rows={closed.methods} />
      <button type="button" className="admin-secondary gx-touch px-4" onClick={() => print("cash", closed)}>Imprimir resumen</button>
    </section>}
    {cash === null ? <form onSubmit={open} className="admin-glass max-w-md space-y-3 rounded-2xl p-4">
      <h2 className="text-lg font-bold">Abrir caja</h2>
      <label className="block text-sm font-semibold">Fondo inicial en efectivo<input type="number" min="0" step="0.01" inputMode="decimal" className="inputRan gx-touch mt-1 w-full" value={opening} onChange={(e) => setOpening(e.target.value)} /></label>
      <button className="gx-cta w-full" disabled={busy}>Abrir caja</button>
    </form> : <>
      <p className="text-sm text-slate-600">Abierta {formatDateTime(cash.openedAt)}{cash.openedBy && ` por ${cash.openedBy}`} con fondo de {formatPrice(cash.openingAmount)}.</p>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Ventas del turno", formatPrice(cash.salesTotal)], ["Pedidos", cash.ordersCount], ["Ticket promedio", formatPrice(averageTicket)], ["Delivery", cash.deliveryCount]].map(([label, value]) => <div key={label} className="admin-glass rounded-2xl p-3"><dt className="text-sm text-slate-600">{label}</dt><dd className="text-xl font-bold">{value}</dd></div>)}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="admin-glass space-y-2 rounded-2xl p-4" aria-label="Movimientos">
          <h2 className="text-lg font-bold">Movimientos del turno</h2>
          {(cash.movements ?? []).length === 0 ? <p className="text-sm text-slate-600">Sin movimientos.</p> : <ul className="space-y-1 text-sm">
            {cash.movements.map((m, index) => <li key={m.id ?? index} className="flex justify-between gap-3"><span>{isIn(m.kind) ? "Ingreso" : "Retiro"} · {m.reason}</span><span>{isIn(m.kind) ? "" : "− "}{formatPrice(m.amount)}</span></li>)}</ul>}
          <form onSubmit={addMovement} className="grid gap-2 border-t border-slate-300 pt-3">
            <label className="text-sm font-semibold">Tipo<select className="inputRan gx-touch mt-1 w-full" value={movement.kind} onChange={(e) => setMovement({ ...movement, kind: e.target.value })}><option value="2">Retiro</option><option value="1">Ingreso</option></select></label>
            <label className="text-sm font-semibold">Monto<input type="number" min="0" step="0.01" inputMode="decimal" className="inputRan gx-touch mt-1 w-full" value={movement.amount} onChange={(e) => setMovement({ ...movement, amount: e.target.value })} /></label>
            <label className="text-sm font-semibold">Motivo<input maxLength={200} className="inputRan gx-touch mt-1 w-full" value={movement.reason} onChange={(e) => setMovement({ ...movement, reason: e.target.value })} /></label>
            <button className="admin-secondary gx-touch px-4" disabled={busy}>Registrar movimiento</button>
          </form>
        </section>
        <section className="admin-glass space-y-2 rounded-2xl p-4" aria-label="Cierre de caja">
          <h2 className="text-lg font-bold">Cerrar caja</h2>
          <table className="w-full text-sm"><thead><tr className="text-left"><th scope="col">Medio</th><th scope="col">Sistema</th><th scope="col">Contado</th><th scope="col" className="text-right">Diferencia</th></tr></thead>
            <tbody>{arqueoMethods(enabled, expected).map((method) => { const diff = countedNumbers[method] - (expected[method] ?? 0); return <tr key={method}>
              <th scope="row" className="py-1 text-left font-normal">{method}</th><td>{formatPrice(expected[method] ?? 0)}</td>
              <td><input type="number" min="0" step="0.01" inputMode="decimal" aria-label={`Contado en ${method}`} className="inputRan gx-touch w-28" value={counted[method] ?? ""} onChange={(e) => setCounted({ ...counted, [method]: e.target.value })} /></td>
              <td className={`text-right ${counted[method] ? diffClass(diff) : ""}`}>{counted[method] ? formatPrice(diff) : "—"}</td></tr>; })}</tbody></table>
          <label className="block text-sm font-semibold">Nota del cierre (opcional)<input className="inputRan gx-touch mt-1 w-full" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button type="button" className="gx-cta w-full" disabled={busy} onClick={() => setConfirming(true)}>Cerrar caja</button>
        </section>
      </div>
    </>}
    {configuring && <PaymentMethodsConfig settings={paymentSettings} onSaved={setPaymentSettings} onClose={() => setConfiguring(false)} />}
    {confirming && <Modal title="¿Cerrar la caja?" onClose={() => setConfirming(false)}>
      <p className="mb-4 text-sm">Se guarda el conteo y la caja no se puede reabrir. Después podés imprimir el resumen.</p>
      <div className="flex justify-end gap-2"><button type="button" className="admin-secondary gx-touch px-4" onClick={() => setConfirming(false)}>Volver</button><button type="button" className="gx-cta" disabled={busy} onClick={close}>{busy ? "Cerrando…" : "Cerrar caja"}</button></div>
    </Modal>}
  </div>;
}

function ClosingTable({ rows }) {
  return <table className="w-full text-sm"><thead><tr className="text-left"><th scope="col">Medio</th><th scope="col">Sistema</th><th scope="col">Contado</th><th scope="col" className="text-right">Diferencia</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.method}><th scope="row" className="py-1 text-left font-normal">{row.method}</th><td>{formatPrice(row.expected)}</td><td>{formatPrice(row.counted)}</td><td className={`text-right ${diffClass(row.difference)}`}>{formatPrice(row.difference)}</td></tr>)}</tbody></table>;
}
