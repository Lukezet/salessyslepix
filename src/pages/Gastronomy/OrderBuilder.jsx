import { useMemo, useState } from "react";
import { formatPrice } from "../../utils/format";
import Modal from "./Modal";
import { variantLabel } from "./useOrderBuilder";

const plain = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function ProductBrowser({ catalog, builder }) {
  const { products, categories } = catalog;
  const { picker, setPicker, addVariant, pick } = builder;
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const q = plain(query);
    return products.filter((product) => {
      if (!product.variants?.some((v) => !v.isDisabled)) return false;
      if (category !== "all" && String(product.categoryId) !== String(category)) return false;
      return !q || plain(product.name).includes(q) || product.variants.some((v) => plain(v.sku).includes(q));
    });
  }, [products, category, query]);
  const usedCategories = categories.filter((c) => products.some((p) => p.categoryId === c.id));
  return <div className="space-y-3">
    <label className="block text-sm font-semibold">Buscar producto o código<input type="search" className="inputRan gx-touch mt-1 w-full" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Categorías">
      <button type="button" className="gx-chip" aria-pressed={category === "all"} onClick={() => setCategory("all")}>Todos</button>
      {usedCategories.map((c) => <button key={c.id} type="button" className="gx-chip" aria-pressed={String(category) === String(c.id)} onClick={() => setCategory(c.id)}>{c.name}</button>)}
    </div>
    {visible.length === 0 ? <p className="text-slate-600">No hay productos para mostrar.</p> : <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
      {visible.map((product) => <li key={product.id}><button type="button" className="gx-product w-full" onClick={() => pick(product)}>
        <span className="block font-semibold">{product.name}</span><span className="block text-sm text-slate-600">{formatPrice(product.price)}</span></button></li>)}
    </ul>}
    {picker && <Modal title={picker.product.name} onClose={() => setPicker(null)}><ul className="space-y-2">
      {picker.open.map((variant) => <li key={variant.id}><button type="button" className="gx-product w-full" onClick={() => addVariant(picker.product, variant)}>
        <span className="block font-semibold">{variantLabel(variant)}</span><span className="block text-sm text-slate-600">{formatPrice(variant.price)}</span></button></li>)}
    </ul></Modal>}
  </div>;
}

export function LineList({ lines, patchLine }) {
  if (!lines.length) return <p className="text-sm text-slate-600">Tocá un producto para agregarlo.</p>;
  return <ul className="space-y-2">
    {lines.map((line) => <li key={line.uid} className="rounded-xl border border-slate-300 p-2">
      <div className="flex items-center justify-between gap-2"><span className="min-w-0 break-words font-semibold">{line.name}</span><span className="shrink-0">{formatPrice(line.price * line.quantity)}</span></div>
      <div className="mt-1 flex items-center gap-1">
        <button type="button" className="admin-secondary gx-touch" aria-label={`Quitar uno de ${line.name}`} onClick={() => patchLine(line.uid, { quantity: line.quantity - 1 })}>−</button>
        <span className="w-8 text-center" aria-label={`Cantidad ${line.quantity}`}>{line.quantity}</span>
        <button type="button" className="admin-secondary gx-touch" aria-label={`Agregar uno de ${line.name}`} onClick={() => patchLine(line.uid, { quantity: line.quantity + 1 })}>+</button>
        <input className="inputRan gx-touch min-w-0 flex-1" aria-label={`Nota para ${line.name}`} placeholder="Nota (sin pepino…)" maxLength={200} value={line.note} onChange={(e) => patchLine(line.uid, { note: e.target.value })} />
      </div></li>)}
  </ul>;
}
