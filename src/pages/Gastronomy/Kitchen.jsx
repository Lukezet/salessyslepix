import { useCallback, useEffect, useRef, useState } from "react";
import { channelLabel, getKitchen, kitchenCode, payOrder, setKitchenState } from "../../services/gastronomy";
import { formatPrice } from "../../utils/format";
import PaymentModal from "./PaymentModal";

const COLUMNS = [
  { state: 1, title: "Nuevos", action: "Empezar", next: 2 },
  { state: 2, title: "Preparando", action: "Listo", next: 3 },
  { state: 3, title: "Listos", action: "Entregado", next: 4 },
];
const REFRESH_MS = 5000;

function beep(context) {
  try {
    const osc = context.createOscillator();
    osc.frequency.value = 880;
    osc.connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + 0.18);
  } catch { /* El navegador puede bloquear el audio: el tablero sigue igual. */ }
}

export default function Kitchen() {
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const [sound, setSound] = useState(false);
  const [charging, setCharging] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const seen = useRef(null);
  const audio = useRef(null);
  const soundOn = useRef(false);

  const load = useCallback(async () => {
    try {
      const rows = await getKitchen();
      const ids = new Set(rows.map((row) => row.id));
      if (seen.current && soundOn.current && audio.current && rows.some((row) => !seen.current.has(row.id))) beep(audio.current);
      seen.current = ids;
      setOrders(rows); setNow(Date.now()); setStatus("ready"); setError("");
    } catch (cause) {
      setError(cause.message || "No se pudo actualizar la cocina.");
      setStatus((current) => (current === "loading" ? "error" : current));
    }
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const toggleSound = (on) => {
    soundOn.current = on; setSound(on);
    // El audio sólo se habilita tras un gesto del usuario: este clic lo es.
    try { if (on) { audio.current ??= new (window.AudioContext || window.webkitAudioContext)(); audio.current.resume?.(); beep(audio.current); } } catch { /* sin audio */ }
  };
  const advance = async (order, next) => {
    setBusyId(order.id); setError("");
    try { await setKitchenState(order.id, next); await load(); }
    catch (cause) { setError(cause.message || "No se pudo actualizar el pedido."); }
    finally { setBusyId(null); }
  };
  const collect = async ({ payments }) => { await payOrder(charging.id, payments); await load(); };

  if (status === "loading") return <p role="status">Cargando cocina…</p>;
  if (status === "error") return <p role="alert">{error} <button type="button" className="underline" onClick={load}>Reintentar</button></p>;

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Cocina</h1>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={sound} onChange={(e) => toggleSound(e.target.checked)} />Aviso sonoro al llegar un pedido</label>
    </div>
    {error && <p role="alert" className="rounded-xl border border-red-400 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <div className="grid gap-4 lg:grid-cols-3">
      {COLUMNS.map((column) => {
        const rows = orders.filter((order) => kitchenCode(order.kitchenState) === column.state);
        return <section key={column.state} aria-label={column.title} className="space-y-2">
          <h2 className="font-bold">{column.title} <span className="admin-chip">{rows.length}</span></h2>
          {rows.length === 0 && <p className="text-sm text-slate-600">Sin pedidos.</p>}
          {rows.map((order) => {
            const minutes = Math.max(0, Math.round((now - Date.parse(order.createdAt)) / 60000));
            const due = Math.max(0, (order.total ?? 0) - (order.paid ?? 0));
            return <article key={order.id} className="admin-card space-y-2 rounded-2xl border-2 border-slate-900 p-3">
              <div className="flex items-baseline justify-between gap-2"><strong>#{order.id}</strong><span className="text-sm text-slate-600">hace {minutes} min · {channelLabel(order.channel)}</span></div>
              {(order.customerName || order.customerAddress) && <p className="text-sm">{[order.customerName, order.customerAddress].filter(Boolean).join(" · ")}</p>}
              <ul>{(order.details ?? []).map((line, index) => <li key={index}>{line.quantity}× {line.name}{line.note && <em className="block text-sm text-slate-600">→ {line.note}</em>}</li>)}</ul>
              {order.notes && <p className="text-sm text-slate-600">{order.notes}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="gx-cta" disabled={busyId === order.id} onClick={() => advance(order, column.next)}>{column.action}</button>
                {due > 0 && <button type="button" className="admin-secondary gx-touch px-3" onClick={() => setCharging({ id: order.id, due })}>Cobrar {formatPrice(due)}</button>}
                {due === 0 && <span className="admin-chip">Cobrado</span>}
              </div>
            </article>;
          })}
        </section>;
      })}
    </div>
    {charging && <PaymentModal title={`Cobrar pedido #${charging.id}`} total={charging.due} onConfirm={collect} onClose={() => setCharging(null)} />}
  </div>;
}
