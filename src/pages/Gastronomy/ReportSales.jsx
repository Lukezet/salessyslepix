import { channelLabel } from "../../services/gastronomy";
import { formatPrice } from "../../utils/format";

export default function ReportSales({ data: report }) {
  if (report.ordersCount === 0) return <p>No hay ventas en ese rango.</p>;
  const blocks = [
    ["Por producto", ["Producto", "Cantidad", "Total"], report.byProduct.map((r) => [r.name, r.quantity, formatPrice(r.total)])],
    ["Por medio de pago", ["Medio", "Total"], report.byPaymentMethod.map((r) => [r.method, formatPrice(r.total)])],
    ["Por canal", ["Canal", "Pedidos", "Total"], report.byChannel.map((r) => [channelLabel(r.channel), r.count, formatPrice(r.total)])],
    ["Por día", ["Fecha", "Pedidos", "Total"], report.byDay.map((r) => [new Date(r.date).toLocaleDateString("es-AR", { timeZone: "UTC" }), r.count, formatPrice(r.total)])],
  ];
  return <>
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
  </>;
}
