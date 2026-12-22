import { formatPrice } from "../utils/format.js";
import { formatDateTime, parseUtc } from "../utils/formatDateTime.js";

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

// combo trae cantidades por unidad de promo; se muestran las totales del renglón.
export const comboContents = ({ quantity, combo }) => (combo ?? []).map((item) => ({ name: item.name, quantity: quantity * item.quantity }));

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

/* ---------- Reportes: Ventas, Resultados y Gastos ---------- */

export const EXPENSE_CATEGORIES = ["Sueldos", "Alquiler", "Servicios", "Impuestos", "Otros"];
const NO_COST = "Sin costo cargado";
// Con parte de las ventas costeadas (por ejemplo, el primer mes de uso) el producto no está «sin costo».
export const missingCost = (row) => (row.cost > 0 ? "Costo incompleto" : NO_COST);

// Las fechas yyyy-MM-dd se muestran como texto: pasarlas por Date las correría un día.
export const formatDay = (date) => String(date).slice(0, 10).split("-").reverse().join("/");
export const argentinaToday = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(now);
// kg, l y las demás medidas no cambian; «unidad» solo queda en singular con 1.
export const unitLabel = (unit, quantity) => (unit === "unidad" && Number(quantity) !== 1 ? "unidades" : unit ?? "");
export const formatQuantity = (quantity, unit) => `${Number(quantity).toLocaleString("es-AR", { maximumFractionDigits: 3 })} ${unitLabel(unit, quantity)}`.trim();

// Con costos menores a $ 1 agrega decimales para que nunca se lea $ 0,00.
export function formatUnitCost(cost) {
  if (cost === null || cost === undefined) return "—";
  const value = Number(cost);
  const digits = value > 0 && value < 1 ? Math.min(20, Math.ceil(-Math.log10(value)) + 2) : 2;
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2, maximumFractionDigits: digits }).format(value);
}

export const periodDays = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;

export function salesChange(sold, previous, days) {
  if (!(previous > 0)) return "Sin ventas en el período anterior";
  const percent = Math.round(((sold - previous) / previous) * 100);
  const sign = percent > 0 ? "+" : percent < 0 ? "−" : "";
  return `${sign}${Math.abs(percent)} % contra ${days === 1 ? "el día anterior" : `los ${days} días anteriores`}`;
}

export const shareOfSales = (value, sold) => (sold > 0 ? `${Math.round((value / sold) * 100)} % de lo vendido` : "");

// Cada fila es [concepto, importe con el signo con el que suma].
export const profitBreakdown = (data) => [
  ["Vendido", data.sold],
  ["Insumos usados", -data.ingredientsCost],
  ["Perdido o vencido", -data.losses],
  ...data.expensesByCategory.map((row) => [row.category, -row.total]),
  [data.profit < 0 ? "Pérdida" : "Ganancia", data.profit],
];

export const stockFlow = (stock) => [
  ["Había al empezar", stock.opening],
  ["Invertido en compras", stock.purchased],
  ["Usado en lo vendido", -stock.used],
  ["Perdido o vencido", -stock.lost],
  ["Ajustes de conteo (y existencia valorizada por primera vez)", stock.adjusted],
  ["Queda en stock", stock.closing],
];

// La fila «Envíos» hace que la columna Vendido sume el total.
export const productResults = (data) => (data.shipping
  ? [...data.byProduct, { name: "Envíos", quantity: null, sold: data.shipping, cost: null, costComplete: true, profit: null, margin: null }]
  : data.byProduct);

export const activeTotal = (rows, field) => round2(rows.reduce((sum, row) => sum + (row.voided ? 0 : Number(row[field]) || 0), 0));

// Hojas de Excel como [nombre, filas].
export const salesSheets = (report, from, to) => [
  ["Resumen", [{ Desde: from, Hasta: to, Pedidos: report.ordersCount, Total: report.total, "Ticket promedio": report.averageTicket }]],
  ["Por producto", report.byProduct.map((r) => ({ Producto: r.name, Cantidad: r.quantity, Total: r.total }))],
  ["Por medio de pago", report.byPaymentMethod.map((r) => ({ Medio: r.method, Total: r.total }))],
  ["Por canal", report.byChannel.map((r) => ({ Canal: channelLabel(r.channel), Pedidos: r.count, Total: r.total }))],
  ["Por día", report.byDay.map((r) => ({ Fecha: String(r.date).slice(0, 10), Pedidos: r.count, Total: r.total }))],
];

