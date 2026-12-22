import { parseUtc } from "../utils/formatDateTime.js";

// Reglas puras del módulo (sin red) para poder probarlas con node --test.
export const PAYMENT_METHODS = ["Efectivo", "Mercado Pago", "Débito", "Crédito", "Transferencia", "QR"];
export const DEFAULT_PAYMENT_SETTINGS = { enabled: PAYMENT_METHODS.slice(0, 5), default: "Mercado Pago" };
export const GASTRONOMY_TABS = [
  { key: "", label: "Mostrador", permission: "orders.create" },
  { key: "mesas", label: "Mesas", permission: "orders.create" },
  { key: "cocina", label: "Cocina", permission: "orders.read" },
  { key: "caja", label: "Caja", permission: "cash.own" },
  { key: "reportes", label: "Reportes", permission: "reports.read" },
];

export const CHANNELS = { 1: "Mostrador", 2: "Retira", 3: "Delivery", 4: "Mesa" };
const CHANNEL_BY_NAME = { counter: 1, takeaway: 2, delivery: 3, table: 4 };
const KITCHEN_BY_NAME = { new: 1, preparing: 2, ready: 3, done: 4 };

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
export const channelCode = (value) => CHANNEL_BY_NAME[String(value).toLowerCase()] ?? Number(value);
export const channelLabel = (value) => CHANNELS[channelCode(value)] ?? String(value ?? "");
export const kitchenCode = (value) => KITCHEN_BY_NAME[String(value).toLowerCase()] ?? Number(value);

/* ---------- Cálculos del cobro (el vuelto nunca se envía) ---------- */

export function orderTotals({ items, discountPercent = 0, deliveryFee = 0 }) {
  const subtotal = round2(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const percent = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const discount = round2((subtotal * percent) / 100);
  const fee = Math.max(0, Number(deliveryFee) || 0);
  return { subtotal, discount, fee, total: round2(subtotal - discount + fee) };
}

const restOf = (total, typed, method) => Math.max(0, round2(total - Object.entries(typed)
  .reduce((sum, [name, value]) => sum + (name === method ? 0 : Math.max(0, Number(value) || 0)), 0)));

// `typed` guarda sólo lo que cargó la persona; mientras no tenga el predeterminado, este cubre lo que falta.
export function chargeAmounts(total, typed, defaultMethod) {
  return defaultMethod in typed ? typed : { ...typed, [defaultMethod]: restOf(total, typed, defaultMethod) };
}

// «Todo»: el predeterminado vuelve a automático; otro medio toma lo que no está cargado a mano.
export function fillTyped(total, typed, method, defaultMethod) {
  if (method !== defaultMethod) return { ...typed, [method]: String(restOf(total, typed, method)) };
  const next = { ...typed };
  delete next[method];
  return next;
}

// Filas del arqueo: los medios visibles y cualquier otro que tenga importe.
export function arqueoMethods(enabled, ...amounts) {
  const all = new Set([...PAYMENT_METHODS, ...amounts.flatMap((map) => Object.keys(map ?? {}))]);
  return [...all].filter((method) => enabled.includes(method) || amounts.some((map) => Number(map?.[method] ?? 0) !== 0));
}

// amounts: { Efectivo: 15000, QR: 9180 } con lo que entregó el cliente por medio.
// El efectivo sólo cubre lo que falta tras los otros medios; el resto es vuelto.
export function settlePayment(total, amounts) {
  const entered = (method) => Math.max(0, Number(amounts[method]) || 0);
  const nonCash = round2(PAYMENT_METHODS.filter((m) => m !== "Efectivo").reduce((sum, m) => sum + entered(m), 0));
  const cashDue = Math.max(0, round2(total - nonCash));
  const cashTendered = entered("Efectivo");
  const cash = Math.min(cashTendered, cashDue);
  const payments = PAYMENT_METHODS
    .map((method) => ({ method, amount: method === "Efectivo" ? cash : entered(method) }))
    .filter((payment) => payment.amount > 0);
  const paid = round2(nonCash + cash);
  return {
    payments,
    paid,
    remaining: Math.max(0, round2(total - paid)),
    change: round2(Math.max(0, cashTendered - cashDue)),
    overpaid: nonCash > total,
  };
}

/* ---------- Mesas ---------- */

export const MAX_TABLES = 100;
const TABLE_STATES = { free: "Libre", busy: "Ocupada", bill: "Por cobrar" };
export const tableStateLabel = (state) => TABLE_STATES[state] ?? "";
export const minutesSince = (iso, now) => Math.max(0, Math.round((now - parseUtc(iso)) / 60000));

// Lo que falta cobrar de la mesa tras el descuento (el servidor aplica el mismo porcentaje a las rondas).
export function tableDue(total, paid, discountPercent = 0) {
  const percent = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const discount = round2((total * percent) / 100);
  return { discount, due: Math.max(0, round2(total - discount - paid)) };
}

// Junta las líneas iguales de todas las rondas para la precuenta y el ticket.
export function mergeRoundLines(rounds) {
  const merged = new Map();
  for (const round of rounds) {
    for (const line of round.details ?? []) {
      const key = `${line.name}|${line.unitPrice}|${line.note ?? ""}`;
      const found = merged.get(key);
      if (found) found.quantity += line.quantity;
      else merged.set(key, { name: line.name, quantity: line.quantity, price: line.unitPrice, note: line.note ?? "" });
    }
  }
  return [...merged.values()];
}

// Nombres «Mesa 1»…«Mesa N» que todavía no existen (sin distinguir mayúsculas).
export function numberedTables(existing, count) {
  const taken = new Set(existing.map((name) => name.trim().toLowerCase()));
  const last = Math.min(MAX_TABLES, Math.max(0, Math.floor(Number(count)) || 0));
  return Array.from({ length: last }, (_, i) => `Mesa ${i + 1}`).filter((name) => !taken.has(name.toLowerCase()));
}

/* ---------- Importador Fudo: columnas por encabezado ---------- */

const headerKey = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\*/g, "").trim().toLowerCase();
const text = (value) => String(value ?? "").trim();

