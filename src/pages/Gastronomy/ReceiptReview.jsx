import { useEffect, useId, useRef, useState } from "react";
import {
  addPurchaseBatch, argentinaToday, formatQuantity, formatUnitCost, getStockItems, readReceipt,
  receiptFormula, receiptMissing, receiptPayload, receiptQuantity, receiptTotals, unitLabel,
} from "../../services/gastronomy";
import { formatPrice } from "../../utils/format";
import { formatDateTime } from "../../utils/formatDateTime";
import Modal from "./Modal";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_LINES = 100;

export function ItemOptions({ items }) {
  return [["Insumos", items.filter((row) => row.isIngredient)], ["Productos que revendés", items.filter((row) => !row.isIngredient)]]
    .map(([label, rows]) => rows.length > 0 && <optgroup key={label} label={label}>
      {rows.map((row) => <option key={row.id} value={row.id}>{row.name} ({unitLabel(row.unit)})</option>)}
    </optgroup>);
}

export const NoStockWarning = () => <p role="status" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">Hoy no controla existencia. Desde esta compra se descuenta al vender y no se va a poder vender sin existencia.</p>;

export function ReceiptPicker({ className, onFile, children }) {
  const input = useRef(null);
  return <>
    <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf"
      onChange={(event) => { const file = event.target.files[0]; event.target.value = ""; if (file) onFile(file); }} />
    <button type="button" className={className} onClick={() => input.current.click()}>{children}</button>
  </>;
}

// Lee el archivo y muestra la revisión. Nada se guarda hasta «Registrar compras».
export default function ReceiptReview({ file, onFile, onSaved, onClose, onManual }) {
  const [result, setResult] = useState(null); // { file, data } | { file, error }
  const [items, setItems] = useState(null);
  const [itemsError, setItemsError] = useState("");

  const loadItems = () => {
    setItemsError("");
    getStockItems().then(setItems, (cause) => setItemsError(cause.message || "No se pudieron cargar los ítems."));
  };
  useEffect(loadItems, []);
  useEffect(() => {
    if (file.size > MAX_BYTES) { setResult({ file, error: "El archivo pesa más de 10 MB. Probá con uno más liviano o cargá la compra a mano." }); return undefined; }
    const controller = new AbortController();
    readReceipt(file, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ file, data }); },
      (cause) => { if (!controller.signal.aborted) setResult({ file, error: cause.message || "No se pudo leer el comprobante." }); },
    );
    return () => controller.abort();
  }, [file]);

  const current = result?.file === file ? result : null;

  if (current?.error) return <Modal key="error" title="No se pudo leer" onClose={onClose}>
    <p role="alert" className="mb-3 text-sm text-red-700">{current.error}</p>
    <div className="flex flex-wrap justify-end gap-2">
      <ReceiptPicker className="gx-cta" onFile={onFile}>Probar con otro archivo</ReceiptPicker>
      <button type="button" className="admin-secondary gx-touch px-4" onClick={onManual}>Cargar a mano</button>
    </div>
  </Modal>;

  if (!current || !items) return <Modal key="loading" title="Leer comprobante" onClose={onClose}>
    {current && itemsError ? <>
      <p role="alert" className="mb-3 text-sm text-red-700">{itemsError}</p>
      <button type="button" className="gx-cta" onClick={loadItems}>Reintentar</button>
    </> : <p role="status">{current ? "Cargando ítems…" : "Leyendo el comprobante… Puede tardar hasta un minuto."}</p>}
  </Modal>;

  return <Review key="review" data={current.data} items={items} onSaved={onSaved} onClose={onClose} onManual={onManual} />;
}

