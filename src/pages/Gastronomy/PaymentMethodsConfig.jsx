import { useState } from "react";
import { PAYMENT_METHODS, savePaymentSettings } from "../../services/gastronomy";
import Modal from "./Modal";

// El predeterminado siempre queda visible: no se puede apagar, ni elegir uno oculto.
export default function PaymentMethodsConfig({ settings, onSaved, onClose }) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [preferred, setPreferred] = useState(settings.default);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toggle = (method, on) => setEnabled((current) => PAYMENT_METHODS.filter((m) => (m === method ? on : current.includes(m))));
  const save = async (event) => {
    event.preventDefault();
    setBusy(true); setError("");
    try { onSaved(await savePaymentSettings({ enabled, default: preferred })); onClose(); }
    catch (cause) { setError(cause.message || "No se pudieron guardar los medios de pago."); setBusy(false); }
  };
  return <Modal title="Medios de pago" onClose={busy ? () => {} : onClose}>
    <form onSubmit={save} className="space-y-3">
      <p className="text-sm text-slate-600">Elegí qué medios aparecen al cobrar y cuál viene cargado con el total.</p>
      {PAYMENT_METHODS.map((method) => <fieldset key={method} className="border-t border-slate-300">
        <legend className="pr-2 font-semibold">{method}</legend>
        <div className="flex flex-wrap justify-between gap-x-4">
          <label className="gx-touch flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={enabled.includes(method)} disabled={method === preferred} onChange={(event) => toggle(method, event.target.checked)} />Mostrar</label>
          <label className="gx-touch flex items-center gap-2 text-sm"><input type="radio" name="default-payment" className="h-5 w-5" checked={method === preferred} disabled={!enabled.includes(method)} onChange={() => setPreferred(method)} />Predeterminado</label>
        </div>
      </fieldset>)}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="gx-cta w-full" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
    </form>
  </Modal>;
}
