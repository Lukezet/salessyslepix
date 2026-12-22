import { useState } from "react";
import { MAX_TABLES, numberedTables, saveTables } from "../../services/gastronomy";
import Modal from "./Modal";

// Lista editable: agregar, renombrar y quitar. El servidor rechaza quitar una mesa ocupada.
export default function TablesConfig({ tables, onSaved, onClose }) {
  const [rows, setRows] = useState(() => tables.map((table) => ({ key: table.id, id: table.id, name: table.name })));
  const [count, setCount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const add = (names) => setRows((current) => [...current, ...names.map((name) => ({ key: crypto.randomUUID(), name }))]);
  const rename = (key, name) => setRows((current) => current.map((row) => (row.key === key ? { ...row, name } : row)));
  const save = async (event) => {
    event.preventDefault();
    const names = rows.map((row) => row.name.trim().toLowerCase());
    if (names.some((name) => !name)) return setError("Cada mesa necesita un nombre.");
    if (new Set(names).size !== names.length) return setError("Los nombres no se pueden repetir.");
    if (rows.length > MAX_TABLES) return setError(`Podés cargar hasta ${MAX_TABLES} mesas.`);
    setBusy(true); setError("");
    try { await saveTables(rows.map((row) => ({ id: row.id, name: row.name.trim() }))); await onSaved(); onClose(); }
    catch (cause) { setError(cause.message || "No se pudieron guardar las mesas."); setBusy(false); }
  };
  return <Modal title="Configurar mesas" onClose={busy ? () => {} : onClose}>
    <form onSubmit={save} className="space-y-3">
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-semibold">Crear mesas de 1 a
          <input type="number" min="1" max={MAX_TABLES} inputMode="numeric" className="inputRan gx-touch mt-1 w-full" value={count} onChange={(e) => setCount(e.target.value)} /></label>
        <button type="button" className="admin-secondary gx-touch px-3" onClick={() => { add(numberedTables(rows.map((row) => row.name), count)); setCount(""); }}>Crear</button>
      </div>
      {rows.length === 0 ? <p className="text-sm text-slate-600">Todavía no hay mesas.</p> : <ul className="space-y-2">
        {rows.map((row, index) => <li key={row.key} className="flex items-center gap-2">
          <input className="inputRan gx-touch min-w-0 flex-1" aria-label={`Nombre de la mesa ${index + 1}`} maxLength={40} value={row.name} onChange={(e) => rename(row.key, e.target.value)} />
          <button type="button" className="admin-secondary gx-touch px-3" aria-label={`Quitar ${row.name || `mesa ${index + 1}`}`} onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}>Quitar</button>
        </li>)}
      </ul>}
      <button type="button" className="admin-secondary gx-touch w-full" onClick={() => add([""])}>Agregar mesa</button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="gx-cta w-full" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
    </form>
  </Modal>;
}
