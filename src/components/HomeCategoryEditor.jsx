import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, GripVertical, ImagePlus, Pencil } from "lucide-react";
import { saveHomeCategories, uploadProductImage } from "../services/catalog";
import { displayMedia } from "../services/displayMedia";

export default function HomeCategoryEditor({ categories, onCancel, onSaved }) {
  const [rows, setRows] = useState(() => categories.map(c => ({ ...c, file: null, preview: null })));
  const [editing, setEditing] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const previews = useRef(new Set());
  useEffect(() => { const urls = previews.current; return () => { urls.forEach(url => URL.revokeObjectURL(url)); }; }, []);
  const dirty = rows.some((row, i) => row.id !== categories[i]?.id || row.name !== categories.find(c => c.id === row.id)?.name || (row.description || "") !== (categories.find(c => c.id === row.id)?.description || "") || row.image !== categories.find(c => c.id === row.id)?.image || row.file);
  const update = (id, patch) => setRows(current => current.map(row => row.id === id ? { ...row, ...patch } : row));
  const move = (from, to) => setRows(current => {
    if (from < 0 || to < 0 || from >= current.length || to >= current.length || from === to) return current;
    const next = [...current]; next.splice(to, 0, next.splice(from, 1)[0]); return next;
  });
  const save = async event => {
    event.preventDefault();
    if (rows.some(row => !row.name.trim())) { setError("Ingresá un nombre para cada categoría."); return; }
    setSaving(true); setError(""); setEditing(null);
    try {
      const updated = await Promise.all(rows.map(async row => ({ id: row.id, name: row.name.trim(), description: row.description?.trim() || null, image: row.file ? (await uploadProductImage(row.file)).url : row.image })));
      await saveHomeCategories(updated);
      await onSaved();
    } catch (cause) { setError(cause.message || "No se pudieron guardar los cambios."); }
    finally { setSaving(false); }
  };
  return <form onSubmit={save} className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="opacity-75">Editá los textos o la imagen y arrastrá las tarjetas para cambiar el orden.</p>
      {!dirty && <button type="button" disabled={saving} onClick={onCancel} className="rounded-lg border border-current/25 px-4 py-2 hover:bg-black/5">Salir de edición</button>}
    </div>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {rows.map((row, index) => <article key={row.id} onDragOver={event => { if (dragging !== null) { event.preventDefault(); setOver(index); } }} onDrop={event => { event.preventDefault(); if (dragging !== null) move(dragging, index); setDragging(null); setOver(null); }} className={`group relative h-36 overflow-hidden rounded-xl bg-neutral-500 md:h-44 ${over === index && dragging !== index ? "ring-4 ring-sky-400" : ""} ${dragging === index ? "opacity-50" : ""}`}>
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: row.preview || displayMedia(row.image) ? `url("${row.preview || displayMedia(row.image)}")` : "none" }} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/20" />
        <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-1 bg-black/55 text-sm font-semibold text-white opacity-0 transition-opacity hover:opacity-100 focus-within:opacity-100 max-md:opacity-100 max-md:bg-black/20">
          <ImagePlus size={23} aria-hidden="true" />{row.image || row.preview ? "Cambiar imagen" : "Elegir una imagen"}
          <input type="file" accept="image/*" disabled={saving} className="sr-only" aria-label={`Cambiar imagen de ${row.name}`} onChange={event => { const file = event.target.files?.[0]; if (file) { const preview = URL.createObjectURL(file); previews.current.add(preview); update(row.id, { file, preview }); } event.target.value = ""; }} />
        </label>
        <div className="absolute right-2 top-2 z-10 flex gap-1 text-white">
          <button type="button" disabled={saving || index === 0} onClick={() => move(index, index - 1)} aria-label={`Mover ${row.name} antes`} className="rounded-md bg-black/60 p-1.5 hover:bg-black/85 disabled:opacity-35"><ArrowLeft size={16} /></button>
          <button type="button" draggable={!saving} onDragStart={event => { setDragging(index); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(row.id)); }} onDragEnd={() => { setDragging(null); setOver(null); }} aria-label={`Arrastrar ${row.name} para ordenar`} title="Arrastrar para ordenar" className="cursor-grab rounded-md bg-black/60 p-1.5 active:cursor-grabbing"><GripVertical size={16} /></button>
          <button type="button" disabled={saving || index === rows.length - 1} onClick={() => move(index, index + 1)} aria-label={`Mover ${row.name} después`} className="rounded-md bg-black/60 p-1.5 hover:bg-black/85 disabled:opacity-35"><ArrowRight size={16} /></button>
        </div>
        <div className="absolute bottom-0 left-0 right-0 z-10 space-y-1 p-3 text-white drop-shadow">
          {editing?.id === row.id && editing.field === "name" ? <input autoFocus required maxLength={200} aria-label={`Nombre de ${categories.find(c => c.id === row.id)?.name}`} value={row.name} onChange={event => update(row.id, { name: event.target.value })} onBlur={() => setEditing(null)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} className="w-full rounded border border-white/70 bg-black/80 px-2 py-1 font-medium text-white outline-none" /> : <button type="button" disabled={saving} onClick={() => setEditing({ id: row.id, field: "name" })} className="group/title flex max-w-full items-center gap-2 rounded text-left font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><span className="truncate">{row.name || "Nombre de categoría"}</span><Pencil size={14} className="shrink-0 opacity-0 transition group-hover/title:opacity-100 group-focus-visible/title:opacity-100 max-md:opacity-100" /></button>}
          {editing?.id === row.id && editing.field === "description" ? <input autoFocus maxLength={300} aria-label={`Descripción de ${row.name}`} value={row.description ?? ""} onChange={event => update(row.id, { description: event.target.value })} onBlur={() => setEditing(null)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} className="w-full rounded border border-white/70 bg-black/80 px-2 py-1 text-xs text-white outline-none" /> : <button type="button" disabled={saving} onClick={() => setEditing({ id: row.id, field: "description" })} className="group/description flex max-w-full items-center gap-2 rounded text-left text-xs text-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><span className="truncate">{row.description || "Añadir descripción"}</span><Pencil size={13} className="shrink-0 opacity-0 transition group-hover/description:opacity-100 group-focus-visible/description:opacity-100 max-md:opacity-100" /></button>}
        </div>
      </article>)}
    </div>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {dirty && <div className="flex flex-wrap items-center gap-3"><button type="submit" disabled={saving} className="btn-custom rounded-lg px-4 py-2">{saving ? "Guardando…" : "Guardar cambios"}</button><button type="button" disabled={saving} onClick={onCancel} className="rounded-lg border border-current/25 px-4 py-2 hover:bg-black/5">Cancelar</button><span className="text-sm opacity-70">Tenés cambios sin guardar</span></div>}
  </form>;
}
