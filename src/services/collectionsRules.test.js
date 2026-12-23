import test from "node:test";
import assert from "node:assert/strict";
import { COLLECTIONS_TABS, collectionsOnly, agreedInterest, customerPayload, emptyCustomer, noticeBlock, noticeFailure, noticeSummary, settingsPayload, balanceToPrefill, buildLoanPayload, buildTerms, canQuote, collectionsLanding, emptyLoanForm, formatCustomerNumber, formatDay, loanFormFrom, percentToAmount } from "./collectionsRules.js";

const form = {
  ...emptyLoanForm(undefined, "2026-12-22"),
  principal: "100000", installments: "4", ratePercent: "10", ratePeriod: "monthly",
  formula: "monto*2", interestAmount: "5000", installmentAmount: "30000",
};

test("el número de cliente se muestra con cinco dígitos", () => {
  assert.equal(formatCustomerNumber(12), "#00012");
  assert.equal(formatCustomerNumber(123456), "#123456");
  assert.equal(formatCustomerNumber(null), "Sin número");
});

test("la fecha se muestra tal cual, sin corrimiento por UTC", () => {
  assert.equal(formatDay("2027-01-01"), "01/01/2027");
});

test("el interés en porcentaje se convierte a pesos con dos decimales", () => {
  assert.equal(percentToAmount("25000", "10"), 2500);
  assert.equal(percentToAmount("333.33", "1.5"), 5);
  assert.equal(percentToAmount("", "10"), 0);
});

test("se precarga lo que falta de la cuota", () => {
  assert.equal(balanceToPrefill(1234.5), "1234.5");
  assert.equal(balanceToPrefill(0.1 + 0.2), "0.3");
  assert.equal(balanceToPrefill(0), "");
});

test("cada modo envía sólo sus campos de interés", () => {
  const extras = (mode, over = {}) => {
    const terms = buildTerms({ ...form, interestMode: mode, ...over });
    return Object.fromEntries(["ratePercent", "ratePeriod", "formula", "interestAmount", "installmentAmount"]
      .filter((key) => key in terms).map((key) => [key, terms[key]]));
  };
  assert.deepEqual(extras("percentage"), { ratePercent: 10, ratePeriod: "monthly" });
  assert.deepEqual(extras("formula"), { formula: "monto*2", ratePercent: 10, ratePeriod: "monthly" });
  assert.deepEqual(extras("formula", { ratePercent: "" }), { formula: "monto*2" });
  assert.deepEqual(extras("interestAmount"), { interestAmount: 5000 });
  assert.deepEqual(extras("installmentAmount"), { installmentAmount: 30000 });
});

test("no se cotiza hasta tener los datos del modo", () => {
  assert.equal(canQuote(buildTerms(form)), true);
  assert.equal(canQuote(buildTerms({ ...form, principal: "" })), false);
  assert.equal(canQuote(buildTerms({ ...form, ratePercent: "" })), false);
  assert.equal(canQuote(buildTerms({ ...form, ratePercent: "0" })), true);
  assert.equal(canQuote(buildTerms({ ...form, interestMode: "formula", formula: " " })), false);
});

test("el alta lleva un cliente existente o uno nuevo, nunca los dos", () => {
  const nuevo = buildLoanPayload({ ...form, customer: { number: "7", name: " Ana ", documentNumber: "", phone: "", address: "", email: "" } }, "k1");
  assert.deepEqual(nuevo.customer, { number: 7, name: "Ana", documentNumber: null, phone: null, address: null, email: null });
  assert.equal("customerId" in nuevo, false);
  assert.equal("firstDueDate" in nuevo, false);
  assert.equal(nuevo.requestKey, "k1");
  const existente = buildLoanPayload({ ...form, customerId: 3 }, "k2");
  assert.equal(existente.customerId, 3);
  assert.equal("customer" in existente, false);
});

test("duplicar trae cliente, garante y condiciones, sin monto ni fechas viejas", () => {
  const detail = {
    customer: { id: 3, number: 7, name: "Ana" }, principal: 1000, startDate: "2026-01-31", frequency: "weekly", installments: 2,
    interestMode: "interestAmount", guarantorName: "Luis", total: 1200,
    schedule: [{ dueDate: "2026-02-07", amount: 600 }, { dueDate: "2026-02-14", amount: 600 }],
  };
  const copy = loanFormFrom(detail, { duplicate: true, today: "2026-12-22" });
  assert.deepEqual([copy.customerId, copy.guarantorName, copy.principal, copy.startDate, copy.firstDueDate], [3, "Luis", "", "2026-12-22", ""]);
  assert.equal(copy.interestAmount, "200");
  const edit = loanFormFrom(detail, { today: "2026-12-22" });
  assert.deepEqual([edit.principal, edit.startDate, edit.firstDueDate], ["1000", "2026-01-31", "2026-02-07"]);
});

test("el interés pactado se describe según el modo", () => {
  const terms = (over) => agreedInterest(over).replace(/\u00a0/g, " ");
  assert.equal(terms({ interestMode: "percentage", ratePercent: 10, ratePeriod: "monthly" }), "10 % mensual");
  assert.equal(terms({ interestMode: "percentage", ratePercent: 2.5, ratePeriod: "once" }), "2,5 % por única vez");
  assert.equal(terms({ interestMode: "formula", formula: "monto*2", ratePercent: null }), "fórmula: monto*2");
  assert.equal(terms({ interestMode: "formula", formula: "monto*(1+tasa)", ratePercent: 0, ratePeriod: "once" }), "fórmula: monto*(1+tasa)");
  assert.equal(terms({ interestMode: "formula", formula: "monto*(1+tasa)", ratePercent: 8, ratePeriod: "weekly" }), "fórmula: monto*(1+tasa) · tasa 8 % semanal");
  assert.equal(terms({ interestMode: "interestAmount", interestAmount: 5000 }), "interés de $ 5.000,00");
  assert.equal(terms({ interestMode: "installmentAmount", installmentAmount: 1250.5 }), "cuotas de $ 1.250,50");
});

