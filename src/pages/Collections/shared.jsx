/* eslint-disable react-refresh/only-export-components */
import { useCallback, useEffect, useState } from "react";

// Carga `loader` al cambiar `key`; descarta respuestas viejas.
export function useLoad(loader, key = "") {
  const [state, setState] = useState({ loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    setState((current) => ({ ...current, loading: true, error: "" }));
    loader().then(
      (data) => { if (active) setState({ data, loading: false }); },
      (cause) => { if (active) setState({ error: cause.message || "No se pudieron cargar los datos.", loading: false }); },
    );
    return () => { active = false; };
    // `loader` cambia en cada render: la identidad de la consulta es `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const replace = useCallback((data) => setState({ data, loading: false }), []);
  return { ...state, reload, replace };
}

export function LoadState({ loading, error, reload, empty, children }) {
  if (error) return <div role="alert" className="space-y-2 text-red-700"><p>{error}</p><button type="button" className="admin-secondary gx-touch px-4" onClick={reload}>Reintentar</button></div>;
  if (loading) return <p role="status">Cargando…</p>;
  return empty ? <p className="admin-card rounded-2xl p-6 text-center text-slate-600">{empty}</p> : children;
}

export function Pager({ page, pageSize, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1) return null;
  return <nav aria-label="Paginación" className="flex items-center justify-center gap-3">
    <button type="button" className="admin-secondary gx-touch px-4" disabled={page <= 1} onClick={() => onChange(page - 1)}>Anterior</button>
    <span>Página {page} de {pages}</span>
    <button type="button" className="admin-secondary gx-touch px-4" disabled={page >= pages} onClick={() => onChange(page + 1)}>Siguiente</button>
  </nav>;
}

export function Field({ label, className = "", children }) {
  return <label className={`block text-sm font-semibold ${className}`}>{label}{children}</label>;
}

export const inputClass = "inputRan gx-touch mt-1 block w-full px-3";
