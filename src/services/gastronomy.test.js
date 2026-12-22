import test from "node:test";
import assert from "node:assert/strict";
import { channelLabel, mergeRoundLines, minutesSince, numberedTables, tableDue, tableStateLabel, fudoUnit, orderTotals, parseFudoCustomers, parseFudoIngredients, parseFudoProducts, parseMoney, settlePayment, chargeAmounts, fillTyped, arqueoMethods, DEFAULT_PAYMENT_SETTINGS, activeTotal, argentinaToday, costsSheets, formatDay, formatQuantity, formatUnitCost, periodDays, productResults, profitBreakdown, resultsSheets, salesChange, shareOfSales, receiptFormula, receiptMissing, receiptPayload, receiptQuantity, receiptTotals, comboContents } from "./gastronomyRules.js";

test("el total aplica descuento sólo a los ítems y suma el envío", () => {
  const items = [{ price: 9800, quantity: 2 }, { price: 5600, quantity: 1 }];
  assert.deepEqual(orderTotals({ items, discountPercent: 10, deliveryFee: 1500 }), { subtotal: 25200, discount: 2520, fee: 1500, total: 24180 });
});

test("el efectivo sólo cubre lo que falta y el excedente es vuelto", () => {
  const result = settlePayment(24180, { Efectivo: 20000, QR: 9180 });
  assert.equal(result.paid, 24180);
  assert.equal(result.remaining, 0);
  assert.equal(result.change, 5000);
  assert.deepEqual(result.payments, [{ method: "Efectivo", amount: 15000 }, { method: "QR", amount: 9180 }]);
});

test("el saldo queda pendiente y los medios sin efectivo no dan vuelto", () => {
  assert.equal(settlePayment(1000, { Débito: 400 }).remaining, 600);
  const over = settlePayment(1000, { Débito: 1200 });
  assert.equal(over.overpaid, true);
  assert.equal(over.change, 0);
  assert.equal(settlePayment(0.3, { Efectivo: 0.1 + 0.2 }).remaining, 0);
});

test("importa productos de Fudo sin depender del orden ni de tildes y mayúsculas", () => {
  const { items, problems } = parseFudoProducts([
    { "PRECIO*": "1.234,50", "nombre*": "Doble cheddar", CATEGORIA: "Hamburguesas", "Sub-Categoría": "Carne", Código: 77, activo: "No" },
    { Nombre: "Sin precio", "Categoría*": "Papas", "Precio*": "" },
  ]);
  assert.deepEqual(items, [{ name: "Doble cheddar", category: "Hamburguesas · Carne", price: 1234.5, sku: "77", description: "", active: false }]);
  assert.equal(problems.length, 1);
});

test("mapea unidades de ingredientes de Fudo sin convertir cantidades", () => {
  assert.deepEqual(["Kg", "Unid", "L", "fl oz"].map(fudoUnit), ["kg", "unidad", "l", "fl oz"]);
  const { items } = parseFudoIngredients([{ "Nombre*": "Pan", "Categoría*": "Panadería", "Unidad de medida*": "Unid" }]);
  assert.deepEqual(items, [{ name: "Pan", group: "Panadería", unit: "unidad" }]);
});

test("arma la dirección del cliente con calle, número, piso y ciudad", () => {
  const { items, problems } = parseFudoCustomers([
    { Nombre: "Sofía", "Teléfono": "3777550101", Calle: "Belgrano", "Número": 840, Piso: "", Ciudad: "Corrientes" },
    { Email: "x@y.com" },
  ]);
  assert.equal(items[0].address, "Belgrano 840, Corrientes");
  assert.equal(problems.length, 1);
});

test("normaliza montos y canales", () => {
  assert.equal(parseMoney("$ 1.500"), 1500);
  assert.equal(parseMoney("1234.5"), 1234.5);
  assert.equal(parseMoney(-3), null);
  assert.equal(channelLabel("Delivery"), "Delivery");
  assert.equal(channelLabel(2), "Retira");
});

