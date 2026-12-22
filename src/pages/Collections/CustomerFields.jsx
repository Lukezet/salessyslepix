import { Field, inputClass } from "./shared";

export default function CustomerFields({ value, onChange }) {
  const set = (key) => (event) => onChange({ ...value, [key]: event.target.value });
  return <div className="grid gap-3 sm:grid-cols-2">
    <Field label="Nombre y apellido"><input required maxLength={100} className={inputClass} value={value.name} onChange={set("name")} /></Field>
    <Field label="DNI"><input maxLength={30} inputMode="numeric" className={inputClass} value={value.documentNumber} onChange={set("documentNumber")} /></Field>
    <Field label="Teléfono"><input type="tel" maxLength={50} className={inputClass} value={value.phone} onChange={set("phone")} /></Field>
    <div>
      <Field label="Correo electrónico"><input type="email" maxLength={100} autoComplete="off" aria-describedby="customer-email-help" className={inputClass} value={value.email} onChange={set("email")} /></Field>
      <small id="customer-email-help" className="text-slate-600">Se usa para enviarle los avisos de pago</small>
    </div>
    <Field label="Dirección de domicilio"><input maxLength={200} className={inputClass} value={value.address} onChange={set("address")} /></Field>
    <Field label="Número de cliente (opcional)"><input type="number" min="1" step="1" className={inputClass} placeholder="Automático" value={value.number} onChange={set("number")} /></Field>
  </div>;
}
