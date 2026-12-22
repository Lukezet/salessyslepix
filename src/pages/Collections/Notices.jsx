import { useState } from "react";
import { getSettings, saveSettings } from "../../services/collections";
import { settingsPayload } from "../../services/collectionsRules";
import { Field, LoadState, inputClass, useLoad } from "./shared";

export default function Notices() {
  const settings = useLoad(getSettings);
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold">Avisos</h1>
    <p className="text-slate-600">Los avisos automáticos se envían sólo a clientes con correo, de 9 a 20 h y como máximo una vez por día por préstamo.</p>
    <LoadState {...settings}>{settings.data && <SettingsForm settings={settings.data} />}</LoadState>
  </div>;
}

function SettingsForm({ settings }) {
  const [form, setForm] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const set = (key, value) => { setForm((current) => ({ ...current, [key]: value })); setSaved(false); };
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setSaved(false);
    try { setForm(await saveSettings(settingsPayload(form))); setSaved(true); }
    catch (cause) { setError(cause.message || "No se pudo guardar la configuración."); }
    finally { setBusy(false); }
  };
  const days = (key, min) => ({ type: "number", required: true, min, max: 30, step: 1, className: inputClass, value: form[key], onChange: (event) => set(key, event.target.value) });

  return <form onSubmit={submit} className="admin-card max-w-xl space-y-3 rounded-2xl border border-slate-300 p-4">
    {!form.mailConfigured && <p role="alert" className="text-sm text-amber-800">El envío de correos no está configurado en la plataforma: por ahora no se va a enviar ningún aviso. Pedile a quien la administra que lo active.</p>}
    <label className="gx-touch flex items-center gap-2 font-semibold">
      <input type="checkbox" checked={form.remindersEnabled} onChange={(event) => set("remindersEnabled", event.target.checked)} />
      Activar avisos automáticos
    </label>
    <Field label="Días de anticipación para avisar un vencimiento"><input {...days("daysBefore", 0)} /></Field>
    <Field label="Repetir la intimación cada (días)"><input {...days("overdueEveryDays", 1)} /></Field>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {saved && <p role="status" className="text-sm font-semibold">Cambios guardados.</p>}
    <button className="gx-cta w-full sm:w-auto" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
  </form>;
}
