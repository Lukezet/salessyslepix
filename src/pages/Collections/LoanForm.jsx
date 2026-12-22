import { useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams, useLocation } from "react-router-dom";
import MoneyInput from "../../components/MoneyInput";
import { createLoan, getCustomers, getLoan, getLoanDefaults, quoteLoan, updateLoan } from "../../services/collections";
import {
  FORMULA_EXAMPLES, FORMULA_VARIABLES, FREQUENCIES, INTEREST_MODES, RATE_PERIODS,
  buildLoanPayload, buildTerms, canQuote, emptyLoanForm, formatCustomerNumber, formatDay, loanFormFrom,
} from "../../services/collectionsRules";
import { formatPrice } from "../../utils/format";
import CustomerFields from "./CustomerFields";
import { Field, LoadState, inputClass, useLoad } from "./shared";

export default function LoanForm() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const mode = !id ? "create" : pathname.endsWith("/duplicar") ? "duplicate" : "edit";
  const source = useLoad(() => (id ? getLoan(id) : getLoanDefaults()), pathname);
  return <LoadState {...source}>
    {source.data && <Form mode={mode} id={id} source={source.data} />}
  </LoadState>;
}

const TITLES = { create: "Nuevo préstamo", edit: "Editar préstamo", duplicate: "Duplicar préstamo" };
const SECTION = "admin-card space-y-3 rounded-2xl border border-slate-300 p-4";

function Form({ mode, id, source }) {
  const { base } = useOutletContext();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => (mode === "create" ? emptyLoanForm(source) : loanFormFrom(source, { duplicate: mode === "duplicate" })));
  const [customer, setCustomer] = useState(mode === "create" ? null : source.customer);
  const [isNew, setIsNew] = useState(mode === "create");
  const [requestKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = mode === "edit" && source.payments?.some((payment) => !payment.voided);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const input = (key) => ({ value: form[key], onChange: (event) => set(key, event.target.value), className: inputClass });
  const money = (key) => ({ value: form[key], onValueChange: (value) => set(key, value), className: inputClass, step: "0.01", required: true });

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!isNew && !form.customerId) { setError("Elegí un cliente."); return; }
    setBusy(true); setError("");
    try {
      const payload = buildLoanPayload({ ...form, customerId: isNew ? null : form.customerId }, requestKey);
      const saved = mode === "edit" ? await updateLoan(id, payload) : await createLoan(payload);
      navigate(`${base}/prestamos/${saved.id}`);
    } catch (cause) { setError(cause.message || "No se pudo guardar el préstamo."); setBusy(false); }
  };
  const pick = (picked) => { setCustomer(picked); set("customerId", picked?.id ?? null); };

  return <form onSubmit={submit} className="space-y-4">
    <h1 className="text-2xl font-bold">{TITLES[mode]}</h1>

    <fieldset className={SECTION}>
      <legend className="px-1 font-bold">Información del cliente</legend>
      {mode !== "edit" && <div className="flex flex-wrap gap-4">
        {[[true, "Cliente nuevo"], [false, "Cliente existente"]].map(([value, label]) => <label key={label} className="gx-touch flex items-center gap-2">
          <input type="radio" name="customerKind" checked={isNew === value} onChange={() => setIsNew(value)} />{label}
        </label>)}
      </div>}
      {isNew ? <CustomerFields value={form.customer} onChange={(value) => set("customer", value)} />
        : customer ? <div className="flex flex-wrap items-center gap-3">
          <p><strong>{formatCustomerNumber(customer.number)} {customer.name}</strong>{customer.documentNumber && ` · DNI ${customer.documentNumber}`}</p>
          {mode !== "edit" && <button type="button" className="admin-secondary gx-touch px-3" onClick={() => pick(null)}>Cambiar cliente</button>}
        </div> : <CustomerPicker onPick={pick} />}
    </fieldset>

    <fieldset className={SECTION}>
      <legend className="px-1 font-bold">Información del garante (opcional)</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nombre y apellido"><input maxLength={100} {...input("guarantorName")} /></Field>
        <Field label="DNI"><input maxLength={30} {...input("guarantorDocument")} /></Field>
        <Field label="Teléfono"><input type="tel" maxLength={50} {...input("guarantorPhone")} /></Field>
        <Field label="Dirección de domicilio"><input maxLength={200} {...input("guarantorAddress")} /></Field>
      </div>
    </fieldset>

    <fieldset className={SECTION}>
      <legend className="px-1 font-bold">Detalles del préstamo</legend>
      {locked && <p role="note" className="text-sm text-amber-800">Este préstamo ya tiene pagos: las condiciones no se pueden cambiar. Para hacerlo, anulá primero los pagos.</p>}
      <fieldset disabled={locked} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Monto del préstamo (ARS)"><MoneyInput min="1" max="1000000000" {...money("principal")} /></Field>
          <Field label="Fecha"><input type="date" required {...input("startDate")} /></Field>
          <Field label="Primer vencimiento (opcional)"><input type="date" min={form.startDate} {...input("firstDueDate")} /></Field>
          <Field label="Frecuencia de las cuotas"><select {...input("frequency")}>{Object.entries(FREQUENCIES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>
          <Field label="Cantidad de cuotas"><input type="number" required min="1" max="365" step="1" {...input("installments")} /></Field>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">¿Cómo calculás el interés?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.entries(INTEREST_MODES).map(([key, option]) => <label key={key} className="flex items-start gap-2 rounded-xl border border-slate-300 p-3">
              <input type="radio" name="interestMode" className="mt-1" checked={form.interestMode === key} onChange={() => set("interestMode", key)} />
              <span><strong className="block">{option.label}</strong><small className="text-slate-600">{option.help}</small></span>
            </label>)}
          </div>
        </fieldset>

        {form.interestMode === "formula" && <div className="space-y-2">
          <Field label="Fórmula del total a devolver"><input required maxLength={200} spellCheck={false} autoCapitalize="none" {...input("formula")} /></Field>
          <ul className="text-sm text-slate-600">{FORMULA_VARIABLES.map(([name, help]) => <li key={name}><code className="font-bold">{name}</code>: {help}</li>)}</ul>
          <p className="text-sm text-slate-600">Podés usar + - * / ^ y paréntesis.</p>
          <div className="flex flex-wrap gap-2">{FORMULA_EXAMPLES.map((example) => <button key={example.label} type="button" className="admin-secondary gx-touch px-3 text-sm" title={example.formula} onClick={() => set("formula", example.formula)}>{example.label}</button>)}</div>
        </div>}

        {(form.interestMode === "percentage" || form.interestMode === "formula") && <div className="grid gap-3 sm:grid-cols-2">
          <Field label={form.interestMode === "formula" ? "Tasa % (opcional)" : "Tasa %"}><input type="number" required={form.interestMode === "percentage"} min="0" max="1000" step="0.0001" {...input("ratePercent")} /></Field>
          <Field label="La tasa es"><select {...input("ratePeriod")}>{Object.entries(RATE_PERIODS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>
        </div>}
        {form.interestMode === "interestAmount" && <Field label="Interés total (ARS)"><MoneyInput min="0" {...money("interestAmount")} /></Field>}
        {form.interestMode === "installmentAmount" && <Field label="Valor de cada cuota (ARS)"><MoneyInput min="0.01" {...money("installmentAmount")} /></Field>}

        {!locked && <Preview form={form} />}
      </fieldset>
      <Field label="Notas (opcional)"><textarea maxLength={500} rows={3} {...input("notes")} /></Field>
    </fieldset>

    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button className="gx-cta w-full sm:w-auto" disabled={busy}>{busy ? "Guardando…" : mode === "edit" ? "Confirmar cambios" : "Crear préstamo"}</button>
  </form>;
}

function CustomerPicker({ onPick }) {
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const list = useLoad(() => getCustomers({ q: q || undefined, page: 1, pageSize: 10 }), q);
  return <div className="space-y-2">
    <Field label="Buscar cliente"><input type="search" className={inputClass} placeholder="Nombre, DNI o número" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} /></Field>
    <LoadState {...list} empty={list.data?.items.length === 0 && "Sin resultados."}>
      <ul className="space-y-1">{list.data?.items.map((customer) => <li key={customer.id}>
        <button type="button" className="admin-secondary gx-touch w-full px-3 text-left" onClick={() => onPick(customer)}>
          {formatCustomerNumber(customer.number)} {customer.name}{customer.documentNumber && ` · DNI ${customer.documentNumber}`}
        </button>
      </li>)}</ul>
    </LoadState>
  </div>;
}

