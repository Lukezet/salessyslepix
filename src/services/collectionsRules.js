import { formatPrice } from "../utils/format.js";
import { argentinaToday, formatDay } from "./gastronomyRules.js";

// Reglas puras de Cobranzas (sin red). El total y las cuotas los calcula siempre el servidor.
export { argentinaToday, formatDay };

export const COLLECTIONS_TABS = [
  { key: "", label: "Inicio", permission: "collections.manage" },
  { key: "prestamos/nuevo", label: "Nuevo préstamo", permission: "collections.manage" },
  { key: "cobrar", label: "Cobrar hoy", permission: "collections.collect" },
  { key: "clientes", label: "Clientes", permission: "collections.collect" },
  { key: "prestamos", label: "Préstamos", permission: "collections.collect" },
  { key: "avisos", label: "Avisos", permission: "collections.manage" },
];

export const FREQUENCIES = { daily: "Diaria", weekly: "Semanal", fortnightly: "Quincenal", monthly: "Mensual" };
export const RATE_PERIODS = { once: "Por única vez", daily: "Diaria", weekly: "Semanal", monthly: "Mensual" };
export const INTEREST_MODES = {
  percentage: { label: "Porcentaje", help: "Una tasa sobre el monto, por única vez o por período." },
  formula: { label: "Mi fórmula", help: "Escribís la cuenta que da el total a devolver." },
  interestAmount: { label: "Importe de interés", help: "Indicás cuántos pesos de interés cobrás en total." },
  installmentAmount: { label: "Valor de cuota a mano", help: "Indicás cuánto se paga en cada cuota." },
};
export const LOAN_STATUSES = { active: "Al día", overdue: "Con atraso", paid: "Pagado" };
export const INSTALLMENT_STATUSES = { paid: "Pagada", partial: "Parcial", overdue: "Vencida", pending: "Pendiente" };

export const NOTICE_KINDS = { upcoming: "Por vencer", overdue: "Intimación de pago" };
export const NOTICE_STATUSES = { sending: "Enviando", sent: "Enviado", failed: "No se pudo enviar" };

export const FORMULA_VARIABLES = [
  ["monto", "lo que prestás"],
  ["tasa", "la tasa como fracción: 10 % es 0,1"],
  ["cuotas", "cantidad de cuotas"],
  ["periodos", "períodos de la tasa que dura el préstamo"],
  ["dias", "días totales del préstamo"],
];
export const FORMULA_EXAMPLES = [
  { label: "Recargo único", formula: "monto*(1+tasa)" },
  { label: "Interés simple por período", formula: "monto*(1+tasa*periodos)" },
  { label: "Sistema francés", formula: "monto*tasa*cuotas/(1-(1+tasa)^-cuotas)" },
];

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const filled = (value) => value !== "" && value != null;
const text = (value) => String(value ?? "").trim() || null;
const asText = (value) => (value == null ? "" : String(value));

export const formatCustomerNumber = (number) => (number == null ? "Sin número" : `#${String(number).padStart(5, "0")}`);
export const percentToAmount = (base, percent) => round2((Number(base) || 0) * (Number(percent) || 0) / 100);
export const balanceToPrefill = (remaining) => (round2(remaining) > 0 ? String(round2(remaining)) : "");

export function agreedInterest({ interestMode, ratePercent, ratePeriod, formula, interestAmount, installmentAmount }) {
  if (interestMode === "interestAmount") return `interés de ${formatPrice(interestAmount)}`;
  if (interestMode === "installmentAmount") return `cuotas de ${formatPrice(installmentAmount)}`;
  const rate = `${Number(ratePercent || 0).toLocaleString("es-AR", { maximumFractionDigits: 4 })} % ${(RATE_PERIODS[ratePeriod] ?? RATE_PERIODS.once).toLowerCase()}`;
  if (interestMode !== "formula") return rate;
  return `fórmula: ${formula}${ratePercent > 0 ? ` · tasa ${rate}` : ""}`;
}

export const isOnlyCollector = (roles) => Boolean(roles?.length) && roles.every((role) => role === "Collector");

// A dónde mandar a quien abre el inicio del portal, o null si se queda. `tabs` ya viene filtrado por módulo y permiso.
export function collectionsLanding({ session, clientSlug, preview, features, tabs }) {
  const platform = session.roles.includes("PlatformAdmin");
  const staff = session.isAuthenticated && Boolean(clientSlug) &&
    (platform || session.empresaSlug?.toLowerCase() === clientSlug.toLowerCase());
  if (!staff || preview || !tabs.length) return null;
  const hasPublicModules = features.store || features.realEstate || features.vehicles;
  return hasPublicModules && !isOnlyCollector(session.roles) ? null : tabs[0].to;
}

// Empresa cuyo único módulo es Cobranzas: true, false, o null mientras falta la configuración autenticada.
export function collectionsOnly({ features, gastronomy, tabs }) {
  if (features.store || features.realEstate || features.vehicles || gastronomy) return false;
  return gastronomy === null ? null : tabs.length > 0;
}

export const emptyCustomer = () => ({ number: "", name: "", documentNumber: "", phone: "", address: "", email: "" });

