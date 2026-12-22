import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import * as XLSX from "xlsx";
import { costsSheets, getCosts, getResultsReport, getSalesReport, resultsSheets, salesSheets } from "../../services/gastronomy";
import { hasPermission } from "../../services/permissions";
import { useAuth } from "../../store/auth";
import ReportCosts from "./ReportCosts";
import ReportResults from "./ReportResults";
import ReportSales from "./ReportSales";

const day = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const startOfWeek = () => { const d = new Date(); d.setDate(d.getDate() - 6); return day(d); };

const VIEWS = {
  ventas: { label: "Ventas", load: getSalesReport, sheets: salesSheets, file: "reporte-ventas", View: ReportSales },
  resultados: { label: "Resultados", load: getResultsReport, sheets: resultsSheets, file: "reporte-resultados", View: ReportResults },
  gastos: { label: "Gastos", load: getCosts, sheets: costsSheets, file: "reporte-gastos", View: ReportCosts },
};

export default function Reports() {
  const canCosts = useAuth((state) => hasPermission(state, "catalog.manage"));
  const [params] = useSearchParams();
  const tabs = Object.keys(VIEWS).filter((key) => key !== "gastos" || canCosts);
  const view = tabs.includes(params.get("vista")) ? params.get("vista") : "ventas";
  const [from, setFrom] = useState(startOfWeek);
  const [to, setTo] = useState(() => day(new Date()));
  const [period, setPeriod] = useState(() => ({ from, to }));
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState(null); // { view, period, data }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    VIEWS[view].load(period.from, period.to)
      .then((data) => { if (active) setLoaded({ view, period, data }); })
      .catch((cause) => { if (active) setError(cause.message || "No se pudo generar el reporte."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [view, period, version]);

  const submit = (event) => {
    event.preventDefault();
    const start = new Date(`${from}T00:00:00`), end = new Date(`${to}T23:59:59.999`);
    if (!from || !to || start > end) { setError("Elegí un rango de fechas válido."); return; }
    if ((end - start) / 86400000 > 366) { setError("El rango máximo es de 366 días."); return; }
    setPeriod({ from, to });
  };

  const current = loaded?.view === view ? loaded : null;
  const { View, sheets, file } = VIEWS[view];

  const exportExcel = () => {
    const book = XLSX.utils.book_new();
    for (const [name, rows] of sheets(current.data, current.period.from, current.period.to)) XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), name);
    XLSX.writeFile(book, `${file}-${current.period.from}_${current.period.to}.xlsx`);
  };

  return <div className="space-y-4">
    <h1 className="text-2xl font-bold">Reportes</h1>
    <nav aria-label="Vistas del reporte" className="flex flex-wrap gap-1 border-b border-slate-300">
      {tabs.map((key) => <Link key={key} to={{ search: key === "ventas" ? "" : `?vista=${key}` }} className="gx-tab" aria-current={key === view ? "page" : undefined}>{VIEWS[key].label}</Link>)}
    </nav>
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="text-sm font-semibold">Desde<input type="date" className="inputRan gx-touch mt-1 block" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
      <label className="text-sm font-semibold">Hasta<input type="date" className="inputRan gx-touch mt-1 block" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
      <button className="gx-cta" disabled={loading}>{loading ? "Generando…" : "Ver reporte"}</button>
      {current && <button type="button" className="admin-secondary gx-touch px-4" disabled={loading} onClick={exportExcel}>Exportar a Excel</button>}
    </form>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {current ? <View data={current.data} period={current.period} onChanged={() => setVersion((value) => value + 1)} />
      : loading && <p role="status">Cargando reporte…</p>}
  </div>;
}