// La cuenta la hace siempre el servidor: espera entre teclas y descarta respuestas viejas.
function Preview({ form }) {
  const terms = buildTerms(form);
  const key = canQuote(terms) ? JSON.stringify(terms) : "";
  const [result, setResult] = useState({ key: "" });
  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    const timer = setTimeout(() => quoteLoan(JSON.parse(key)).then(
      (quote) => { if (active) setResult({ key, quote }); },
      (cause) => { if (active) setResult({ key, error: cause.message || "No se pudo calcular." }); },
    ), 400);
    return () => { active = false; clearTimeout(timer); };
  }, [key]);
  if (!key) return <p className="text-sm text-slate-600">Completá monto, cuotas e interés para ver la vista previa.</p>;
  if (result.key !== key) return <p role="status" className="text-sm">Calculando…</p>;
  if (result.error) return <p role="alert" className="text-sm text-red-700">{result.error}</p>;
  const { total, interest, installments } = result.quote;
  return <section aria-label="Vista previa" className="space-y-2 rounded-xl border border-slate-300 p-3">
    <p aria-live="polite">Total a devolver <strong>{formatPrice(total)}</strong> · Interés <strong>{formatPrice(interest)}</strong></p>
    <div className="max-h-56 overflow-auto" tabIndex={0}>
      <table className="w-full text-left text-sm">
        <thead><tr><th className="p-1">Cuota</th><th className="p-1">Vence</th><th className="p-1 text-right">Importe</th></tr></thead>
        <tbody>{installments.map((item) => <tr key={item.number} className="border-t border-slate-200"><td className="p-1">{item.number}</td><td className="p-1">{formatDay(item.dueDate)}</td><td className="p-1 text-right">{formatPrice(item.amount)}</td></tr>)}</tbody>
      </table>
    </div>
  </section>;
}