export function emptyLoanForm(defaults, today = argentinaToday()) {
  return {
    customerId: null, customer: emptyCustomer(),
    guarantorName: "", guarantorDocument: "", guarantorPhone: "", guarantorAddress: "", notes: "",
    principal: "", startDate: today, firstDueDate: "",
    frequency: defaults?.frequency ?? "monthly",
    installments: asText(defaults?.installments ?? 10),
    interestMode: defaults?.interestMode ?? "percentage",
    ratePercent: asText(defaults ? defaults.ratePercent : 10),
    ratePeriod: defaults?.ratePeriod ?? "monthly",
    formula: defaults?.formula ?? "",
    interestAmount: "", installmentAmount: "",
  };
}

// Editar o duplicar. Lo que el detalle no informe se deduce de las cuotas.
export function loanFormFrom(detail, { duplicate = false, today = argentinaToday() } = {}) {
  const schedule = detail.schedule ?? [];
  const agreed = round2(schedule.reduce((sum, item) => sum + Number(item.amount), 0));
  const form = emptyLoanForm(detail, today);
  return {
    ...form,
    customerId: detail.customer.id,
    guarantorName: detail.guarantorName ?? "", guarantorDocument: detail.guarantorDocument ?? "",
    guarantorPhone: detail.guarantorPhone ?? "", guarantorAddress: detail.guarantorAddress ?? "",
    notes: duplicate ? "" : detail.notes ?? "",
    principal: duplicate ? "" : asText(detail.principal),
    startDate: duplicate ? today : detail.startDate,
    firstDueDate: duplicate ? "" : detail.firstDueDate ?? schedule[0]?.dueDate ?? "",
    ratePeriod: detail.ratePeriod ?? "once",
    interestAmount: detail.interestMode === "interestAmount" ? asText(detail.interestAmount ?? round2(agreed - detail.principal)) : "",
    installmentAmount: detail.interestMode === "installmentAmount" ? asText(detail.installmentAmount ?? schedule[0]?.amount) : "",
  };
}

export function buildTerms(form) {
  const mode = form.interestMode;
  const rate = { ratePercent: Number(form.ratePercent), ratePeriod: form.ratePeriod };
  const byMode = {
    percentage: filled(form.ratePercent) ? rate : {},
    formula: { formula: form.formula.trim(), ...(filled(form.ratePercent) ? rate : {}) },
    interestAmount: filled(form.interestAmount) ? { interestAmount: Number(form.interestAmount) } : {},
    installmentAmount: filled(form.installmentAmount) ? { installmentAmount: Number(form.installmentAmount) } : {},
  };
  return {
    principal: Number(form.principal),
    startDate: form.startDate,
    ...(form.firstDueDate ? { firstDueDate: form.firstDueDate } : {}),
    frequency: form.frequency,
    installments: Number(form.installments),
    interestMode: mode,
    ...byMode[mode],
  };
}

const MODE_FIELD = { percentage: "ratePercent", formula: "formula", interestAmount: "interestAmount", installmentAmount: "installmentAmount" };

export const canQuote = (terms) =>
  terms.principal > 0 && Boolean(terms.startDate) && terms.installments > 0 && filled(terms[MODE_FIELD[terms.interestMode]]);

export function customerPayload(customer) {
  return {
    number: filled(customer.number) ? Number(customer.number) : null,
    name: customer.name.trim(),
    documentNumber: text(customer.documentNumber),
    phone: text(customer.phone),
    address: text(customer.address),
    email: text(customer.email),
  };
}

export function buildLoanPayload(form, requestKey) {
  return {
    ...buildTerms(form),
    ...(form.customerId ? { customerId: form.customerId } : { customer: customerPayload(form.customer) }),
    guarantorName: text(form.guarantorName),
    guarantorDocument: text(form.guarantorDocument),
    guarantorPhone: text(form.guarantorPhone),
    guarantorAddress: text(form.guarantorAddress),
    notes: text(form.notes),
    requestKey,
  };
}

export const noticeSummary = (notice) => [
  NOTICE_KINDS[notice.kind] ?? notice.kind, formatDay(notice.sentOn), notice.email, formatPrice(notice.amount),
  NOTICE_STATUSES[notice.status] ?? notice.status, notice.automatic ? "automático" : "manual",
].join(" · ");

// Por qué no se puede enviar, o "" si se puede. El servidor vuelve a validar.
export function noticeBlock(loan) {
  if (!loan.customer.email) return "El cliente no tiene correo electrónico cargado.";
  return loan.pending > 0 ? "" : "El préstamo no tiene saldo por cobrar.";
}

// El servidor responde 200 aunque el correo falle: el aviso más nuevo lo dice.
export const noticeFailure = (loan) =>
  (loan.notices?.[0]?.status === "failed" ? "El correo no se pudo enviar. Revisá la dirección del cliente y probá de nuevo." : "");

export const settingsPayload = (form) => ({
  remindersEnabled: form.remindersEnabled,
  daysBefore: Number(form.daysBefore),
  overdueEveryDays: Number(form.overdueEveryDays),
});
