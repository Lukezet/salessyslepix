import { useState } from "react";
import Modal from "../Gastronomy/Modal";
import MoneyInput from "../../components/MoneyInput";
import { addPayment } from "../../services/collections";
import { argentinaToday, balanceToPrefill } from "../../services/collectionsRules";
import { PAYMENT_METHODS } from "../../services/gastronomyRules";
import { formatPrice } from "../../utils/format";
import { Field, inputClass } from "./shared";

export default function PaymentModal({ title, loanId, remaining, onPaid, onClose }) {
  // Una clave por apertura: reintentar no duplica el cobro.
  const [requestKey] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState(() => ({ amount: balanceToPrefill(remaining), method: PAYMENT_METHODS[0], paidOn: argentinaToday(), note: "" }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const detail = await addPayment(loanId, { ...form, amount: Number(form.amount), note: form.note.trim() || null, requestKey });
      onPaid(detail);
      onClose();
    } catch (cause) { setError(cause.message || "No se pudo registrar el cobro."); setBusy(false); }
  };
  return <Modal title={title} onClose={busy ? () => {} : onClose}>
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-slate-600">Falta {formatPrice(remaining)} de esta cuota. El pago cubre primero lo más viejo que se deba.</p>
      <Field label="Importe"><MoneyInput required min="0.01" step="0.01" className={inputClass} value={form.amount} onValueChange={(amount) => setForm({ ...form, amount })} /></Field>
      <Field label="Medio de pago"><select className={inputClass} value={form.method} onChange={set("method")}>{PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}</select></Field>
      <Field label="Fecha del pago"><input type="date" required max={argentinaToday()} className={inputClass} value={form.paidOn} onChange={set("paidOn")} /></Field>
      <Field label="Nota (opcional)"><input maxLength={200} className={inputClass} value={form.note} onChange={set("note")} /></Field>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="gx-cta w-full" disabled={busy}>{busy ? "Registrando…" : "Confirmar cobro"}</button>
    </form>
  </Modal>;
}