export const resultsSheets = (data, from, to) => [
  ["Resumen", [
    ...profitBreakdown(data).map(([concept, amount]) => ({ Concepto: concept, Importe: amount })),
    { Concepto: "Vendido en el período anterior", Importe: data.previousSold },
    { Concepto: "Vendido sin costo cargado", Importe: data.soldWithoutCost },
    { Concepto: "Pérdidas sin costo cargado (cantidad)", Importe: data.lossesWithoutCost },
    { Concepto: "Ítems con existencia sin costo (hoy)", Importe: data.itemsWithoutCost },
    { Concepto: "Desde", Importe: from },
    { Concepto: "Hasta", Importe: to },
  ]],
  ["Insumos", stockFlow(data.stock).map(([concept, amount]) => ({ Concepto: concept, Importe: amount }))],
  ["Por producto", productResults(data).map((r) => ({
    Producto: r.name, Unidades: r.quantity, Vendido: r.sold, Costo: r.cost,
    Ganancia: r.costComplete ? r.profit : missingCost(r), "Margen %": r.costComplete ? r.margin : missingCost(r),
  }))],
];

const status = (row) => (row.voided ? "Anulado" : "Vigente");
export const costsSheets = (data) => [
  ["Gastos", data.expenses.map((r) => ({ Fecha: r.date, Categoría: r.category, Detalle: r.detail ?? "", Monto: r.amount, Estado: status(r) }))],
  ["Compras", data.purchases.map((r) => ({ Fecha: formatDateTime(r.createdAt), Nombre: r.name, Cantidad: r.quantity, Unidad: unitLabel(r.unit, r.quantity), "Total pagado": r.total, "Costo unitario": r.unitCost, Proveedor: r.supplier ?? "", Comprobante: r.documentDate ? formatDay(r.documentDate) : "", Estado: status(r) }))],
  ["Pérdidas", data.losses.map((r) => ({ Fecha: formatDateTime(r.createdAt), Nombre: r.name, Cantidad: r.quantity, Unidad: unitLabel(r.unit, r.quantity), Valor: r.value ?? NO_COST, Motivo: r.reason, Estado: status(r) }))],
];

// Importe con signo para las tablas de Resultados.
export const signedPrice = (amount) => (amount < 0 ? `− ${formatPrice(-amount)}` : formatPrice(amount));

/* ---------- Compras desde un comprobante ---------- */

const MEASURES = { kg: ["peso", 1000], g: ["peso", 1], l: ["volumen", 1000], ml: ["volumen", 1] };
const convert = (value, from, to) => (MEASURES[from] && MEASURES[to]?.[0] === MEASURES[from][0] ? (value * MEASURES[from][1]) / MEASURES[to][1] : null);
const isCount = (unit) => !unit || unit === "unidad" || unit === "envase";

function rawQuantity({ quantity, unit, pack, content, contentUnit }, itemUnit) {
  if (!isCount(unit)) return convert(quantity, unit, itemUnit);
  if (itemUnit === "unidad") return unit === "envase" && !pack ? null : quantity * (pack ?? 1);
  return content ? convert(quantity * (pack ?? 1) * content, contentUnit, itemUnit) : null;
}

// Cantidad leída llevada a la unidad del ítem (3 decimales); null si no se puede saber.
export function receiptQuantity(line, itemUnit) {
  if (!(line.quantity > 0)) return null;
  const raw = rawQuantity(line, String(itemUnit).toLowerCase());
  return raw === null ? null : Math.round(raw * 1000) / 1000 || null;
}

// «2 × 60 = 120 unidades»: solo cuando la cantidad sale de un pack o del contenido del envase.
export function receiptFormula(line, itemUnit) {
  const result = receiptQuantity(line, itemUnit);
  if (result === null || !isCount(line.unit)) return "";
  const unit = String(itemUnit).toLowerCase();
  const number = (value) => Number(value).toLocaleString("es-AR", { maximumFractionDigits: 3 });
  const factors = [line.pack && number(line.pack), unit !== "unidad" && `${number(line.content)} ${line.contentUnit}`].filter(Boolean);
  return factors.length ? `${[number(line.quantity), ...factors].join(" × ")} = ${formatQuantity(result, itemUnit)}` : "";
}

export function receiptTotals(amounts, total) {
  const cents = (value) => Math.round((Number(value) || 0) * 100);
  const sum = amounts.reduce((acc, amount) => acc + cents(amount), 0);
  return { sum: sum / 100, difference: Number(total) > 0 ? (sum - cents(total)) / 100 : 0 };
}

// Mismos límites que la carga a mano.
export function receiptMissing({ variantId, quantity, amount }) {
  const missing = {};
  if (!variantId) missing.variantId = "Falta el insumo";
  if (!(Number(quantity) >= 0.001 && Number(quantity) <= 2147483647)) missing.quantity = "Falta la cantidad";
  if (!(Number(amount) >= 0.01 && Number(amount) <= 999999999)) missing.amount = "Falta el importe";
  return missing;
}

export const receiptPayload = (requestKey, supplier, documentDate, lines, allowRepeated) => ({
  ...(allowRepeated && { allowRepeated: true }),
  requestKey, supplier: supplier.trim() || null, documentDate: documentDate || null,
  lines: lines.map((line) => ({ variantId: Number(line.variantId), quantity: Number(line.quantity), total: Number(line.amount), text: line.text || null })),
});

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
