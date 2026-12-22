import { useEffect, useState } from "react";
import {
  EXPENSE_CATEGORIES, activeTotal, addExpense, addLoss, addPurchase, argentinaToday, formatDay, formatQuantity, formatUnitCost,
  getStockItems, unitLabel, updateExpense, voidExpense, voidStockMovement,
} from "../../services/gastronomy";
import { formatPrice } from "../../utils/format";
import { formatDateTime } from "../../utils/formatDateTime";
import Modal from "./Modal";
import ReceiptReview, { ItemOptions, NoStockWarning, ReceiptPicker } from "./ReceiptReview";

export default function ReportCosts({ data, onChanged }) {
  const [form, setForm] = useState(null); // { kind: "expense" | "purchase" | "loss", item? }
  const [voiding, setVoiding] = useState(null); // { label, action }
  const [receipt, setReceipt] = useState(null); // archivo del comprobante

  const sections = [
    {
      kind: "expense", title: "Gastos del local", add: "Cargar gasto", empty: "No hay gastos cargados en el período.",
      rows: data.expenses, total: activeTotal(data.expenses, "amount"), voidRow: voidExpense,
      describe: (r) => ({ label: `gasto ${r.category} del ${formatDay(r.date)}`, title: r.category, meta: [formatDay(r.date), r.detail], amount: formatPrice(r.amount) }),
    },
    {
      kind: "purchase", title: "Compras de insumos", add: "Cargar a mano", empty: "No hay compras cargadas en el período.",
      note: "Las compras de insumos no se restan como gasto: ya se descuentan a medida que se usan.",
      rows: data.purchases, total: activeTotal(data.purchases, "total"), voidRow: voidStockMovement,
      describe: (r) => ({
        label: `compra de ${r.name} del ${formatDateTime(r.createdAt)}`, title: r.name, amount: formatPrice(r.total),
        meta: [formatDateTime(r.createdAt), formatQuantity(r.quantity, r.unit), `${formatUnitCost(r.unitCost)} por ${r.unit}`, r.supplier, r.documentDate && `Comprobante: ${formatDay(r.documentDate)}`],
      }),
    },
    {
      kind: "loss", title: "Pérdidas", add: "Cargar pérdida", empty: "No hay pérdidas cargadas en el período.",
      rows: data.losses, total: activeTotal(data.losses, "value"), voidRow: voidStockMovement,
      describe: (r) => ({
        label: `pérdida de ${r.name} del ${formatDateTime(r.createdAt)}`, title: r.name, amount: r.value === null ? "Sin costo cargado" : formatPrice(r.value),
        meta: [formatDateTime(r.createdAt), formatQuantity(r.quantity, r.unit), r.reason],
      }),
    },
  ];

  return <>
    {sections.map((section) => <section key={section.kind} className="admin-glass space-y-2 rounded-2xl p-4" aria-label={section.title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{section.title}</h2>
        <div className="flex flex-wrap gap-2">
          {section.kind === "purchase" && <ReceiptPicker className="gx-cta" onFile={setReceipt}>Leer comprobante</ReceiptPicker>}
          <button type="button" className={section.kind === "purchase" ? "admin-secondary gx-touch px-4" : "gx-cta"} onClick={() => setForm({ kind: section.kind })}>{section.add}</button>
        </div>
      </div>
      {section.note && <p className="text-sm text-slate-600">{section.note}</p>}
      {section.rows.length === 0 ? <p className="text-sm text-slate-600">{section.empty}</p> : <ul className="divide-y divide-slate-300 text-sm">
        {section.rows.map((row) => {
          const { label, title, meta, amount } = section.describe(row);
          return <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className={`min-w-0 flex-1 basis-48 break-words ${row.voided ? "text-slate-500 line-through" : ""}`}>
              <p className="font-semibold">{title}</p>
              <p className="text-slate-600">{meta.filter(Boolean).join(" · ")}</p>
            </div>
            <span className={`font-bold ${row.voided ? "text-slate-500 line-through" : ""}`}>{amount}</span>
            {row.voided ? <span className="font-semibold">Anulado</span> : <span className="flex gap-2">
              {section.kind === "expense" && <button type="button" className="admin-secondary gx-touch px-3" aria-label={`Editar ${label}`} onClick={() => setForm({ kind: "expense", item: row })}>Editar</button>}
              <button type="button" className="admin-secondary gx-touch px-3" aria-label={`Anular ${label}`} onClick={() => setVoiding({ label, action: () => section.voidRow(row.id) })}>Anular</button>
            </span>}
          </li>;
        })}
      </ul>}
      <p className="flex justify-between gap-3 border-t border-slate-900 pt-2 font-bold"><span>Total del período</span><span>{formatPrice(section.total)}</span></p>
    </section>)}
    {form?.kind === "expense" && <ExpenseForm item={form.item} onSaved={onChanged} onClose={() => setForm(null)} />}
    {(form?.kind === "purchase" || form?.kind === "loss") && <StockForm kind={form.kind} onSaved={onChanged} onClose={() => setForm(null)} />}
    {receipt && <ReceiptReview file={receipt} onFile={setReceipt} onSaved={onChanged} onClose={() => setReceipt(null)} onManual={() => { setReceipt(null); setForm({ kind: "purchase" }); }} />}
    {voiding && <VoidConfirm {...voiding} onSaved={onChanged} onClose={() => setVoiding(null)} />}
  </>;
}

// Guardado común: bloquea mientras guarda, muestra el error y recién cierra si salió bien.
function useSave(onSaved, onClose) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (action) => {
    setBusy(true); setError("");
    try { await action(); onSaved(); onClose(); }
    catch (cause) { setError(cause.message || "No se pudo guardar."); setBusy(false); }
  };
  return { busy, error, setError, save, close: busy ? () => {} : onClose };
}

