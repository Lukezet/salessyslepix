import { missingCost, periodDays, productResults, profitBreakdown, salesChange, shareOfSales, signedPrice, stockFlow } from "../../services/gastronomy";
import { formatPrice } from "../../utils/format";

const HOW_TO_COST = "Para cargar el costo: registrá la compra en la solapa Gastos y revisá la receta del producto en Inventario.";

export default function ReportResults({ data, period }) {
  const loss = data.profit < 0;
  const cards = [
    ["Vendido", data.sold, salesChange(data.sold, data.previousSold, periodDays(period.from, period.to))],
    ["Costo de insumos", data.ingredientsCost, shareOfSales(data.ingredientsCost, data.sold)],
    ["Gastos del local", data.expenses, shareOfSales(data.expenses, data.sold)],
  ];
  const products = productResults(data);
  const figures = (row) => [
    ["Unidades", row.quantity ?? "—"],
    ["Vendido", formatPrice(row.sold)],
    ["Costo", row.cost === null || (!row.costComplete && !row.cost) ? "—" : formatPrice(row.cost)],
    ["Ganancia", !row.costComplete ? missingCost(row) : row.profit === null ? "—" : signedPrice(row.profit)],
    ["Margen", !row.costComplete || row.margin === null ? "—" : `${Number(row.margin).toLocaleString("es-AR")} %`],
  ];

  return <>
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(([label, value, note]) => <div key={label} className="admin-glass rounded-2xl p-3">
        <dt className="text-sm text-slate-600">{label}</dt><dd className="text-xl font-bold">{formatPrice(value)}</dd>
        {note && <dd className="text-sm text-slate-600">{note}</dd>}
      </div>)}
      <div className={`admin-glass rounded-2xl p-3 ${loss ? "text-red-700" : ""}`}>
        <dt className="text-sm">{loss ? "Pérdida" : "Ganancia"}</dt><dd className="text-xl font-bold">{formatPrice(data.profit)}</dd>
        {data.sold > 0 && <dd className="text-sm">{shareOfSales(data.profit, data.sold)}</dd>}
        {data.soldWithoutCost > 0 && <dd className="mt-2 rounded-xl border border-amber-400 bg-amber-50 p-2 text-sm text-amber-900">
          <strong>Ganancia incompleta:</strong> hay {formatPrice(data.soldWithoutCost)} vendidos sin costo cargado, así que la ganancia real es menor. {HOW_TO_COST}
        </dd>}
      </div>
    </dl>
    {data.lossesWithoutCost > 0 && <p className="text-sm text-amber-900">Pérdidas sin costo cargado en el período: {data.lossesWithoutCost}. No están restadas de la ganancia.</p>}
    {data.itemsWithoutCost > 0 && <p className="text-sm text-amber-900">Ítems con existencia hoy y sin costo cargado: {data.itemsWithoutCost}. No suman en la plata en insumos.</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      <Amounts title="Cómo se llega a la ganancia" rows={profitBreakdown(data)}>
        <p className="text-sm text-slate-600">Las compras de insumos no se restan acá: ya se descuentan a medida que se usan.</p>
      </Amounts>
      <Amounts title="Plata en insumos" rows={stockFlow(data.stock)} />
    </div>
    <section className="admin-glass space-y-2 rounded-2xl p-4" aria-label="Ganancia por producto">
      <h2 className="text-lg font-bold">Ganancia por producto</h2>
      {products.length === 0 ? <p className="text-sm text-slate-600">No hay ventas en ese rango.</p> : <>
        <p className="text-sm text-slate-600">Lo vendido ya tiene los descuentos aplicados.</p>
        <ul className="divide-y divide-slate-300 text-sm md:hidden">
          {products.map((row, i) => <li key={i} className="py-2">
            <h3 className="font-bold break-words">{row.name}</h3>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1">{figures(row).map(([label, value]) => <div key={label}><dt className="text-slate-600">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>)}</dl>
          </li>)}
        </ul>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead><tr className="text-left"><th scope="col" className="py-1">Producto</th>{["Unidades", "Vendido", "Costo", "Ganancia", "Margen"].map((h) => <th key={h} scope="col" className="py-1 text-right">{h}</th>)}</tr></thead>
            <tbody>{products.map((row, i) => <tr key={i}>
              <th scope="row" className="py-1 text-left font-normal">{row.name}</th>
              {figures(row).map(([label, value]) => <td key={label} className="py-1 pl-3 text-right">{value}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </>}
    </section>
  </>;
}

// La última fila es el resultado de las anteriores.
function Amounts({ title, rows, children }) {
  return <section className="admin-glass space-y-2 rounded-2xl p-4" aria-label={title}>
    <h2 className="text-lg font-bold">{title}</h2>
    <dl className="text-sm">{rows.map(([label, amount], i) => <div key={i} className={`flex justify-between gap-3 py-1 ${i === rows.length - 1 ? "border-t border-slate-900 text-base font-bold" : ""} ${i === rows.length - 1 && amount < 0 ? "text-red-700" : ""}`}>
      <dt>{label}</dt><dd className="shrink-0 text-right">{signedPrice(amount)}</dd>
    </div>)}</dl>
    {children}
  </section>;
}
