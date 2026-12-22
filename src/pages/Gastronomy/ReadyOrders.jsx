import { useCallback, useEffect, useState } from "react";
import { channelCode, channelLabel, getReadyOrders, markOrderNotified } from "../../services/gastronomy";
import { readyWhatsAppUrl } from "../../services/whatsapp";
import { parseUtc } from "../../utils/formatDateTime";

const REFRESH_MS = 5000;
const hourOf = (iso) => new Date(parseUtc(iso)).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export default function ReadyOrders() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");

  // Si el refresco falla se conserva lo que ya se veía.
  const load = useCallback(() => getReadyOrders().then(setOrders).catch(() => {}), []);
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  // No se frena el enlace: WhatsApp se abre aunque falle el registro.
  const notify = async (id) => {
    setError("");
    try { await markOrderNotified(id); await load(); }
    catch { setError(`No se pudo registrar el aviso del pedido #${id}.`); }
  };

  if (!orders.length) return null;
  const rows = orders.map((order) => ({ ...order, url: readyWhatsAppUrl(order) }));
  const toNotify = rows.filter((order) => order.url && !order.notifiedAt).length;
  const title = toNotify ? `Listos para avisar (${toNotify})` : "Listos para entregar";

  return <section aria-label="Pedidos listos" className="admin-card rounded-2xl border-2 border-slate-900 p-3">
    <h2 className="font-bold">{title}</h2>
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    <ul className="mt-2 space-y-2">
      {rows.map((order) => {
        const link = (text, label) => <a className="admin-secondary gx-touch px-3" href={order.url} target="_blank" rel="noopener noreferrer" aria-label={`${label}, pedido ${order.id}`} onClick={() => notify(order.id)}>{text}</a>;
        const action = channelCode(order.channel) === 3 ? "Avisar que va en camino" : "Avisar que está listo";
        return <li key={order.id} className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 break-words">#{order.id} · {channelLabel(order.channel)}{order.customerName && order.customerName !== "Mostrador" && ` · ${order.customerName}`}</span>
          {!order.url ? <span className="text-sm text-slate-600">Sin WhatsApp válido</span>
            : order.notifiedAt ? <span className="flex flex-wrap items-center gap-2"><span className="text-sm text-slate-600">Avisado {hourOf(order.notifiedAt)}</span>{link("Avisar de nuevo", "Avisar de nuevo")}</span>
            : link(action, action)}
        </li>;
      })}
    </ul>
  </section>;
}
