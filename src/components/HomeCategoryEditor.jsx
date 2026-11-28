import { useEffect, useRef, useState } from "react";
import { saveHomeCategories, uploadProductImage } from "../services/catalog";
import { displayMedia } from "../services/displayMedia";

export default function HomeCategoryEditor({ categories, onCancel, onSaved }) {
  const [rows, setRows] = useState(() => categories.map(c => ({ ...c, file: null, preview: null })));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const previews = useRef(new Set());
  useEffect(() => { const urls = previews.current; return () => { urls.forEach(url => URL.revokeObjectURL(url)); }; }, []);
  const update = (id, patch) => setRows(current => current.map(row => row.id === id ? { ...row, ...patch } : row));
  const move = (index, direction) => setRows(current => {
    const target = index + direction;
    if (target < 0 || target >= current.length) return current;
    const next = [...current]; [next[index], next[target]] = [next[target], next[index]]; return next;
  });
  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const categories = await Promise.all(rows.map(async row => ({
        id: row.id, name: row.name.trim(), description: row.description?.trim() || null,
        image: row.file ? (await uploadProductImage(row.file)).url : row.image,
      })));
      await saveHomeCategories(categories);
      await onSaved();
    } catch (cause) { setError(cause.message || "No se pudieron guardar los cambios."); }
    finally { setSaving(false); }
  };
  return <form onSubmit={save} className="space-y-4">
    <p>Modificá las categorías y usá las flechas para elegir el orden en que aparecen.</p>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {rows.map((row, index) => <article key={row.id} className="rounded-xl border border-current/20 p-4 space-y-3">
        <div className="h-36 overflow-hidden rounded-lg bg-neutral-200">{(row.preview || row.image) && <img className="h-full w-full object-cover" src={row.preview || displayMedia(row.image)} alt={`Imagen de ${row.name}`} />}</div>
        <label className="block text-sm font-semibold">Cambiar imagen<input disabled={saving} type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={event => {
          const file = event.target.files?.[0]; if (file) { const preview = URL.createObjectURL(file); previews.current.add(preview); update(row.id, { file, preview }); }
        }} /></label>
        {(row.image || row.preview) && <button type="button" disabled={saving} className="text-sm underline" onClick={() => update(row.id, { image: null, file: null, preview: null })}>Quitar imagen</button>}
        <label className="block text-sm font-semibold">Nombre<input required maxLength={200} disabled={saving} value={row.name} onChange={event => update(row.id, { name: event.target.value })} className="mt-1 w-full rounded border border-neutral-400 bg-white p-2 text-black" /></label>
        <label className="block text-sm font-semibold">Descripción<textarea maxLength={300} disabled={saving} value={row.description ?? ""} onChange={event => update(row.id, { description: event.target.value })} className="mt-1 w-full rounded border border-neutral-400 bg-white p-2 text-black" rows={2} /></label>
        <div className="flex gap-2"><button type="button" disabled={saving || index === 0} onClick={() => move(index, -1)} className="rounded border px-3 py-2 disabled:opacity-40" aria-label={`Mover ${row.name} antes`}>← Antes</button><button type="button" disabled={saving || index === rows.length - 1} onClick={() => move(index, 1)} className="rounded border px-3 py-2 disabled:opacity-40" aria-label={`Mover ${row.name} después`}>Después →</button></div>
      </article>)}
    </div>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <div className="flex flex-wrap gap-3"><button type="submit" disabled={saving} className="btn-custom rounded-lg px-4 py-2">{saving ? "Guardando…" : "Guardar cambios"}</button><button type="button" disabled={saving} onClick={onCancel} className="rounded-lg border px-4 py-2">Cancelar</button></div>
  </form>;
}
