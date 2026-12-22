import { useEffect, useState } from "react";
import { getCategories, getProducts } from "../../services/catalog";

export const variantLabel = (variant) => [variant.colorName, variant.sizeName].filter(Boolean).join(" · ") || variant.sku || "Único";

// Armado del pedido compartido por el Mostrador y «Agregar ronda» de Mesas.
export function useCatalog() {
  const [catalog, setCatalog] = useState({ products: [], categories: [], status: "loading" });
  useEffect(() => {
    let active = true;
    Promise.all([getProducts(), getCategories()])
      .then(([products, categories]) => { if (active) setCatalog({ products, categories, status: "ready" }); })
      .catch(() => { if (active) setCatalog((current) => ({ ...current, status: "error" })); });
    return () => { active = false; };
  }, []);
  return catalog;
}

export function useOrderLines(onAdd) {
  const [lines, setLines] = useState([]);
  const [picker, setPicker] = useState(null);
  const addVariant = (product, variant) => {
    setLines((current) => {
      const index = current.findIndex((line) => line.variantId === variant.id && !line.note);
      if (index >= 0) return current.map((line, i) => (i === index ? { ...line, quantity: line.quantity + 1 } : line));
      const label = product.variants.filter((v) => !v.isDisabled).length > 1 ? `${product.name} (${variantLabel(variant)})` : product.name;
      return [...current, { uid: crypto.randomUUID(), variantId: variant.id, name: label, price: Number(variant.price) || 0, quantity: 1, note: "" }];
    });
    setPicker(null); onAdd?.();
  };
  const pick = (product) => {
    const open = product.variants.filter((v) => !v.isDisabled);
    if (open.length === 1) addVariant(product, open[0]); else setPicker({ product, open });
  };
  const patchLine = (uid, patch) => setLines((current) => current.map((line) => (line.uid === uid ? { ...line, ...patch } : line)).filter((line) => line.quantity > 0));
  return { lines, setLines, picker, setPicker, addVariant, pick, patchLine };
}

export const detailsOf = (lines) => lines.map((line) => ({ productVariantId: line.variantId, quantity: line.quantity, note: line.note.trim() || undefined }));

