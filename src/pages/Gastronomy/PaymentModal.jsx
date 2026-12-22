import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import Modal from "./Modal";
import { formatPrice } from "../../utils/format";
import { PAYMENT_METHODS, chargeAmounts, fillTyped, settlePayment } from "../../services/gastronomy";

// onConfirm recibe { payments, change } y debe resolver al guardar; si falla, el mensaje queda visible.
export default function PaymentModal({ title = "Cobrar", total, onConfirm, onClose }) {
  const { paymentSettings } = useOutletContext();
  const [typed, setTyped] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const defaultMethod = paymentSettings?.default;
  const amounts = paymentSettings ? chargeAmounts(total, typed, defaultMethod) : {};
  const result = settlePayment(total, amounts);
  const methods = paymentSettings ? [defaultMethod, ...PAYMENT_METHODS.filter((m) => m !== defaultMethod && paymentSettings.enabled.includes(m))] : [];
  const shown = (method) => typed[method] ?? (amounts[method] > 0 ? String(amounts[method]) : "");
  // Corre después del foco inicial de Modal: Enter confirma de una y en el teléfono no se abre el teclado.
  const confirmButton = useRef(null);
  useEffect(() => { confirmButton.current?.focus(); }, [defaultMethod]);
  const confirm = async (event) => {
    event.preventDefault();
    if (busy || result.remaining > 0 || result.overpaid) return;
    setBusy(true); setError("");
    try { await onConfirm({ payments: result.payments, change: result.change }); onClose(); }
    catch (cause) { setError(cause.message || "No se pudo registrar el cobro."); setBusy(false); }
  };
  return <Modal title={`${title} ${formatPrice(total)}`} onClose={busy ? () => {} : onClose}>
    {!paymentSettings ? <p role="status">Cargando medios de pago…</p> : <form onSubmit={confirm} className="space-y-3">
      <p className="text-sm text-slate-600">Cargá cuánto entrega el cliente por cada medio. Podés dividir el pago.</p>
      {methods.map((method) => <div key={method} className="flex items-center gap-2">
        <label className="w-32 shrink-0 font-semibold" htmlFor={`pay-${method}`}>{method}</label>
        <input id={`pay-${method}`} type="number" inputMode="decimal" min="0" step="0.01" className="inputRan gx-touch min-w-0 flex-1" value={shown(method)} onChange={(event) => setTyped({ ...typed, [method]: event.target.value })} />
        <button type="button" className="admin-secondary gx-touch px-3 text-sm" onClick={() => setTyped(fillTyped(total, typed, method, defaultMethod))} aria-label={`Completar con ${method}`}>Todo</button>
      </div>)}
      <dl className="grid grid-cols-2 gap-1 rounded-xl border border-slate-300 p-3 text-sm">
        <dt>Cobrado</dt><dd className="text-right font-semibold">{formatPrice(result.paid)}</dd>
        <dt>Falta</dt><dd className="text-right font-semibold" aria-live="polite">{formatPrice(result.remaining)}</dd>
        <dt>Vuelto (efectivo)</dt><dd className="text-right font-semibold">{formatPrice(result.change)}</dd>
      </dl>
      {result.overpaid && <p role="alert" className="text-sm text-red-700">Los medios sin efectivo superan el total. Ajustá los importes.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button ref={confirmButton} className="gx-cta w-full" disabled={busy || result.remaining > 0 || result.overpaid}>{busy ? "Registrando…" : "Confirmar cobro"}</button>
    </form>}
  </Modal>;
}