test("la mesa descuenta sobre el total y resta lo ya pagado", () => {
  assert.deepEqual(tableDue(25200, 0, 10), { discount: 2520, due: 22680 });
  assert.equal(tableDue(1000, 1000, 0).due, 0);
  assert.equal(tableDue(1000, 0, 150).due, 0);
});

test("junta líneas iguales de varias rondas y nombra los estados", () => {
  const rounds = [
    { details: [{ name: "Birra", quantity: 2, unitPrice: 3000, note: null }, { name: "Papas", quantity: 1, unitPrice: 5000, note: "sin sal" }] },
    { details: [{ name: "Birra", quantity: 1, unitPrice: 3000 }] },
  ];
  assert.deepEqual(mergeRoundLines(rounds), [
    { name: "Birra", quantity: 3, price: 3000, note: "" },
    { name: "Papas", quantity: 1, price: 5000, note: "sin sal" },
  ]);
  assert.deepEqual(["free", "busy", "bill"].map(tableStateLabel), ["Libre", "Ocupada", "Por cobrar"]);
});

test("crea mesas numeradas sin repetir las existentes ni pasar el máximo", () => {
  assert.deepEqual(numberedTables(["mesa 2", "Barra"], 3), ["Mesa 1", "Mesa 3"]);
  assert.equal(numberedTables([], 500).length, 100);
  assert.deepEqual(numberedTables([], "x"), []);
});

test("los minutos toman la hora de la API como UTC aunque llegue sin Z", () => {
  const now = Date.parse("2026-12-22T13:30:00Z");
  assert.equal(minutesSince("2026-12-22T13:18:00.158676", now), 12);
  assert.equal(minutesSince("2026-12-22T13:18:00Z", now), 12);
});

test("el predeterminado arranca con el total y se achica al cargar otro medio", () => {
  assert.deepEqual(chargeAmounts(1000, {}, "Mercado Pago"), { "Mercado Pago": 1000 });
  assert.deepEqual(chargeAmounts(1000, { Débito: "400" }, "Mercado Pago"), { Débito: "400", "Mercado Pago": 600 });
  assert.equal(chargeAmounts(0.3, { QR: "0.1" }, "Mercado Pago")["Mercado Pago"], 0.2);
});

test("«Todo» pasa el total completo al medio tocado, las veces que haga falta", () => {
  const total = 12500.75 - 0.1; // saldo sin redondear, como order.total - order.paid
  let typed = { Débito: "400", QR: "600" };
  for (const method of ["Efectivo", "Débito", "Mercado Pago"]) {
    typed = fillTyped(total, method, "Mercado Pago");
    assert.deepEqual(typed, method === "Mercado Pago" ? {} : { [method]: "12500.65" });
    const result = settlePayment(total, chargeAmounts(total, typed, "Mercado Pago"));
    assert.deepEqual(result.payments, [{ method, amount: 12500.65 }]);
    assert.deepEqual([result.change, result.remaining, result.overpaid], [0, 0, false]);
  }
});

test("el predeterminado escrito a mano se respeta, incluso vacío", () => {
  assert.equal(chargeAmounts(1000, { "Mercado Pago": "200", QR: "100" }, "Mercado Pago")["Mercado Pago"], "200");
  assert.equal(chargeAmounts(1000, { "Mercado Pago": "" }, "Mercado Pago")["Mercado Pago"], "");
});

test("el efectivo de más da vuelto y el automático queda en 0; Efectivo predeterminado", () => {
  const over = settlePayment(1000, chargeAmounts(1000, { Efectivo: "1500" }, "Mercado Pago"));
  assert.equal(over.change, 500);
  assert.deepEqual(over.payments, [{ method: "Efectivo", amount: 1000 }]);
  const cash = settlePayment(1000, chargeAmounts(1000, { Débito: "300" }, "Efectivo"));
  assert.deepEqual(cash.payments, [{ method: "Efectivo", amount: 700 }, { method: "Débito", amount: 300 }]);
  assert.equal(cash.change, 0);
});

test("total 0 se confirma sin pagos", () => {
  const result = settlePayment(0, chargeAmounts(0, {}, "Mercado Pago"));
  assert.deepEqual([result.payments, result.remaining, result.overpaid], [[], 0, false]);
});