function Review({ data, items, onSaved, onClose, onManual }) {
  const uid = useId();
  // Una clave por revisión y nunca otra: si la respuesta se perdió, reintentar no duplica.
  const [requestKey] = useState(() => crypto.randomUUID());
  const [supplier, setSupplier] = useState(data.supplier ?? "");
  const [date, setDate] = useState(data.date?.slice(0, 10) ?? "");
  const [total, setTotal] = useState(data.total ? String(data.total) : "");
  // quantity undefined: se propone según el ítem; texto: la editó la persona.
  const [lines, setLines] = useState(() => (data.lines ?? []).map((read, key) => ({
    key, read, text: read.text ?? "", variantId: String(read.variantId ?? ""), quantity: undefined, amount: read.amount == null ? "" : String(read.amount),
  })));
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lost, setLost] = useState(false); // algún intento quedó sin respuesta: pudo haberse registrado
  const [conflict, setConflict] = useState(false);
  const [repeated, setRepeated] = useState(null); // cuándo se registraron los mismos renglones
  const nextKey = useRef(lines.length);
  const addButton = useRef(null);

  const views = lines.map((line) => {
    const item = items.find((row) => String(row.id) === line.variantId);
    const proposed = item ? receiptQuantity(line.read, item.unit) : null;
    const view = { ...line, item, proposed, variantId: item ? line.variantId : "", quantity: line.quantity ?? String(proposed ?? "") };
    return { ...view, missing: receiptMissing(view) };
  });
  const { sum, difference } = receiptTotals(views.map((line) => line.amount), total);
  const fieldId = (key, name) => `${uid}-${key}-${name}`;

  const edit = (setter) => (event) => { setter(event.target.value); setChanged(true); };
  const editLine = (key, name) => (event) => {
    const { value } = event.target;
    setLines((rows) => rows.map((row) => (row.key === key ? { ...row, [name]: value } : row)));
    setChanged(true);
  };
  const addLine = () => {
    const key = nextKey.current++;
    setLines((rows) => [...rows, { key, added: true, read: {}, text: "", variantId: "", quantity: undefined, amount: "" }]);
    setChanged(true);
  };
  // El botón usado desaparece: el foco no puede quedar fuera del diálogo. Con 100 renglones «Agregar» está deshabilitado.
  const refocus = () => requestAnimationFrame(() => (addButton.current?.disabled
    ? document.getElementById(fieldId(lines[0].key, "variantId")) : addButton.current)?.focus());
  const removeLine = (key) => {
    refocus();
    setLines((rows) => rows.filter((row) => row.key !== key));
    setChanged(true);
  };
  const leave = (next) => {
    if (busy) return;
    if ((changed || lines.length > 0) && !window.confirm(lost
      ? "Las compras ya pudieron quedar registradas: revisá la lista antes de volver a cargarlas. ¿Cerrar la revisión?"
      : "Las compras todavía no se registraron. ¿Descartar lo cargado?")) return;
    if (lost) onSaved();
    next();
  };
  const reload = () => { onSaved(); onClose(); };

  const send = async (allowRepeated) => {
    setBusy(true); setError(""); setConflict(false);
    try {
      await addPurchaseBatch(receiptPayload(requestKey, supplier, date, views, allowRepeated));
      reload();
    } catch (cause) {
      const status = cause.response?.status;
      setBusy(false);
      if (status === 409 && cause.response.data?.code === "REPEATED_RECEIPT") { setRepeated(cause.response.data.registeredAt); return; }
      if (repeated) { setRepeated(null); refocus(); }
      if (!status || status >= 500) setLost(true);
      else if (status === 400 && lost) setConflict(true);
      setError(cause.message || "No se pudo registrar.");
    }
  };

  const submit = (event) => {
    event.preventDefault();
    if (busy || repeated) return;
    const incomplete = views.find((line) => Object.keys(line.missing).length > 0);
    if (incomplete) { document.getElementById(fieldId(incomplete.key, Object.keys(incomplete.missing)[0]))?.focus(); return; }
    send();
  };

  const field = "inputRan gx-touch mt-1 w-full";
  const suggested = (line) => Boolean(line.read.byName) && line.variantId === String(line.read.variantId);
  const invalid = (line, name) => ({
    id: fieldId(line.key, name), "aria-invalid": Boolean(line.missing[name]),
    "aria-describedby": [line.missing[name] && fieldId(line.key, `${name}-falta`), name === "variantId" && suggested(line) && fieldId(line.key, "sugerido")].filter(Boolean).join(" ") || undefined,
  });
  const missingText = (line, name) => line.missing[name] && <span id={fieldId(line.key, `${name}-falta`)} className="mt-1 block text-sm font-semibold text-amber-800">⚠ {line.missing[name]}</span>;

  return <Modal title="Revisar comprobante" maxWidth="64rem" onClose={() => leave(onClose)}>
    <form noValidate onSubmit={submit} className="space-y-3">
      <fieldset disabled={busy || Boolean(repeated)} className="min-w-0 space-y-3">
        <div className="grid gap-3 md:grid-cols-3">
          <label className="block text-sm font-semibold">Proveedor (opcional)<input maxLength={300} className={field} value={supplier} onChange={edit(setSupplier)} /></label>
          <label className="block text-sm font-semibold">Fecha del comprobante (opcional)<input type="date" min="2000-01-01" max={argentinaToday()} className={field} value={date} onChange={edit(setDate)} /></label>
          <label className="block text-sm font-semibold">Total del comprobante (opcional)<input type="number" min="0" step="0.01" inputMode="decimal" className={field} value={total} onChange={edit(setTotal)} /></label>
        </div>
        <p className="text-sm text-slate-600">La compra queda registrada hoy; la fecha del comprobante es un dato informativo.</p>
        {lines.length === 0 && <p role="status" className="text-sm font-semibold">No hay renglones para registrar. Agregalos acá o cargá la compra a mano.</p>}
        {items.length === 0 && <p role="alert" className="text-sm text-red-700">Todavía no hay insumos ni productos para comprar. Cargalos en Inventario.</p>}
        <ol className="space-y-3">
          {views.map((line, index) => <li key={line.key} className="rounded-xl border border-slate-300 p-3">
            <div role="group" aria-labelledby={fieldId(line.key, "titulo")} className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p id={fieldId(line.key, "titulo")} className="min-w-0 break-words text-sm font-bold">Renglón {index + 1}{line.text && `: ${line.text}`}</p>
                <button type="button" className="admin-secondary gx-touch shrink-0 px-3" aria-label={`Quitar renglón ${index + 1}`} onClick={() => removeLine(line.key)}>Quitar</button>
              </div>
              <div className="grid items-start gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <label className="block text-sm font-semibold">Insumo o producto<select autoFocus={line.added} className={field} value={line.variantId} onChange={editLine(line.key, "variantId")} {...invalid(line, "variantId")}>
                  <option value="">Elegí un ítem</option><ItemOptions items={items} />
                </select>{suggested(line) && <span id={fieldId(line.key, "sugerido")} className="mt-1 block text-sm font-semibold text-slate-700">Sugerido por el nombre: revisalo</span>}{missingText(line, "variantId")}</label>
                <label className="block text-sm font-semibold">Cantidad{line.item && ` (${unitLabel(line.item.unit)})`}<input type="number" min="0.001" step="0.001" inputMode="decimal" className={field} value={line.quantity} onChange={editLine(line.key, "quantity")} {...invalid(line, "quantity")} />{missingText(line, "quantity")}</label>
                <label className="block text-sm font-semibold">Importe pagado<input type="number" min="0.01" step="0.01" inputMode="decimal" className={field} value={line.amount} onChange={editLine(line.key, "amount")} {...invalid(line, "amount")} />{missingText(line, "amount")}</label>
              </div>
              <p aria-live="polite" className="text-sm text-slate-600">{[
                line.item && line.proposed !== null && Number(line.quantity) === line.proposed && receiptFormula(line.read, line.item.unit),
                line.proposed === null && line.read.quantity > 0 && `Cantidad leída: ${formatQuantity(line.read.quantity, line.read.unit ?? "")}`,
                line.item && Number(line.quantity) > 0 && Number(line.amount) > 0 && `Costo unitario: ${formatUnitCost(Number(line.amount) / Number(line.quantity))} por ${line.item.unit}`,
              ].filter(Boolean).join(" · ")}</p>
              {line.item?.stock === null && <NoStockWarning />}
            </div>
          </li>)}
        </ol>
        <button ref={addButton} type="button" className="admin-secondary gx-touch px-4" disabled={lines.length >= MAX_LINES} onClick={addLine}>Agregar renglón</button>
      </fieldset>
      <p className="flex justify-between gap-3 border-t border-slate-900 pt-2 font-bold"><span>Suma de los renglones</span><span>{formatPrice(sum)}</span></p>
      <p aria-live="polite" className="text-sm font-semibold text-amber-800">{lines.length > 0 && difference !== 0 && `La suma da ${formatPrice(sum)} y el comprobante dice ${formatPrice(total)} (diferencia ${formatPrice(Math.abs(difference))}). Puede ser IVA, un descuento o un renglón que falta.`}</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {conflict && <div role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
        <p className="mb-2">Las compras ya pudieron quedar registradas en el intento anterior. Revisá la lista antes de volver a cargarlas.</p>
        <button type="button" className="admin-secondary gx-touch px-4" onClick={reload}>Cerrar y recargar la lista</button>
      </div>}
      {repeated && <div role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
        <p className="mb-2">Este comprobante parece ya cargado el {formatDateTime(repeated)}: tiene los mismos renglones. Si es otra compra, registrala igual.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus className="admin-secondary gx-touch px-4" disabled={busy} onClick={() => { setRepeated(null); refocus(); }}>Volver a revisar</button>
          <button type="button" className="gx-cta" disabled={busy} onClick={() => send(true)}>{busy ? "Registrando…" : "Registrar igual"}</button>
        </div>
      </div>}
      <div className="flex flex-wrap justify-end gap-2">
        {lines.length === 0 && <button type="button" className="admin-secondary gx-touch px-4" onClick={() => leave(onManual)}>Cargar a mano</button>}
        {lines.length > 0 && !repeated && <button className="gx-cta" disabled={busy}>{busy ? "Registrando…" : "Registrar compras"}</button>}
      </div>
    </form>
  </Modal>;
}
