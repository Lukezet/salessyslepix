import { channelCode } from "./gastronomyRules.js";

export function normalizeWhatsAppNumber(value) {
  const number = String(value ?? "").trim().replace(/[\s().-]/g, "").replace(/^\+/, "");
  return /^[1-9][0-9]{7,14}$/.test(number) ? number : null;
}

export function articleWhatsAppUrl(number, title, articleUrl, kind = "artículo") {
  const phone = normalizeWhatsAppNumber(number);
  if (!phone) return null;
  const message = `Hola, quisiera consultar por el ${kind} "${title || "publicado"}". ¿Podrían darme más información?\n${articleUrl}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export const propertyWhatsAppUrl = (number, title, url) => articleWhatsAppUrl(number, title, url, "inmueble");

export function shouldUseWhatsAppWeb(userAgent = globalThis.navigator?.userAgent ?? "", maxTouchPoints = globalThis.navigator?.maxTouchPoints ?? 0) {
  const mobile = /Android|iPhone|iPad|iPod/i.test(userAgent)
    || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  return !mobile;
}

// Celular argentino como lo anotan en el mostrador → 549 + 10 dígitos. Ante la duda, null.
export function argentineWhatsApp(value) {
  const text = String(value ?? "").trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, "");
  if (text.startsWith("+") && !digits.startsWith("54")) return normalizeWhatsAppNumber(text);
  if (digits.startsWith("54")) digits = digits.slice(2).replace(/^9/, "");
  digits = digits.replace(/^0/, "");
  if (digits.length === 12) {
    // El "15" va después del código de área: 11, o de 3 o 4 dígitos que empiezan con 2 o 3.
    const at = [2, 3, 4].filter((n) => digits.slice(n, n + 2) === "15" && (n === 2 ? digits.startsWith("11") : /^[23]/.test(digits)));
    if (at.length !== 1) return null;
    digits = digits.slice(0, at[0]) + digits.slice(at[0] + 2);
  }
  // Sin código de área (p. ej. "15 5555-0000") también hay 10 dígitos: no sirve.
  return /^(11|[23]\d)/.test(digits) && digits.length === 10 ? `549${digits}` : null;
}

// On computers avoid the click-to-chat redirect/desktop-app handoff.
// Keep one UTF-8 encoding of the complete message, including joined emoji.
function chatUrl(phone, message, useWeb) {
  const text = encodeURIComponent(message);
  return useWeb
    ? `https://web.whatsapp.com/send?phone=${phone}&text=${text}`
    : `https://wa.me/${phone}?text=${text}`;
}

// Aviso de Gastronomía: sin nombre ni número de pedido.
export function readyWhatsAppUrl(order, useWeb = shouldUseWhatsAppWeb()) {
  const phone = argentineWhatsApp(order?.customerPhone);
  if (!phone) return null;
  return chatUrl(phone, channelCode(order.channel) === 3
    ? "¡Hola! Tu pedido ya está listo y va en camino a tu domicilio."
    : "¡Hola! Tu pedido ya está listo. Podés pasar a retirarlo.", useWeb);
}

export function orderWhatsAppUrl(order, notification, companyName = "", useWeb = shouldUseWhatsAppWeb()) {
  const phone = normalizeWhatsAppNumber(order?.customerPhone);
  if (!phone || order?.state === "Cancelled" || order?.state === "Delivered") return null;
  const messages = {
    taken: "✅ Tu pedido ha sido tomado y está en preparación. 👨‍🍳\n⏳ En breve te avisaremos cuando esté listo.",
    ready: "🛍️ Tu pedido ya está listo y te espera para retirar. ✅\n¡Gracias por elegirnos! 🙌",
  };
  if (!messages[notification]) return null;
  const greeting = order.customerName?.trim() ? `¡Hola ${order.customerName.trim()}! 👋` : "¡Hola! 👋";
  const company = companyName.trim() ? `\nSomos ${companyName.trim()}.` : "";
  return chatUrl(phone, `${greeting}${company}\n\n🧾 Pedido #${order.id}\n${messages[notification]}`, useWeb);
}
