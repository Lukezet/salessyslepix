import { useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import Modal from "../Gastronomy/Modal";
import MoneyInput from "../../components/MoneyInput";
import { deleteInstallment, deleteLoan, getLoan, saveInstallment, sendNotice, voidPayment } from "../../services/collections";
import { FREQUENCIES, INSTALLMENT_STATUSES, agreedInterest, formatCustomerNumber, formatDay, noticeBlock, noticeFailure, noticeSummary, percentToAmount } from "../../services/collectionsRules";
import { formatPrice } from "../../utils/format";
import PaymentModal from "./PaymentModal";
import { Field, LoadState, inputClass, useLoad } from "./shared";

const CARD = "admin-card rounded-2xl border border-slate-300 p-4";
const BUTTON = "admin-secondary gx-touch px-3";

export default function LoanDetail() {
  const { id } = useParams();
  const loan = useLoad(() => getLoan(id), id);
  return <LoadState {...loan}>{loan.data && <Detail loan={loan.data} onChange={loan.replace} />}</LoadState>;
}

function Person({ title, name, document, address, phone, email }) {
  return <div className={CARD}>
    <h2 className="font-bold">{title}</h2>
    {name ? <p className="break-words">{name}{document && `, DNI ${document}`}{address && `, con domicilio en ${address}`}{phone && `. Tel. ${phone}`}{email && `. Correo: ${email}`}</p> : <p className="text-slate-600">Sin datos.</p>}
  </div>;
}

function Detail({ loan, onChange }) {
  const { base, canManage } = useOutletContext();
  const navigate = useNavigate();
  const [paying, setPaying] = useState(null);
  const [editing, setEditing] = useState(null); // cuota, o {} para agregar
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [noticeError, setNoticeError] = useState("");
  const [noticeSent, setNoticeSent] = useState("");
  const { customer, schedule, payments } = loan;

  const run = async (question, action, report = setError) => {
    if (!window.confirm(question)) return;
    setBusy(true); report("");
    try { await action(); }
    catch (cause) { report(cause.message || "No se pudo completar la acción."); }
    finally { setBusy(false); }
  };

  const blocked = noticeBlock(loan);
  const send = () => run(`¿Enviar un aviso por correo a ${customer.email}?`, async () => {
    setSending(true); setNoticeSent("");
    try {
      const detail = await sendNotice(loan.id);
      onChange(detail);
      const failure = noticeFailure(detail);
      if (failure) setNoticeError(failure);
      else setNoticeSent(`Aviso enviado a ${customer.email}.`);
    } finally { setSending(false); }
  }, setNoticeError);

  // Lo comparten las tarjetas (teléfono) y la tabla (desde sm).
  const statusClass = (item) => (item.status === "overdue" ? "font-bold text-red-700" : "");
  const amountNote = (item) => item.extraInterest > 0 && <small className="block text-slate-600">Incluye {formatPrice(item.extraInterest)} extra</small>;
  const actions = (item) => <div className="flex flex-wrap gap-2">
    {item.remaining > 0 && <button type="button" className="gx-cta" onClick={() => setPaying(item)} aria-label={`Cobrar cuota ${item.number}`}>Cobrar</button>}
    {canManage && <>
      <button type="button" className={BUTTON} onClick={() => setEditing(item)} aria-label={`Editar cuota ${item.number}`}>Editar</button>
      <button type="button" className={BUTTON} disabled={busy || schedule.length === 1} aria-label={`Quitar cuota ${item.number}`} onClick={() => run(`¿Seguro que querés eliminar la cuota ${item.number}?`, async () => onChange(await deleteInstallment(loan.id, item.id)))}>Quitar</button>
    </>}
  </div>;

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Préstamo de {formatCustomerNumber(customer.number)} {customer.name}</h1>
      {canManage && <div className="flex flex-wrap gap-2">
        <Link className={BUTTON} to={`${base}/prestamos/${loan.id}/editar`}>Editar</Link>
        <Link className={BUTTON} to={`${base}/prestamos/${loan.id}/duplicar`}>Duplicar</Link>
        <button type="button" className={BUTTON} disabled={busy} onClick={() => run("¿Seguro que querés eliminar este préstamo?", async () => { await deleteLoan(loan.id); navigate(`${base}/prestamos`); })}>Eliminar</button>
      </div>}
    </div>
    <Link className="underline" to={`${base}/prestamos?cliente=${customer.id}`}>Ver todos los préstamos de este cliente</Link>

    <div className="grid gap-3 md:grid-cols-2">
      <Person title="Cliente" name={customer.name} document={customer.documentNumber} address={customer.address} phone={customer.phone} email={customer.email} />
      <Person title="Garante" name={loan.guarantorName} document={loan.guarantorDocument} address={loan.guarantorAddress} phone={loan.guarantorPhone} />
    </div>

    <dl className={`${CARD} grid grid-cols-2 gap-3 sm:grid-cols-5`}>
      {[["Monto del préstamo", formatPrice(loan.principal)], ["Total a devolver", formatPrice(loan.total)], ["Pagado", formatPrice(loan.paid)], ["Por cobrar", formatPrice(loan.pending)], ["Vencido", formatPrice(loan.overdue)]]
        .map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-slate-600">{label}</dt><dd className="break-words font-bold">{value}</dd></div>)}
    </dl>
    <p className="text-sm text-slate-600">Otorgado el {formatDay(loan.startDate)} · cuotas con frecuencia {FREQUENCIES[loan.frequency]?.toLowerCase()} · {agreedInterest(loan)}{loan.notes && ` · ${loan.notes}`}</p>
    {error && <p role="alert" className="text-red-700">{error}</p>}

    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Cuotas</h2>
        {canManage && <button type="button" className={BUTTON} onClick={() => setEditing({})}>Agregar cuota</button>}
      </div>
      {/* display:none saca del árbol accesible la vista que no corresponde: se lee una sola. */}
      <ul className="space-y-3 sm:hidden">
        {schedule.map((item) => <li key={item.id} className={`${CARD} space-y-2`}>
          <p><strong>Cuota {item.number}</strong> · vence {formatDay(item.dueDate)} · <span className={statusClass(item)}>{INSTALLMENT_STATUSES[item.status] ?? item.status}</span></p>
          <div>Total <strong>{formatPrice(item.total)}</strong> · Saldo <strong>{formatPrice(item.remaining)}</strong>{amountNote(item)}</div>
          {item.note && <p className="break-words text-sm text-slate-600">{item.note}</p>}
          {actions(item)}
        </li>)}
      </ul>
      <div className={`${CARD} hidden overflow-x-auto sm:block`}>
        <table className="w-full text-left text-sm">
          <thead><tr>{["N.º", "Fecha", "Monto", "Pagado", "Saldo", "Estado", "Descripción", "Acciones"].map((title) => <th key={title} className="p-2">{title}</th>)}</tr></thead>
          <tbody>{schedule.map((item) => <tr key={item.id} className="border-t border-slate-200">
            <td className="p-2">{item.number}</td>
            <td className="p-2 whitespace-nowrap">{formatDay(item.dueDate)}</td>
            <td className="p-2 whitespace-nowrap">{formatPrice(item.total)}{amountNote(item)}</td>
            <td className="p-2 whitespace-nowrap">{formatPrice(item.paid)}</td>
            <td className="p-2 whitespace-nowrap">{formatPrice(item.remaining)}</td>
            <td className={`p-2 ${statusClass(item)}`}>{INSTALLMENT_STATUSES[item.status] ?? item.status}</td>
            <td className="p-2">{item.note || "—"}</td>
            <td className="p-2">{actions(item)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>

    <section className="space-y-2">
      <h2 className="text-lg font-bold">Pagos</h2>
      {!payments.length ? <p className={`${CARD} text-slate-600`}>Todavía no hay pagos registrados.</p> : <ul className="space-y-2">
        {payments.map((payment) => <li key={payment.id} className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
          <div className={payment.voided ? "text-slate-500 line-through" : ""}>
            <strong>{formatPrice(payment.amount)}</strong> · {payment.method} · {formatDay(payment.paidOn)}
            <p className="text-sm">{[payment.userName, payment.note].filter(Boolean).join(" · ")}</p>
          </div>
          {payment.voided ? <span className="font-semibold text-red-700">Anulado</span>
            : canManage && <button type="button" className={BUTTON} disabled={busy} onClick={() => run(`¿Seguro que querés anular el pago de ${formatPrice(payment.amount)}?`, async () => onChange(await voidPayment(loan.id, payment.id)))}>Anular</button>}
        </li>)}
      </ul>}
    </section>

    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Avisos</h2>
        {canManage && <button type="button" className={BUTTON} disabled={busy || Boolean(blocked)} aria-describedby={blocked ? "notice-blocked" : undefined} onClick={send}>{sending ? "Enviando…" : "Enviar aviso por correo"}</button>}
      </div>
      {canManage && blocked && <p id="notice-blocked" className="text-sm text-slate-600">{blocked}</p>}
      {noticeError && <p role="alert" className="text-red-700">{noticeError}</p>}
      {noticeSent && <p role="status" className="text-sm">{noticeSent}</p>}
      {!loan.notices?.length ? <p className={`${CARD} text-slate-600`}>Todavía no se enviaron avisos.</p> : <ul className="space-y-2">
        {loan.notices.map((notice) => <li key={notice.id} className={`${CARD} break-words text-sm ${notice.status === "failed" ? "text-red-700" : ""}`}>{noticeSummary(notice)}</li>)}
      </ul>}
    </section>

    {paying && <PaymentModal title={`Cobrar cuota ${paying.number}`} loanId={loan.id} remaining={paying.remaining} onPaid={onChange} onClose={() => setPaying(null)} />}
    {editing && <InstallmentModal loanId={loan.id} item={editing} onSaved={onChange} onClose={() => setEditing(null)} />}
  </div>;
}

function InstallmentModal({ loanId, item, onSaved, onClose }) {
  const [form, setForm] = useState({ dueDate: item.dueDate ?? "", amount: String(item.amount ?? ""), extra: String(item.extraInterest ?? ""), note: item.note ?? "" });
  const [asPercent, setAsPercent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const extra = asPercent ? percentToAmount(form.amount, form.extra) : Number(form.extra) || 0;
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      onSaved(await saveInstallment(loanId, item.id, { dueDate: form.dueDate, amount: Number(form.amount), extraInterest: extra, note: form.note.trim() || null }));
      onClose();
    } catch (cause) { setError(cause.message || "No se pudo guardar la cuota."); setBusy(false); }
  };
  return <Modal title={item.id ? `Editar cuota ${item.number}` : "Agregar cuota"} onClose={busy ? () => {} : onClose}>
    <form onSubmit={submit} className="space-y-3">
      <Field label="Fecha de vencimiento"><input type="date" required className={inputClass} value={form.dueDate} onChange={(event) => set("dueDate", event.target.value)} /></Field>
      <Field label="Monto de la cuota (ARS)"><MoneyInput required min="0.01" step="0.01" className={inputClass} value={form.amount} onValueChange={(value) => set("amount", value)} /></Field>
      <div className="flex items-end gap-2">
        <Field label={`Interés extra (${asPercent ? "%" : "ARS"})`} className="min-w-0 flex-1"><MoneyInput min="0" className={inputClass} value={form.extra} onValueChange={(value) => set("extra", value)} /></Field>
        <Field label="Cargar en"><select className={inputClass} value={asPercent ? "percent" : "money"} onChange={(event) => { setAsPercent(event.target.value === "percent"); set("extra", ""); }}><option value="money">Pesos</option><option value="percent">Porcentaje</option></select></Field>
      </div>
      <p aria-live="polite" className="text-sm text-slate-600">{asPercent && `Equivale a ${formatPrice(extra)}. `}Total de la cuota: {formatPrice((Number(form.amount) || 0) + extra)}</p>
      <Field label="Descripción (opcional)"><input maxLength={200} className={inputClass} value={form.note} onChange={(event) => set("note", event.target.value)} /></Field>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="gx-cta w-full" disabled={busy}>{busy ? "Guardando…" : "Guardar cuota"}</button>
    </form>
  </Modal>;
}