test("el arqueo muestra los medios visibles y los apagados con importe", () => {
  const { enabled } = DEFAULT_PAYMENT_SETTINGS;
  assert.deepEqual(arqueoMethods(enabled, { QR: 0 }), enabled);
  assert.deepEqual(arqueoMethods(enabled, { QR: 500 }), [...enabled, "QR"]);
  assert.deepEqual(arqueoMethods(["Efectivo"], { Débito: 0 }, { Débito: 0 }, { Débito: -20 }), ["Efectivo", "Débito"]);
});

test("compara con el período anterior y calcula porcentajes sin dividir por cero", () => {
  assert.equal(periodDays("2026-11-23", "2026-12-22"), 30);
  assert.equal(salesChange(112, 100, 30), "+12 % contra los 30 días anteriores");
  assert.equal(salesChange(92, 100, 1), "−8 % contra el día anterior");
  assert.equal(salesChange(50, 0, 7), "Sin ventas en el período anterior");
  assert.equal(shareOfSales(250, 1000), "25 % de lo vendido");
  assert.equal(shareOfSales(250, 0), "");
});

test("las fechas no se corren de día y el costo unitario nunca se lee como cero", () => {
  assert.equal(formatDay("2026-12-01"), "01/12/2026");
  assert.equal(argentinaToday(new Date("2026-12-22T02:00:00Z")), "2026-12-21");
  const plain = (value) => formatUnitCost(value).replace(/\s/g, " ");
  assert.equal(plain(8.4), "$ 8,40");
  assert.equal(plain(0.000001), "$ 0,000001");
  assert.equal(plain(0.0042), "$ 0,0042");
  assert.equal(plain(null), "—");
});

const results = {
  sold: 1100, previousSold: 0, shipping: 100, ingredientsCost: 300, losses: 50, expenses: 900, profit: -150,
  expensesByCategory: [{ category: "Alquiler", total: 900 }], soldWithoutCost: 400, lossesWithoutCost: 0, itemsWithoutCost: 0,
  stock: { opening: 0, purchased: 500, used: 300, lost: 50, adjusted: 0, closing: 150 },
  byProduct: [{ name: "Papas", quantity: 2, sold: 400, cost: 0, costComplete: false, profit: null, margin: null }],
};

test("la cuenta de la ganancia cierra, los envíos completan el total y lo que falta costo se avisa", () => {
  const rows = profitBreakdown(results);
  assert.equal(rows.at(-1)[0], "Pérdida");
  assert.equal(rows.slice(0, -1).reduce((sum, [, amount]) => sum + amount, 0), rows.at(-1)[1]);
  assert.deepEqual(productResults(results).map((r) => r.name), ["Papas", "Envíos"]);
  const [, , [, byProduct]] = resultsSheets(results, "2026-12-01", "2026-12-22");
  assert.equal(byProduct[0].Ganancia, "Sin costo cargado");
  assert.equal(byProduct[0].Vendido, 400);
});

test("los anulados quedan fuera de los totales pero figuran en el Excel", () => {
  const expenses = [
    { date: "2026-12-01", category: "Otros", amount: 0.1, voided: false },
    { date: "2026-12-02", category: "Otros", amount: 0.2, voided: false },
    { date: "2026-12-03", category: "Otros", amount: 99, voided: true },
  ];
  assert.equal(activeTotal(expenses, "amount"), 0.3);
  const [[, rows]] = costsSheets({ expenses, purchases: [], losses: [] });
  assert.deepEqual(rows.map((r) => r.Estado), ["Vigente", "Vigente", "Anulado"]);
});

test("«unidad» va en plural salvo con 1", () => {
  assert.equal(formatQuantity(180, "unidad"), "180 unidades");
  assert.equal(formatQuantity(1, "unidad"), "1 unidad");
  assert.equal(formatQuantity(0.5, "kg"), "0,5 kg");
});

