import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { getCategories, getProducts } from "../../services/catalog";
import { CHANNELS, createGastronomyOrder, getCurrentCash, orderTotals, searchCustomers } from "../../services/gastronomy";
import { formatPrice } from "../../utils/format";
import Modal from "./Modal";
import PaymentModal from "./PaymentModal";

const plain = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const variantLabel = (variant) => [variant.colorName, variant.sizeName].filter(Boolean).join(" · ") || variant.sku || "Único";
const EMPTY_CUSTOMER = { phone: "", name: "", address: "" };

export default function Counter() {
  const { print } = useOutletContext();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState("loading");
  const [cash, setCash] = useState(undefined); // undefined: cargando · null: sin caja abierta
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState([]);
  const [channel, setChannel] = useState(1);
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [suggestions, setSuggestions] = useState([]);
  const [fee, setFee] = useState("");
  const [discount, setDiscount] = useState("");
  const [picker, setPicker] = useState(null);
  const [paying, setPaying] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lastSale, setLastSale] = useState(null);
  const request = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([getProducts(), getCategories(), getCurrentCash().catch(() => null)])
      .then(([items, cats, session]) => { if (!active) return; setProducts(items); setCategories(cats); setCash(session); setStatus("ready"); })
      .catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, []);

  // Búsqueda de clientes por teléfono o nombre (sólo delivery), con pausa al tipear.
  useEffect(() => {
    const q = customer.phone.trim();
    if (channel !== 3 || q.length < 3) return;
    let active = true;
    const timer = setTimeout(() => searchCustomers(q).then((rows) => { if (active) setSuggestions(rows); }).catch(() => {}), 300);
    return () => { active = false; clearTimeout(timer); };
  }, [customer.phone, channel]);

  const visible = useMemo(() => {
    const q = plain(query);
    return products.filter((product) => {
      if (!product.variants?.some((v) => !v.isDisabled)) return false;
      if (category !== "all" && String(product.categoryId) !== String(category)) return false;
      return !q || plain(product.name).includes(q) || product.variants.some((v) => plain(v.sku).includes(q));
    });
  }, [products, category, query]);
  const usedCategories = categories.filter((c) => products.some((p) => p.categoryId === c.id));
  const totals = orderTotals({ items: lines, discountPercent: discount, deliveryFee: channel === 3 ? fee : 0 });
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);

  const addVariant = (product, variant) => {
    setLines((current) => {
      const index = current.findIndex((line) => line.variantId === variant.id && !line.note);
      if (index >= 0) return current.map((line, i) => (i === index ? { ...line, quantity: line.quantity + 1 } : line));
      const label = product.variants.filter((v) => !v.isDisabled).length > 1 ? `${product.name} (${variantLabel(variant)})` : product.name;
      return [...current, { uid: crypto.randomUUID(), variantId: variant.id, name: label, price: Number(variant.price) || 0, quantity: 1, note: "" }];
    });
    setLastSale(null); setPicker(null);
  };
  const pick = (product) => {
    const open = product.variants.filter((v) => !v.isDisabled);
    if (open.length === 1) addVariant(product, open[0]); else setPicker({ product, open });
  };
  const patchLine = (uid, patch) => setLines((current) => current.map((line) => (line.uid === uid ? { ...line, ...patch } : line)).filter((line) => line.quantity > 0));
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
      customerPhone: customer.phone.trim() || undefined,
      customerAddress: channel === 3 ? customer.address.trim() : undefined,
      deliveryFee: channel === 3 ? Number(fee) || 0 : 0,
      discountPercent: Number(discount) || 0,
      details: lines.map((line) => ({ productVariantId: line.variantId, quantity: line.quantity, note: line.note.trim() || undefined })),
      payments,
    };
    // La misma clave mientras el pedido no cambie evita duplicar si se reintenta tras un corte.
    const fingerprint = JSON.stringify(payload);
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: crypto.randomUUID() };
    const order = await createGastronomyOrder(payload, request.current.key);
    const sale = {
      id: order.id, channel, createdAt: new Date().toISOString(), customerName: customer.name, customerPhone: customer.phone,
      customerAddress: customer.address, totals, payments: payments ?? [], change: 0,
      details: lines.map((line) => ({ name: line.name, quantity: line.quantity, price: line.price, note: line.note })),
    };
    setLines([]); setCustomer(EMPTY_CUSTOMER); setSuggestions([]); setFee(""); setDiscount(""); setSheetOpen(false); setError(""); request.current = null;
    setLastSale(sale);
    print("comanda", sale);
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
  const startCharge = () => { const problem = validate(); if (problem) setError(problem); else { setError(""); setPaying(true); } };

  if (status === "loading") return <p role="status">Cargando productos…</p>;
  if (status === "error") return <p role="alert">No se pudo cargar el catálogo. Recargá la página para intentar de nuevo.</p>;

  const noCash = cash === null;
  const ticket = <div className="gx-ticket admin-glass rounded-2xl p-4 space-y-3" data-open={sheetOpen} role="region" aria-label="Ticket">
    <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Ticket</h2>
      <span className="lg:hidden"><button type="button" className="admin-secondary gx-touch px-3" onClick={() => setSheetOpen(false)}>Cerrar</button></span></div>
    <div role="group" aria-label="Tipo de pedido" className="grid grid-cols-3 gap-2">
      {Object.entries(CHANNELS).map(([code, label]) => <button key={code} type="button" className="gx-chip" aria-pressed={channel === Number(code)} onClick={() => setChannel(Number(code))}>{label}</button>)}
    </div>
    {channel === 3 && <div className="space-y-2">
      <label className="block text-sm font-semibold">Teléfono<input className="inputRan gx-touch mt-1 w-full" inputMode="tel" autoComplete="off" value={customer.phone} onChange={(e) => setCustomerField("phone", e.target.value)} /></label>
      {suggestions.length > 0 && customer.phone.trim().length >= 3 && <ul className="rounded-xl border border-slate-300" aria-label="Clientes encontrados">{suggestions.map((s) => <li key={s.id}>
        <button type="button" className="gx-touch w-full px-3 text-left text-sm hover:bg-slate-100" onClick={() => { setCustomer({ phone: s.phone ?? "", name: s.name ?? "", address: s.address ?? "" }); setSuggestions([]); }}>{s.name} · {s.phone} {s.address && `· ${s.address}`}</button></li>)}</ul>}
      <label className="block text-sm font-semibold">Nombre<input className="inputRan gx-touch mt-1 w-full" value={customer.name} onChange={(e) => setCustomerField("name", e.target.value)} /></label>
      <label className="block text-sm font-semibold">Dirección<input className="inputRan gx-touch mt-1 w-full" value={customer.address} onChange={(e) => setCustomerField("address", e.target.value)} /></label>
      <label className="block text-sm font-semibold">Costo de envío<input type="number" min="0" step="0.01" inputMode="decimal" className="inputRan gx-touch mt-1 w-full" value={fee} onChange={(e) => setFee(e.target.value)} /></label>
    </div>}
    {channel !== 3 && <label className="block text-sm font-semibold">Nombre (opcional)<input className="inputRan gx-touch mt-1 w-full" value={customer.name} onChange={(e) => setCustomerField("name", e.target.value)} /></label>}
    {lines.length === 0 ? <p className="text-sm text-slate-600">Tocá un producto para agregarlo.</p> : <ul className="space-y-2">
      {lines.map((line) => <li key={line.uid} className="rounded-xl border border-slate-300 p-2">
        <div className="flex items-center justify-between gap-2"><span className="min-w-0 break-words font-semibold">{line.name}</span><span className="shrink-0">{formatPrice(line.price * line.quantity)}</span></div>
        <div className="mt-1 flex items-center gap-1">
          <button type="button" className="admin-secondary gx-touch" aria-label={`Quitar uno de ${line.name}`} onClick={() => patchLine(line.uid, { quantity: line.quantity - 1 })}>−</button>
          <span className="w-8 text-center" aria-label={`Cantidad ${line.quantity}`}>{line.quantity}</span>
          <button type="button" className="admin-secondary gx-touch" aria-label={`Agregar uno de ${line.name}`} onClick={() => patchLine(line.uid, { quantity: line.quantity + 1 })}>+</button>
          <input className="inputRan gx-touch min-w-0 flex-1" aria-label={`Nota para ${line.name}`} placeholder="Nota (sin pepino…)" maxLength={200} value={line.note} onChange={(e) => patchLine(line.uid, { note: e.target.value })} />
        </div></li>)}
    </ul>}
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
    {noCash && <p id="gx-nocash" role="status" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">No hay caja abierta, así que todavía no se puede cobrar. <Link className="font-semibold underline" to="caja">Ir a Caja</Link></p>}
    {lastSale && <p role="status" className="rounded-xl border border-emerald-400 bg-emerald-50 p-3 text-sm text-emerald-900">
      Pedido #{lastSale.id} enviado a cocina{lastSale.payments.length > 0 && ` y cobrado${lastSale.change > 0 ? ` · vuelto ${formatPrice(lastSale.change)}` : ""}`}.{" "}
      <button type="button" className="font-semibold underline" onClick={() => print("comanda", lastSale)}>Imprimir comanda</button>
      {lastSale.payments.length > 0 && <> · <button type="button" className="font-semibold underline" onClick={() => print("ticket", lastSale)}>Imprimir ticket</button></>}
    </p>}
    <div className="gx-counter">
      <div className="space-y-3">
        <label className="block text-sm font-semibold">Buscar producto o código<input type="search" className="inputRan gx-touch mt-1 w-full" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Categorías">
          <button type="button" className="gx-chip" aria-pressed={category === "all"} onClick={() => setCategory("all")}>Todos</button>
          {usedCategories.map((c) => <button key={c.id} type="button" className="gx-chip" aria-pressed={String(category) === String(c.id)} onClick={() => setCategory(c.id)}>{c.name}</button>)}
        </div>
        {visible.length === 0 ? <p className="text-slate-600">No hay productos para mostrar.</p> : <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {visible.map((product) => <li key={product.id}><button type="button" className="gx-product w-full" onClick={() => pick(product)}>
            <span className="block font-semibold">{product.name}</span><span className="block text-sm text-slate-600">{formatPrice(product.price)}</span></button></li>)}
        </ul>}
      </div>
      {ticket}
    </div>
    <div className="gx-ticket-bar"><span>{count} ítem(s) · <strong>{formatPrice(totals.total)}</strong></span>
      <button type="button" className="gx-cta" aria-expanded={sheetOpen} onClick={() => setSheetOpen(true)}>Ver ticket</button></div>
    {picker && <Modal title={picker.product.name} onClose={() => setPicker(null)}><ul className="space-y-2">
      {picker.open.map((variant) => <li key={variant.id}><button type="button" className="gx-product w-full" onClick={() => addVariant(picker.product, variant)}>
        <span className="block font-semibold">{variantLabel(variant)}</span><span className="block text-sm text-slate-600">{formatPrice(variant.price)}</span></button></li>)}
    </ul></Modal>}
    {paying && <PaymentModal total={totals.total} onConfirm={charge} onClose={() => setPaying(false)} />}
  </div>;
}