const FormError = ({ error }) => error && <p role="alert" className="text-sm text-red-700">{error}</p>;

function VoidConfirm({ label, action, onSaved, onClose }) {
  const { busy, error, save, close } = useSave(onSaved, onClose);
  return <Modal title="¿Anular?" onClose={close}>
    <p className="mb-3 text-sm">Vas a anular: {label}. Queda a la vista como «Anulado», deja de contar en los totales y no se puede deshacer.</p>
    <FormError error={error} />
    <div className="flex justify-end gap-2">
      <button type="button" className="admin-secondary gx-touch px-4" disabled={busy} onClick={close}>Volver</button>
      <button type="button" className="gx-cta" disabled={busy} onClick={() => save(action)}>{busy ? "Anulando…" : "Anular"}</button>
    </div>
  </Modal>;
}

function ExpenseForm({ item, onSaved, onClose }) {
  const { busy, error, save, close } = useSave(onSaved, onClose);
  const [requestKey] = useState(() => crypto.randomUUID()); // la misma al reintentar: no duplica
  const [fields, setFields] = useState(() => ({
    date: item ? String(item.date).slice(0, 10) : argentinaToday(), category: item?.category ?? "", detail: item?.detail ?? "", amount: item ? String(item.amount) : "",
  }));
  const bind = (name) => ({ value: fields[name], onChange: (event) => setFields({ ...fields, [name]: event.target.value }) });
  const submit = (event) => {
    event.preventDefault();
    const expense = { date: fields.date, category: fields.category, detail: fields.detail.trim() || null, amount: Number(fields.amount) };
    save(() => (item ? updateExpense(item.id, expense) : addExpense(expense, requestKey)));
  };
  return <Modal title={item ? "Editar gasto" : "Cargar gasto"} onClose={close}>
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm font-semibold">Fecha<input type="date" required min="2000-01-01" max={argentinaToday()} className="inputRan gx-touch mt-1 w-full" {...bind("date")} /></label>
      <label className="block text-sm font-semibold">Categoría<select required className="inputRan gx-touch mt-1 w-full" {...bind("category")}>
        <option value="">Elegí una categoría</option>{EXPENSE_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
      </select></label>
      <label className="block text-sm font-semibold">Monto<input type="number" required min="0.01" max="999999999" step="0.01" inputMode="decimal" className="inputRan gx-touch mt-1 w-full" {...bind("amount")} /></label>
      <label className="block text-sm font-semibold">Detalle (opcional)<input maxLength={300} className="inputRan gx-touch mt-1 w-full" {...bind("detail")} /></label>
      <FormError error={error} />
      <button className="gx-cta w-full" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
    </form>
  </Modal>;
}

function StockForm({ kind, onSaved, onClose }) {
  const isPurchase = kind === "purchase";
  const { busy, error, setError, save, close } = useSave(onSaved, onClose);
  const [requestKey] = useState(() => crypto.randomUUID()); // la misma al reintentar: no duplica
  const [items, setItems] = useState(null); // null: cargando
  const [loadError, setLoadError] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [total, setTotal] = useState("");
  const [text, setText] = useState(""); // proveedor o motivo

  useEffect(() => {
    getStockItems().then(setItems, (cause) => setLoadError(cause.message || "No se pudieron cargar los ítems."));
  }, []);

  const options = (items ?? []).filter((row) => isPurchase || row.stock > 0);
  const item = options.find((row) => String(row.id) === variantId);
  const unitCost = Number(quantity) > 0 && Number(total) > 0 ? Number(total) / Number(quantity) : null;

  const submit = (event) => {
    event.preventDefault();
    const note = text.trim();
    if (!isPurchase && !note) { setError("Escribí el motivo de la pérdida."); return; }
    const body = { variantId: item.id, quantity: Number(quantity) };
    save(() => (isPurchase ? addPurchase({ ...body, total: Number(total), supplier: note || null }, requestKey) : addLoss({ ...body, reason: note }, requestKey)));
  };

  return <Modal title={isPurchase ? "Cargar compra" : "Cargar pérdida"} onClose={close}>
    {loadError ? <p role="alert" className="text-sm text-red-700">{loadError}</p>
      : items === null ? <p role="status">Cargando ítems…</p>
      : options.length === 0 ? <p className="text-sm">{isPurchase ? "Todavía no hay insumos ni productos para comprar. Cargalos en Inventario." : "No hay ítems con existencia para dar de baja."}</p>
      : <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm font-semibold">Qué {isPurchase ? "compraste" : "se perdió"}<select required className="inputRan gx-touch mt-1 w-full" value={variantId} onChange={(e) => setVariantId(e.target.value)}>
          <option value="">Elegí un ítem</option>
          <ItemOptions items={options} />
        </select></label>
        {item && isPurchase && item.stock === null && <NoStockWarning />}
        <label className="block text-sm font-semibold">Cantidad{item && ` (${unitLabel(item.unit)})`}<input type="number" required min="0.001" max={isPurchase ? 2147483647 : item?.stock} step="0.001" inputMode="decimal" className="inputRan gx-touch mt-1 w-full" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></label>
        {item && !isPurchase && <p className="text-sm text-slate-600">Hay {formatQuantity(item.stock, item.unit)}.</p>}
        {isPurchase && <>
          <label className="block text-sm font-semibold">Total pagado<input type="number" required min="0.01" max="999999999" step="0.01" inputMode="decimal" className="inputRan gx-touch mt-1 w-full" value={total} onChange={(e) => setTotal(e.target.value)} /></label>
          <p aria-live="polite" className="text-sm text-slate-600">{item && unitCost !== null && `Costo unitario: ${formatUnitCost(unitCost)} por ${item.unit}`}</p>
        </>}
        <label className="block text-sm font-semibold">{isPurchase ? "Proveedor (opcional)" : "Motivo"}<input required={!isPurchase} maxLength={300} className="inputRan gx-touch mt-1 w-full" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <FormError error={error} />
        <button className="gx-cta w-full" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
      </form>}
  </Modal>;
}