function columns(row) {
  const byKey = new Map(Object.entries(row).map(([header, value]) => [headerKey(header), value]));
  return (name) => byKey.get(headerKey(name)) ?? "";
}

export function parseMoney(value) {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  const clean = text(value).replace(/[^\d.,-]/g, "");
  if (!clean) return null;
  // "1.234,50" y "1.500" (puntos de miles) → 1234.50 y 1500; "1234.5" queda igual.
  const thousands = clean.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(clean);
  const number = Number(thousands ? clean.replace(/\./g, "").replace(",", ".") : clean);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

const UNITS = { kg: "kg", unid: "unidad", l: "l", "fl oz": "fl oz" };
export const fudoUnit = (value) => UNITS[text(value).toLowerCase()] ?? text(value).toLowerCase();
const isNo = (value) => ["no", "false", "0"].includes(headerKey(value));

export function fudoAddress(get) {
  const street = [get("Calle"), get("Número"), get("Piso")].map(text).filter(Boolean).join(" ");
  return [street, text(get("Ciudad"))].filter(Boolean).join(", ");
}

// Cada parser devuelve { items, problems:[string] }; las filas con problema no entran en items.
export function parseFudoProducts(rows) {
  const items = [], problems = [];
  rows.forEach((row, index) => {
    const get = columns(row);
    const name = text(get("Nombre"));
    const category = [text(get("Categoría")), text(get("Sub-categoría"))].filter(Boolean).join(" · ");
    const price = parseMoney(get("Precio"));
    if (!name) problems.push(`Fila ${index + 2}: sin nombre.`);
    else if (!category) problems.push(`${name}: sin categoría.`);
    else if (price === null) problems.push(`${name}: sin precio válido.`);
    else items.push({ name, category, price, sku: text(get("Código")), description: text(get("Descripción")), active: !isNo(get("Activo")) });
  });
  return { items, problems };
}

export function parseFudoIngredients(rows) {
  const items = [], problems = [];
  rows.forEach((row, index) => {
    const get = columns(row);
    const name = text(get("Nombre"));
    const group = text(get("Categoría"));
    const unit = fudoUnit(get("Unidad de medida"));
    if (!name) problems.push(`Fila ${index + 2}: sin nombre.`);
    else if (!group) problems.push(`${name}: sin categoría.`);
    else if (!unit) problems.push(`${name}: sin unidad de medida.`);
    else items.push({ name, group, unit });
  });
  return { items, problems };
}

export function parseFudoCustomers(rows) {
  const items = [], problems = [];
  rows.forEach((row, index) => {
    const get = columns(row);
    const name = text(get("Nombre"));
    if (!name) { problems.push(`Fila ${index + 2}: cliente sin nombre.`); return; }
    items.push({ name, phone: text(get("Teléfono")), email: text(get("Email")), address: fudoAddress(get) });
  });
  return { items, problems };
}
