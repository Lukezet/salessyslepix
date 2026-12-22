import { useState } from "react";
import Modal from "./Modal";
import { formatPrice } from "../../utils/format";
import { PAYMENT_METHODS, settlePayment } from "../../services/gastronomy";

// onConfirm recibe { payments, change } y debe resolver al guardar; si falla, el mensaje queda visible.
export default function PaymentModal({ title = "Cobrar", total, onConfirm, onClose }) {
  const [amounts, setAmounts] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const result = settlePayment(total, amounts);
  const set = (method, value) => setAmounts((current) => ({ ...current, [method]: value }));
  const fill = (method) => {
    const others = { ...amounts, [method]: 0 };
    set(method, String(Math.max(0, total - settlePayment(total, others).paid)));
  };
  const confirm = async (event) => {
    event.preventDefault();
    if (busy || result.remaining > 0 || result.overpaid) return;
    setBusy(true); setError("");
    try { await onConfirm({ payments: result.payments, change: result.change }); onClose(); }
    catch (cause) { setError(cause.message || "No se pudo registrar el cobro."); setBusy(false); }
  };
  return <Modal title={`${title} ${formatPrice(total)}`} onClose={busy ? () => {} : onClose}>
    <form onSubmit={confirm} className="space-y-3">
      <p className="text-sm text-slate-600">Cargá cuánto entrega el cliente por cada medio. Podés dividir el pago.</p>
      {PAYMENT_METHODS.map((method) => <div key={method} className="flex items-center gap-2">
        <label className="w-32 shrink-0 font-semibold" htmlFor={`pay-${method}`}>{method}</label>
        <input id={`pay-${method}`} type="number" inputMode="decimal" min="0" step="0.01" className="inputRan gx-touch min-w-0 flex-1" value={amounts[method] ?? ""} onChange={(event) => set(method, event.target.value)} />
        <button type="button" className="admin-secondary gx-touch px-3 text-sm" onClick={() => fill(method)} aria-label={`Completar con ${method}`}>Todo</button>
      </div>)}
      <dl className="grid grid-cols-2 gap-1 rounded-xl border border-slate-300 p-3 text-sm">
        <dt>Cobrado</dt><dd className="text-right font-semibold">{formatPrice(result.paid)}</dd>
        <dt>Falta</dt><dd className="text-right font-semibold" aria-live="polite">{formatPrice(result.remaining)}</dd>
        <dt>Vuelto (efectivo)</dt><dd className="text-right font-semibold">{formatPrice(result.change)}</dd>
      </dl>
      {result.overpaid && <p role="alert" className="text-sm text-red-700">Los medios sin efectivo superan el total. Ajustá los importes.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="gx-cta w-full" disabled={busy || result.remaining > 0 || result.overpaid}>{busy ? "Registrando…" : "Confirmar cobro"}</button>
    </form>
  </Modal>;
}
