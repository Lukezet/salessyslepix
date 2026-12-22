import { useCallback, useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { addRound, closeTable, getCurrentCash, getTable, mergeRoundLines, minutesSince, requestBill, tableDue, tableStateLabel } from "../../services/gastronomy";
import { hasPermission } from "../../services/permissions";
import { useAuth } from "../../store/auth";
import { formatPrice } from "../../utils/format";
import Modal from "./Modal";
import { LineList, ProductBrowser } from "./OrderBuilder";
import { detailsOf, useCatalog, useOrderLines } from "./useOrderBuilder";
import PaymentModal from "./PaymentModal";

const REFRESH_MS = 10000;

function RoundModal({ table, onSent, onClose }) {
  const { print } = useOutletContext();
  const catalog = useCatalog();
  const builder = useOrderLines();
  const { lines, patchLine } = builder;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(null);
  const total = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const send = async () => {
    if (!lines.length) return setError("Agregá al menos un producto.");
    setBusy(true); setError("");
    const payload = { details: detailsOf(lines) };
    // La misma clave mientras la ronda no cambie evita duplicarla si se reintenta tras un corte.
    const fingerprint = JSON.stringify(payload);
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: crypto.randomUUID() };
    try {
      const order = await addRound(table.id, payload, request.current.key);
      print("comanda", { ...order, tableName: table.name });
      await onSent(); onClose();
    } catch (cause) { setError(cause.message || "No se pudo mandar la ronda."); setBusy(false); }
  };
  return <Modal title={`Agregar ronda · ${table.name}`} maxWidth="64rem" onClose={busy ? () => {} : onClose}>
    {catalog.status === "loading" && <p role="status">Cargando productos…</p>}
    {catalog.status === "error" && <p role="alert">No se pudo cargar el catálogo. Cerrá y volvé a intentar.</p>}
    {catalog.status === "ready" && <div className="space-y-4">
      <ProductBrowser catalog={catalog} builder={builder} />
      <LineList lines={lines} patchLine={patchLine} />
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="button" className="gx-cta w-full" disabled={busy || !lines.length} onClick={send}>{busy ? "Enviando…" : `Mandar a cocina ${formatPrice(total)}`}</button>
    </div>}
  </Modal>;
}

export default function TableAccount({ id, onBack }) {
  const { print } = useOutletContext();
  const canCollect = useAuth((state) => hasPermission(state, "payments.collect"));
  const [detail, setDetail] = useState(null);
  const [cash, setCash] = useState(undefined); // undefined: cargando · null: sin caja abierta
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const [discount, setDiscount] = useState("");
  const [adding, setAdding] = useState(false);
  const [paying, setPaying] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setDetail(await getTable(id)); setNow(Date.now()); setStatus("ready"); setError(""); }
    catch (cause) { setError(cause.message || "No se pudo cargar la mesa."); setStatus((current) => (current === "loading" ? "error" : current)); }
  }, [id]);
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => { getCurrentCash().catch(() => null).then(setCash); }, []);

  if (status === "loading") return <p role="status">Cargando mesa…</p>;
  if (status === "error") return <p role="alert">{error} <button type="button" className="underline" onClick={load}>Reintentar</button> · <button type="button" className="underline" onClick={onBack}>Volver a las mesas</button></p>;

  const { table, rounds } = detail;
  const percent = Number(discount) || 0;
  const { discount: discountAmount, due } = tableDue(detail.total, detail.paid, percent);
  const lines = mergeRoundLines(rounds);
  const discountInvalid = discount !== "" && (percent < 0 || percent > 100);

  const bill = async () => {
    setBusy(true); setError("");
    try { await requestBill(id); print("precuenta", { tableName: table.name, lines, total: detail.total }); await load(); }
    catch (cause) { setError(cause.message || "No se pudo pedir la cuenta."); }
    finally { setBusy(false); }
  };
  const close = async ({ payments, change }) => {
    await closeTable(id, payments, percent);
    print("ticket", {
      tableName: table.name, channel: 4, createdAt: new Date().toISOString(), details: lines, payments, change,
      totals: { subtotal: detail.total, discount: discountAmount, fee: 0, total: detail.total - discountAmount },
    });
    onBack();
  };

  return <div className="space-y-3">
    <button type="button" className="admin-secondary gx-touch px-3" onClick={onBack}>← Volver a las mesas</button>
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h1 className="text-2xl font-bold">{table.name}</h1>
      <span className="admin-chip">{tableStateLabel(table.state)}</span>
    </div>
    {error && <p role="alert" className="rounded-xl border border-red-400 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {rounds.length === 0 ? <p className="text-slate-600">La mesa está libre. Agregá la primera ronda.</p> : <ol className="space-y-2" aria-label="Rondas">
      {rounds.map((round, index) => <li key={round.id} className="admin-card rounded-2xl border-2 border-slate-900 p-3">
        <div className="flex items-baseline justify-between gap-2"><strong>Ronda {index + 1}</strong><span className="text-sm text-slate-600">hace {minutesSince(round.createdAt, now)} min · {formatPrice(round.total)}</span></div>
        <ul>{round.details.map((line) => <li key={line.id}>{line.quantity}× {line.name}{line.note && <em className="block text-sm text-slate-600">→ {line.note}</em>}</li>)}</ul>
      </li>)}
    </ol>}
    <dl className="grid grid-cols-2 gap-1 text-sm">
      <dt>Total</dt><dd className="text-right">{formatPrice(detail.total)}</dd>
      {discountAmount > 0 && <><dt>Descuento</dt><dd className="text-right">− {formatPrice(discountAmount)}</dd></>}
      <dt className="text-lg font-bold">A cobrar</dt><dd className="text-right text-lg font-bold">{formatPrice(due)}</dd>
    </dl>
    {canCollect && rounds.length > 0 && <label className="flex items-center justify-between gap-3 text-sm font-semibold">Descuento %
      <input type="number" min="0" max="100" step="1" inputMode="decimal" className="inputRan gx-touch w-24" value={discount} onChange={(e) => setDiscount(e.target.value)} /></label>}
    {discountInvalid && <p role="alert" className="text-sm text-red-700">El descuento va de 0 a 100 %.</p>}
    {canCollect && cash === null && <p id="gx-nocash" role="status" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">No hay caja abierta, así que todavía no se puede cobrar.</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="gx-cta" onClick={() => setAdding(true)}>Agregar ronda</button>
      <button type="button" className="admin-secondary gx-touch px-3" disabled={busy || !rounds.length} onClick={bill}>Pedir cuenta</button>
      {canCollect && <button type="button" className="admin-secondary gx-touch px-3" disabled={!rounds.length || due <= 0 || cash === null || discountInvalid} aria-describedby={cash === null ? "gx-nocash" : undefined} onClick={() => setPaying(true)}>Cobrar y cerrar {formatPrice(due)}</button>}
    </div>
    {adding && <RoundModal table={table} onSent={load} onClose={() => setAdding(false)} />}
    {paying && <PaymentModal title={`Cobrar ${table.name}`} total={due} onConfirm={close} onClose={() => setPaying(false)} />}
  </div>;
}
