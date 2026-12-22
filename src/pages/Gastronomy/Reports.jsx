import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { channelLabel, getSalesReport } from "../../services/gastronomy";
import { formatPrice } from "../../utils/format";

const day = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const startOfWeek = () => { const d = new Date(); d.setDate(d.getDate() - 6); return day(d); };

export default function Reports() {
  const [from, setFrom] = useState(startOfWeek);
  const [to, setTo] = useState(() => day(new Date()));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = async (event) => {
    event?.preventDefault();
    const start = new Date(`${from}T00:00:00`), end = new Date(`${to}T23:59:59.999`);
    if (!from || !to || start > end) { setError("Elegí un rango de fechas válido."); return; }
    if ((end - start) / 86400000 > 366) { setError("El rango máximo es de 366 días."); return; }
    setLoading(true); setError("");
    try { setReport(await getSalesReport(from, to)); }
    catch (cause) { setError(cause.message || "No se pudo generar el reporte."); }
    finally { setLoading(false); }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps -- carga inicial de la última semana, una sola vez
  useEffect(() => { load(); }, []);

  const exportExcel = () => {
    const book = XLSX.utils.book_new();
    const sheet = (name, rows) => XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), name);
    sheet("Resumen", [{ Desde: from, Hasta: to, Pedidos: report.ordersCount, Total: report.total, "Ticket promedio": report.averageTicket }]);
    sheet("Por producto", report.byProduct.map((r) => ({ Producto: r.name, Cantidad: r.quantity, Total: r.total })));
    sheet("Por medio de pago", report.byPaymentMethod.map((r) => ({ Medio: r.method, Total: r.total })));
    sheet("Por canal", report.byChannel.map((r) => ({ Canal: channelLabel(r.channel), Pedidos: r.count, Total: r.total })));
    sheet("Por día", report.byDay.map((r) => ({ Fecha: String(r.date).slice(0, 10), Pedidos: r.count, Total: r.total })));
    XLSX.writeFile(book, `reporte-ventas-${from}_${to}.xlsx`);
  };

  const blocks = report && [
    ["Por producto", ["Producto", "Cantidad", "Total"], report.byProduct.map((r) => [r.name, r.quantity, formatPrice(r.total)])],
    ["Por medio de pago", ["Medio", "Total"], report.byPaymentMethod.map((r) => [r.method, formatPrice(r.total)])],
    ["Por canal", ["Canal", "Pedidos", "Total"], report.byChannel.map((r) => [channelLabel(r.channel), r.count, formatPrice(r.total)])],
    ["Por día", ["Fecha", "Pedidos", "Total"], report.byDay.map((r) => [new Date(r.date).toLocaleDateString("es-AR", { timeZone: "UTC" }), r.count, formatPrice(r.total)])],
  ];

  return <div className="space-y-4">
    <h1 className="text-2xl font-bold">Reportes</h1>
    <form onSubmit={load} className="flex flex-wrap items-end gap-3">
      <label className="text-sm font-semibold">Desde<input type="date" className="inputRan gx-touch mt-1 block" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
      <label className="text-sm font-semibold">Hasta<input type="date" className="inputRan gx-touch mt-1 block" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
      <button className="gx-cta" disabled={loading}>{loading ? "Generando…" : "Ver reporte"}</button>
      {report && <button type="button" className="admin-secondary gx-touch px-4" onClick={exportExcel}>Exportar a Excel</button>}
    </form>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {report && (report.ordersCount === 0 ? <p>No hay ventas en ese rango.</p> : <>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[["Ventas", formatPrice(report.total)], ["Pedidos", report.ordersCount], ["Ticket promedio", formatPrice(report.averageTicket)]].map(([label, value]) => <div key={label} className="admin-glass rounded-2xl p-3"><dt className="text-sm text-slate-600">{label}</dt><dd className="text-xl font-bold">{value}</dd></div>)}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        {blocks.map(([title, head, rows]) => <section key={title} className="admin-glass overflow-x-auto rounded-2xl p-4" aria-label={title}>
          <h2 className="mb-2 text-lg font-bold">{title}</h2>
          <table className="w-full text-sm"><thead><tr className="text-left">{head.map((h) => <th key={h} scope="col" className="py-1">{h}</th>)}</tr></thead>
            <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className="py-1">{cell}</td>)}</tr>)}</tbody></table>
        </section>)}
      </div>
    </>)}
  </div>;
}