test("convierte lo leído del comprobante a la unidad del ítem", () => {
  const q = (line, unit) => receiptQuantity(line, unit);
  assert.equal(q({ quantity: 2, pack: 60 }, "unidad"), 120);
  assert.equal(q({ quantity: 3, unit: "unidad" }, "unidad"), 3);
  assert.equal(q({ quantity: 1.5, unit: "kg" }, "g"), 1500);
  assert.equal(q({ quantity: 500, unit: "ml" }, "l"), 0.5);
  assert.equal(q({ quantity: 2, unit: "envase", pack: 12 }, "unidad"), 24);
  assert.equal(q({ quantity: 2, unit: "envase" }, "unidad"), null);
  assert.equal(q({ quantity: 2, pack: 12, content: 500, contentUnit: "ml" }, "l"), 12);
  assert.equal(q({ quantity: 2, unit: "envase", content: 5, contentUnit: "l" }, "ml"), 10000);
  assert.equal(q({ quantity: 2, content: 5, contentUnit: "l" }, "kg"), null);
  assert.equal(q({ quantity: 2 }, "kg"), null);
  assert.equal(q({ quantity: 2, unit: "kg" }, "l"), null);
  assert.equal(q({ quantity: 2, unit: "kg" }, "unidad"), null);
  assert.equal(q({ quantity: 2 }, "porción"), null);
  assert.equal(q({ quantity: null }, "unidad"), null);
  assert.equal(q({ quantity: 1234.5678, unit: "g" }, "kg"), 1.235);
});

test("explica la cuenta solo cuando hay pack o contenido", () => {
  assert.equal(receiptFormula({ quantity: 2, pack: 60 }, "unidad"), "2 × 60 = 120 unidades");
  assert.equal(receiptFormula({ quantity: 2, pack: 12, content: 500, contentUnit: "ml" }, "l"), "2 × 12 × 500 ml = 12 l");
  assert.equal(receiptFormula({ quantity: 2, unit: "kg" }, "g"), "");
  assert.equal(receiptFormula({ quantity: 2 }, "unidad"), "");
});

test("suma los renglones y compara con el total al centavo", () => {
  assert.deepEqual(receiptTotals(["0.1", "0.2"], "0.3"), { sum: 0.3, difference: 0 });
  assert.deepEqual(receiptTotals(["100", ""], "121"), { sum: 100, difference: -21 });
  assert.deepEqual(receiptTotals(["100"], ""), { sum: 100, difference: 0 });
});

test("dice qué falta en cada renglón y arma el pedido", () => {
  assert.deepEqual(receiptMissing({ variantId: "", quantity: "", amount: "" }), { variantId: "Falta el insumo", quantity: "Falta la cantidad", amount: "Falta el importe" });
  assert.deepEqual(receiptMissing({ variantId: "4", quantity: "2", amount: "10" }), {});
  assert.deepEqual(receiptPayload("clave-123", " Distribuidora ", "", [{ variantId: "4", quantity: "120", amount: "36000", text: "PAN X60" }, { variantId: "5", quantity: "1", amount: "2.5", text: "" }]), {
    requestKey: "clave-123", supplier: "Distribuidora", documentDate: null,
    lines: [{ variantId: 4, quantity: 120, total: 36000, text: "PAN X60" }, { variantId: 5, quantity: 1, total: 2.5, text: null }],
  });
});

test("registrar un comprobante repetido solo se pide al confirmarlo", () => {
  assert.equal("allowRepeated" in receiptPayload("clave-123", "", "", []), false);
  assert.equal("allowRepeated" in receiptPayload("clave-123", "", "", [], false), false);
  assert.equal(receiptPayload("clave-123", "", "", [], true).allowRepeated, true);
});

test("el contenido de una promo se muestra con las cantidades totales del renglón", () => {
  const combo = [{ name: "Doble cheddar", quantity: 2 }, { name: "Papas", quantity: 1 }];
  assert.deepEqual(comboContents({ quantity: 3, combo }), [{ name: "Doble cheddar", quantity: 6 }, { name: "Papas", quantity: 3 }]);
  assert.deepEqual(comboContents({ quantity: 2, combo: null }), []);
  assert.deepEqual(comboContents({ quantity: 2 }), []);
});
