import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeWhatsAppNumber, propertyWhatsAppUrl, orderWhatsAppUrl, shouldUseWhatsAppWeb, argentineWhatsApp, readyWhatsAppUrl } from "./whatsapp.js";

test("WhatsApp accepts international formatting and rejects invalid destinations", () => {
  assert.equal(normalizeWhatsAppNumber("+54 9 (264) 123-4567"), "5492641234567");
  for (const value of ["", null, "02641234567", "abc5492641234567", "5492641234567?text=otro", "123", "1234567890123456"]) {
    assert.equal(normalizeWhatsAppNumber(value), null);
    assert.equal(propertyWhatsAppUrl(value, "Casa", "https://example.test/casa"), null);
  }
});

test("order notifications encode the customer and distinguish preparation from pickup", () => {
  const order = { id: 42, customerName: "Ana & José", customerPhone: "+54 9 (264) 123-4567", state: "Approved" };
  const taken = new URL(orderWhatsAppUrl(order, "taken", "Mi comercio & cocina", false));
  assert.equal(taken.pathname, "/5492641234567");
  assert.equal([...taken.searchParams].length, 1);
  assert.match(taken.searchParams.get("text"), /Ana & José[\s\S]*#42[\s\S]*en preparación/);
  assert.ok(taken.searchParams.get("text").includes("Somos Mi comercio & cocina."));
  assert.ok(taken.searchParams.get("text").includes("✅"));
  assert.match(new URL(orderWhatsAppUrl(order, "ready")).searchParams.get("text"), /listo.*retirar/);
  for (const state of ["Cancelled", "Delivered"]) assert.equal(orderWhatsAppUrl({ ...order, state }, "ready"), null);
  assert.equal(orderWhatsAppUrl({ ...order, customerPhone: "" }, "taken"), null);
  assert.equal(orderWhatsAppUrl({ ...order, customerPhone: "123" }, "taken"), null);
  assert.equal(orderWhatsAppUrl(order, "unknown"), null);
});

test("desktop messages bypass redirects and preserve the entire Unicode message", () => {
  const order = { id: 2, customerName: "Juan Díaz", customerPhone: "+54 9 264 1234567", state: "Approved" };
  for (const notification of ["taken", "ready"]) {
    const mobile = new URL(orderWhatsAppUrl(order, notification, "PuroHumo & Compañía", false));
    const desktop = new URL(orderWhatsAppUrl(order, notification, "PuroHumo & Compañía", true));
    assert.equal(desktop.origin, "https://web.whatsapp.com");
    assert.equal(desktop.pathname, "/send");
    assert.equal(desktop.searchParams.get("phone"), "5492641234567");
    assert.equal(desktop.searchParams.get("text"), mobile.searchParams.get("text"));
    assert.equal([...desktop.searchParams].length, 2);
    assert.ok(!desktop.searchParams.get("text").includes("\uFFFD"));
    assert.ok(desktop.searchParams.get("text").includes("👋"));
    assert.ok(desktop.searchParams.get("text").includes("🧾"));
    assert.ok(desktop.searchParams.get("text").includes("✅"));
  }
  assert.equal(new URL(orderWhatsAppUrl(order, "ready", "PuroHumo", true)).searchParams.get("text"),
    "¡Hola Juan Díaz! 👋\nSomos PuroHumo.\n\n🧾 Pedido #2\n🛍️ Tu pedido ya está listo y te espera para retirar. ✅\n¡Gracias por elegirnos! 🙌");
});

test("phones and tablets keep mobile links while computers use WhatsApp Web", () => {
  assert.equal(shouldUseWhatsAppWeb("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), true);
  assert.equal(shouldUseWhatsAppWeb("Mozilla/5.0 (Macintosh; Intel Mac OS X)"), true);
  assert.equal(shouldUseWhatsAppWeb("Mozilla/5.0 (Linux; Android 14)"), false);
  assert.equal(shouldUseWhatsAppWeb("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), false);
  assert.equal(shouldUseWhatsAppWeb("Mozilla/5.0 (Macintosh; Intel Mac OS X)", 5), false);
});

test("property message preserves title and canonical link as a single encoded parameter", () => {
  const title = 'Casa & jardín #1';
  const link = 'https://example.test/crear/product/casa?publication=1';
  const url = new URL(propertyWhatsAppUrl('+54 9 264 1234567', title, link));
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.pathname, '/5492641234567');
  assert.equal([...url.searchParams].length, 1);
  assert.ok(url.searchParams.get('text').includes(title));
  assert.ok(url.searchParams.get('text').endsWith(link));
});

test("los teléfonos argentinos se llevan a 549 + 10 dígitos, y ante la duda no se abre", () => {
  for (const value of ["11 5555-0000", "011 15 5555-0000", "+54 9 11 5555-0000", "54 11 5555 0000", "(011) 5555.0000"]) {
    assert.equal(argentineWhatsApp(value), "5491155550000", value);
  }
  assert.equal(argentineWhatsApp("0264 15 412-3456"), "5492644123456");
  assert.equal(argentineWhatsApp("+1 (555) 123-4567"), "15551234567");
  for (const value of ["", null, "5555-0000", "15 5555-0000", "11 5555 0000 int 2", "11+55550000", "0264 16 412-3456"]) {
    assert.equal(argentineWhatsApp(value), null, String(value));
  }
});

test("el aviso de pedido listo no lleva nombre ni número de pedido", () => {
  const order = { id: 87, customerName: "Ana", customerPhone: "11 5555-0000", channel: 2 };
  const pickup = new URL(readyWhatsAppUrl(order, false));
  assert.equal(pickup.origin + pickup.pathname, "https://wa.me/5491155550000");
  assert.equal(pickup.searchParams.get("text"), "¡Hola! Tu pedido ya está listo. Podés pasar a retirarlo.");
  const delivery = new URL(readyWhatsAppUrl({ ...order, channel: 3 }, true));
  assert.equal(delivery.origin + delivery.pathname, "https://web.whatsapp.com/send");
  assert.equal(delivery.searchParams.get("phone"), "5491155550000");
  assert.equal(delivery.searchParams.get("text"), "¡Hola! Tu pedido ya está listo y va en camino a tu domicilio.");
  assert.equal(readyWhatsAppUrl({ ...order, customerPhone: "123" }), null);
});
