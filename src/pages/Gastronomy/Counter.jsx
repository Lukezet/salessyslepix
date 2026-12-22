import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { CHANNELS, channelLabel, createGastronomyOrder, getCurrentCash, getPendingOrders, minutesSince, orderTotals, payOrder, searchCustomers } from "../../services/gastronomy";
import { hasPermission } from "../../services/permissions";
import { useAuth } from "../../store/auth";
import { argentineWhatsApp } from "../../services/whatsapp";
import { formatPrice } from "../../utils/format";
import { LineList, ProductBrowser } from "./OrderBuilder";
import { detailsOf, useCatalog, useOrderLines } from "./useOrderBuilder";
import PaymentModal from "./PaymentModal";
import ReadyOrders from "./ReadyOrders";

const EMPTY_CUSTOMER = { phone: "", name: "", address: "" };

export default function Counter() {
  const { print } = useOutletContext();
  const canCollect = useAuth((state) => hasPermission(state, "payments.collect"));
  const catalog = useCatalog();
  const [cash, setCash] = useState(undefined); // undefined: cargando · null: sin caja abierta
  const [channel, setChannel] = useState(1);
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [suggestions, setSuggestions] = useState([]);
  const [fee, setFee] = useState("");
  const [discount, setDiscount] = useState("");
  const [paying, setPaying] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lastSale, setLastSale] = useState(null);
  const [pending, setPending] = useState([]);
  const [charging, setCharging] = useState(null);
  const request = useRef(null);
  const builder = useOrderLines(() => setLastSale(null));
  const { lines, setLines, patchLine } = builder;

  useEffect(() => { getCurrentCash().catch(() => null).then(setCash); }, []);

  const loadPending = useCallback(() => {
    if (canCollect) getPendingOrders().then(setPending).catch(() => {});
  }, [canCollect]);
  useEffect(() => { loadPending(); }, [loadPending]);

  // Búsqueda de clientes por teléfono o nombre (Retira y Delivery), con pausa al tipear.
  useEffect(() => {
    const q = customer.phone.trim();
    if (channel === 1 || q.length < 3) return;
    let active = true;
    const timer = setTimeout(() => searchCustomers(q).then((rows) => { if (active) setSuggestions(rows); }).catch(() => {}), 300);
    return () => { active = false; clearTimeout(timer); };
  }, [customer.phone, channel]);

  const totals = orderTotals({ items: lines, discountPercent: discount, deliveryFee: channel === 3 ? fee : 0 });
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const phone = channel === 1 ? "" : customer.phone.trim(); // Mostrador no guarda teléfono.
  const whatsapp = argentineWhatsApp(phone);

  const setCustomerField = (field, value) => setCustomer((current) => ({ ...current, [field]: value }));

  const validate = () => {
    if (!lines.length) return "Agregá al menos un producto.";
    if (channel === 3 && (!customer.phone.trim() || !customer.address.trim())) return "Para delivery cargá teléfono y dirección.";
    if (discount !== "" && (Number(discount) < 0 || Number(discount) > 100)) return "El descuento va de 0 a 100 %.";
    if (fee !== "" && Number(fee) < 0) return "El costo de envío no puede ser negativo.";
    return "";
  };
  const submit = async (payments) => {
    const problem = validate();
    if (problem) throw new Error(problem);
    const payload = {
      channel,
      customerName: customer.name.trim() || undefined,
      customerPhone: phone || undefined,
      customerAddress: channel === 3 ? customer.address.trim() : undefined,
      deliveryFee: channel === 3 ? Number(fee) || 0 : 0,
      discountPercent: Number(discount) || 0,
      details: detailsOf(lines),
      payments,
    };
    // La misma clave mientras el pedido no cambie evita duplicar si se reintenta tras un corte.
    const fingerprint = JSON.stringify(payload);
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: crypto.randomUUID() };
    const order = await createGastronomyOrder(payload, request.current.key);
    const sale = {
      id: order.id, channel, createdAt: new Date().toISOString(), customerName: customer.name, customerPhone: phone,
      customerAddress: customer.address, totals, payments: payments ?? [], change: 0,
      details: lines.map((line) => ({
        name: line.name, quantity: line.quantity, price: line.price, note: line.note,
        combo: order.details?.find((detail) => detail.productVariantId === line.variantId)?.combo,
      })),
    };
    setLines([]); setCustomer(EMPTY_CUSTOMER); setSuggestions([]); setFee(""); setDiscount(""); setSheetOpen(false); setError(""); request.current = null;
    setLastSale(sale);
    print("comanda", sale);
    loadPending();
  };
  const sendToKitchen = async () => {
    setBusy(true); setError("");
    try { await submit(undefined); } catch (cause) { setError(cause.message || "No se pudo crear el pedido."); }
    finally { setBusy(false); }
  };
  const charge = async ({ payments, change }) => {
    await submit(payments);
    setLastSale((sale) => ({ ...sale, change }));
  };
  const collect = async ({ payments }) => { await payOrder(charging.id, payments); loadPending(); };
  const startCharge = () => { const problem = validate(); if (problem) setError(problem); else { setError(""); setPaying(true); } };

  if (catalog.status === "loading") return <p role="status">Cargando productos…</p>;
  if (catalog.status === "error") return <p role="alert">No se pudo cargar el catálogo. Recargá la página para intentar de nuevo.</p>;

  const noCash = cash === null;
  const ticket = <div className="gx-ticket admin-glass rounded-2xl p-4 space-y-3" data-open={sheetOpen} role="region" aria-label="Ticket">
    <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Ticket</h2>
      <span className="lg:hidden"><button type="button" className="admin-secondary gx-touch px-3" onClick={() => setSheetOpen(false)}>Cerrar</button></span></div>
    <div role="group" aria-label="Tipo de pedido" className="grid grid-cols-3 gap-2">
      {Object.entries(CHANNELS).filter(([code]) => Number(code) < 4).map(([code, label]) => <button key={code} type="button" className="gx-chip" aria-pressed={channel === Number(code)} onClick={() => setChannel(Number(code))}>{label}</button>)}
    </div>
    {channel !== 1 && <div className="space-y-2">
      <div>
        <label className="block text-sm font-semibold">WhatsApp del cliente{channel === 2 && " (opcional)"}<input className="inputRan gx-touch mt-1 w-full" inputMode="tel" autoComplete="off" aria-describedby={phone ? "gx-whatsapp" : undefined} value={customer.phone} onChange={(e) => setCustomerField("phone", e.target.value)} /></label>
        {phone && <p id="gx-whatsapp" className={`mt-1 text-sm ${whatsapp ? "text-slate-600" : "text-amber-800"}`}>{whatsapp ? `Se avisará a +${whatsapp.replace(/^549/, "54 9 ")}` : "Revisá el número: así no se podrá avisar por WhatsApp."}</p>}
      </div>
      {suggestions.length > 0 && customer.phone.trim().length >= 3 && <ul className="rounded-xl border border-slate-300" aria-label="Clientes encontrados">{suggestions.map((s) => <li key={s.id}>
        <button type="button" className="gx-touch w-full px-3 text-left text-sm hover:bg-slate-100" onClick={() => { setCustomer({ phone: s.phone ?? "", name: s.name ?? "", address: s.address ?? "" }); setSuggestions([]); }}>{s.name} · {s.phone} {s.address && `· ${s.address}`}</button></li>)}</ul>}
      <label className="block text-sm font-semibold">Nombre{channel === 2 && " (opcional)"}<input className="inputRan gx-touch mt-1 w-full" value={customer.name} onChange={(e) => setCustomerField("name", e.target.value)} /></label>
      {channel === 3 && <>
        <label className="block text-sm font-semibold">Dirección<input className="inputRan gx-touch mt-1 w-full" value={customer.address} onChange={(e) => setCustomerField("address", e.target.value)} /></label>
        <label className="block text-sm font-semibold">Costo de envío<input type="number" min="0" step="0.01" inputMode="decimal" className="inputRan gx-touch mt-1 w-full" value={fee} onChange={(e) => setFee(e.target.value)} /></label>
      </>}
    </div>}
    {channel === 1 && <label className="block text-sm font-semibold">Nombre (opcional)<input className="inputRan gx-touch mt-1 w-full" value={customer.name} onChange={(e) => setCustomerField("name", e.target.value)} /></label>}
    <LineList lines={lines} patchLine={patchLine} />
    <label className="flex items-center justify-between gap-3 text-sm font-semibold">Descuento %<input type="number" min="0" max="100" step="1" inputMode="decimal" className="inputRan gx-touch w-24" value={discount} onChange={(e) => setDiscount(e.target.value)} /></label>
    <dl className="grid grid-cols-2 gap-1 text-sm">
      <dt>Subtotal</dt><dd className="text-right">{formatPrice(totals.subtotal)}</dd>
      {totals.fee > 0 && <><dt>Envío</dt><dd className="text-right">{formatPrice(totals.fee)}</dd></>}
      {totals.discount > 0 && <><dt>Descuento</dt><dd className="text-right">− {formatPrice(totals.discount)}</dd></>}
      <dt className="text-lg font-bold">Total</dt><dd className="text-right text-lg font-bold">{formatPrice(totals.total)}</dd>
    </dl>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <button type="button" className="gx-cta w-full" disabled={busy || !lines.length || noCash} aria-describedby={noCash ? "gx-nocash" : undefined} onClick={startCharge}>Cobrar {formatPrice(totals.total)}</button>
    <button type="button" className="admin-secondary gx-touch w-full" disabled={busy || !lines.length} onClick={sendToKitchen}>{busy ? "Enviando…" : "Mandar a cocina sin cobrar"}</button>
  </div>;

  return <div className="space-y-3">
    <h1 className="text-2xl font-bold">Mostrador</h1>
    {noCash && <p id="gx-nocash" role="status" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">No hay caja abierta, así que todavía no se puede cobrar. <Link className="font-semibold underline" to="caja">Ir a Caja</Link></p>}
    {lastSale && <p role="status" className="rounded-xl border border-emerald-400 bg-emerald-50 p-3 text-sm text-emerald-900">
      Pedido #{lastSale.id} enviado a cocina{lastSale.payments.length > 0 && ` y cobrado${lastSale.change > 0 ? ` · vuelto ${formatPrice(lastSale.change)}` : ""}`}.{" "}
      <button type="button" className="font-semibold underline" onClick={() => print("comanda", lastSale)}>Imprimir comanda</button>
      {lastSale.payments.length > 0 && <> · <button type="button" className="font-semibold underline" onClick={() => print("ticket", lastSale)}>Imprimir ticket</button></>}
    </p>}
    <ReadyOrders />
    {pending.length > 0 && <details className="admin-card rounded-2xl border-2 border-slate-900 p-3">
      <summary className="gx-touch cursor-pointer py-2.5 font-bold">Por cobrar ({pending.length})</summary>
      <ul className="mt-2 space-y-2">
        {pending.map((order) => <li key={order.id} className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 break-words">#{order.id} · {channelLabel(order.channel)}{order.customerName && order.customerName !== "Mostrador" && ` · ${order.customerName}`} · hace {minutesSince(order.createdAt, Date.now())} min</span>
          <button type="button" className="admin-secondary gx-touch px-3" disabled={noCash} onClick={() => setCharging({ id: order.id, due: Math.max(0, order.total - order.paid) })}>Cobrar {formatPrice(Math.max(0, order.total - order.paid))}</button>
        </li>)}
      </ul>
    </details>}
    <div className="gx-counter">
      <div className="space-y-3">
        <ProductBrowser catalog={catalog} builder={builder} />
      </div>
      {ticket}
    </div>
    <div className="gx-ticket-bar"><span>{count} ítem(s) · <strong>{formatPrice(totals.total)}</strong></span>
      <button type="button" className="gx-cta" aria-expanded={sheetOpen} onClick={() => setSheetOpen(true)}>Ver ticket</button></div>
    {paying && <PaymentModal total={totals.total} onConfirm={charge} onClose={() => setPaying(false)} />}
    {charging && <PaymentModal title={`Cobrar pedido #${charging.id}`} total={charging.due} onConfirm={collect} onClose={() => setCharging(null)} />}
  </div>;
}
