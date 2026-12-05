
import { useEffect, useState } from "react";
import PublicationLocationDialog from "./PublicationLocationDialog";
import { getPublicationDrafts, publishPublication } from "../../services/publications";
export default function PublicationDrafts({ revision, onPublished }) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(null);
  const [located, setLocated] = useState([]);
  useEffect(() => {
    let active = true;
    getPublicationDrafts().then((rows) => { if (active) setItems(rows); })
      .catch(() => { if (active) setError("No se pudieron cargar tus borradores."); });
    return () => { active = false; };
  }, [revision]);
  const publish = async (id) => {
    if (busy !== null) return;
    setBusy(id); setError("");
    try {
      await publishPublication(id);
      setLocated((ids) => ids.filter((value) => value !== id));
      setItems((rows) => rows.filter((item) => item.id !== id));
      onPublished();
    } catch (reason) { setError(reason.response?.data?.error || "No se pudo publicar. El borrador sigue guardado."); }
    finally { setBusy(null); }
  };
  if (!items.length && !error) return null;
  return <section className="mb-5 rounded-xl border border-slate-300 p-4">
    <h2 className="font-semibold">Tus borradores</h2>
    <p className="mt-1 text-sm text-slate-600">Todavía no son visibles en el portal. Publicalos cuando estén listos.</p>
    <ul className="mt-3 space-y-2">{items.map((item) => <li key={item.id} className="flex items-center justify-between gap-3">
      <span>{item.title}{located.includes(item.id) && <span role="status" className="ml-2 text-sm text-green-700">Ubicación guardada</span>}</span>
      <span className="flex gap-2"><button type="button" disabled={busy !== null} onClick={() => setLocating(item)} className="rounded-lg border border-slate-300 px-3 py-2">Ubicar en el mapa</button><button type="button" disabled={busy !== null} onClick={() => publish(item.id)} className="btn-custom px-3 py-2">{busy === item.id ? "Publicando…" : "Publicar"}</button></span>
    </li>)}</ul>
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    {locating && <PublicationLocationDialog publication={locating} onClose={() => setLocating(null)}
      onSaved={(id) => { setLocated((ids) => [...ids, id]); setError(""); setLocating(null); }} />}
  </section>;
}
