import test from "node:test";
import assert from "node:assert/strict";
import { channelLabel, mergeRoundLines, minutesSince, numberedTables, tableDue, tableStateLabel, fudoUnit, orderTotals, parseFudoCustomers, parseFudoIngredients, parseFudoProducts, parseMoney, settlePayment } from "./gastronomyRules.js";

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