test("desde el inicio del portal sólo se manda a Cobranzas a quien corresponde", () => {
  const session = { isAuthenticated: true, empresaSlug: "Presta", roles: ["Admin"] };
  const tabs = [{ to: "/presta/cobranzas" }];
  const go = (over = {}) => collectionsLanding({ session, clientSlug: "presta", preview: false, features: {}, tabs, ...over });
  assert.equal(go(), "/presta/cobranzas");
  assert.equal(go({ session: { ...session, isAuthenticated: false } }), null);
  assert.equal(go({ session: { ...session, empresaSlug: "otra" } }), null);
  for (const empresaSlug of ["otra", null]) {
    const platform = { ...session, empresaSlug, roles: ["PlatformAdmin"] };
    assert.equal(go({ session: platform }), "/presta/cobranzas");
    for (const key of ["store", "realEstate", "vehicles"]) assert.equal(go({ session: platform, features: { [key]: true } }), null);
    assert.equal(go({ session: platform, preview: true }), null);
    assert.equal(go({ session: platform, tabs: [] }), null);
    assert.equal(go({ session: platform, clientSlug: undefined }), null);
    assert.equal(go({ session: { ...platform, isAuthenticated: false } }), null);
  }
  assert.equal(go({ preview: true }), null);
  assert.equal(go({ tabs: [] }), null, "módulo apagado o sin permiso");
  const collector = { ...session, roles: ["Collector"] };
  for (const key of ["store", "realEstate", "vehicles"]) {
    assert.equal(go({ features: { [key]: true } }), null);
    assert.equal(go({ features: { [key]: true }, session: collector }), "/presta/cobranzas");
    assert.equal(go({ features: { [key]: true }, session: { ...session, roles: ["Collector", "Cashier"] } }), null);
  }
});

test("el correo del cliente viaja al guardar y vacío es null", () => {
  assert.equal(emptyCustomer().email, "");
  assert.equal(customerPayload({ ...emptyCustomer(), name: "Ana", email: " ana@x.com " }).email, "ana@x.com");
  assert.equal(customerPayload({ ...emptyCustomer(), name: "Ana", email: "  " }).email, null);
});

test("el historial describe cada aviso", () => {
  const notice = { kind: "overdue", status: "sent", email: "ana@x.com", amount: 1250.5, sentOn: "2026-12-22", automatic: true };
  const summary = (over) => noticeSummary({ ...notice, ...over }).replace(/\u00a0/g, " ");
  assert.equal(summary(), "Intimación de pago · 22/12/2026 · ana@x.com · $ 1.250,50 · Enviado · automático");
  assert.equal(summary({ kind: "upcoming", status: "failed", automatic: false }), "Por vencer · 22/12/2026 · ana@x.com · $ 1.250,50 · No se pudo enviar · manual");
});

test("sólo se puede enviar un aviso con correo y saldo", () => {
  const loan = { customer: { email: "ana@x.com" }, pending: 100 };
  assert.equal(noticeBlock(loan), "");
  assert.match(noticeBlock({ ...loan, customer: {} }), /correo/);
  assert.match(noticeBlock({ ...loan, pending: 0 }), /saldo/);
});

test("un aviso que quedó fallido se informa aunque el servidor responda bien", () => {
  assert.match(noticeFailure({ notices: [{ status: "failed" }, { status: "sent" }] }), /no se pudo enviar/i);
  assert.equal(noticeFailure({ notices: [{ status: "sent" }, { status: "failed" }] }), "");
});

test("la configuración envía números y la pestaña Avisos es de quien administra", () => {
  assert.deepEqual(settingsPayload({ remindersEnabled: true, daysBefore: "0", overdueEveryDays: "7", mailConfigured: false }),
    { remindersEnabled: true, daysBefore: 0, overdueEveryDays: 7 });
  assert.equal(COLLECTIONS_TABS.find((tab) => tab.key === "avisos").permission, "collections.manage");
});

test("sólo es una empresa de cobranzas si no hay ningún otro módulo y el usuario la puede usar", () => {
  const only = (over = {}) => collectionsOnly({ features: {}, gastronomy: false, tabs: [{}], ...over });
  assert.equal(only(), true);
  for (const key of ["store", "realEstate", "vehicles"]) {
    assert.equal(only({ features: { [key]: true } }), false);
    assert.equal(only({ features: { [key]: true }, gastronomy: null, tabs: [] }), false, "no hace falta esperar");
  }
  assert.equal(only({ gastronomy: true }), false);
  assert.equal(only({ tabs: [] }), false, "módulo apagado o sin permiso");
  assert.equal(only({ gastronomy: null, tabs: [] }), null, "todavía cargando");
});

test("el orden del menú de Cobranzas para quien administra y para el Cobrador", () => {
  const labels = (...permissions) => COLLECTIONS_TABS.filter((tab) => permissions.includes(tab.permission)).map((tab) => tab.label);
  assert.deepEqual(labels("collections.collect", "collections.manage"), ["Inicio", "Nuevo préstamo", "Cobrar hoy", "Clientes", "Préstamos", "Avisos"]);
  assert.deepEqual(labels("collections.collect"), ["Cobrar hoy", "Clientes", "Préstamos"]);
});
