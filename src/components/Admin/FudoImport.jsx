import { useRef, useState } from "react";
import { readWorkbook } from "../../services/readWorkbook";
import { createBrand, createCategory, createProduct, getCategories, getProducts, listBrands, setProductVariantDisabled } from "../../services/catalog";
import { createIngredientGroup, createMeasurementUnit, createSubproduct, getIngredientGroups, getInventory, getMeasurementUnits, inventoryError } from "../../services/inventory";
import { importCustomers, parseFudoCustomers, parseFudoIngredients, parseFudoProducts } from "../../services/gastronomy";
import { useGastronomyEnabled } from "../../store/tenantConfig";
import { slugify } from "../../lib/slugify";

const key = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const FILES = [["products", "Productos (productos-fudo.xlsx)"], ["ingredients", "Ingredientes (ingredientes-fudo.xlsx)"], ["customers", "Clientes (clientes-fudo.xlsx)"]];
const STEPS = ["1. Subir", "2. Revisar", "3. Confirmar"];

// Separa los registros nuevos de los que ya existen por nombre (o repetidos dentro del mismo archivo).
function split(items, existingNames) {
  const seen = new Set(existingNames), fresh = [], existing = [];
  for (const item of items) {
    const name = key(item.name);
    if (seen.has(name)) existing.push(item); else { seen.add(name); fresh.push(item); }
  }
  return { fresh, existing };
}

export default function FudoImport({ onImported }) {
  const enabled = useGastronomyEnabled(true); // Panel de gestión: siempre con sesión.
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [rows, setRows] = useState({});
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const lock = useRef(false);
  if (!enabled) return null;

  const reset = () => { setStep(0); setRows({}); setPlan(null); setError(""); setResult(null); };
  const pickFile = async (kind, file) => {
    setError("");
    try { const parsed = file ? await readWorkbook(file, "fudo") : undefined; setRows((current) => ({ ...current, [kind]: parsed })); }
    catch (cause) { setRows((current) => ({ ...current, [kind]: undefined })); setError(cause.message); }
  };

  const review = async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const [catalog, categories, inventory] = await Promise.all([rows.products ? getProducts() : [], getCategories(), rows.ingredients ? getInventory() : []]);
      const products = parseFudoProducts(rows.products ?? []);
      const ingredients = parseFudoIngredients(rows.ingredients ?? []);
      const customers = parseFudoCustomers(rows.customers ?? []);
      const productSplit = split(products.items, catalog.map((p) => key(p.name)));
      const ingredientSplit = split(ingredients.items, inventory.filter((p) => p.isSubproduct).map((p) => key(p.name)));
      const known = new Set(categories.map((c) => key(c.name)));
      const newCategories = [...new Set(productSplit.fresh.map((p) => p.category))].filter((name) => !known.has(key(name)));
      setPlan({
        products: { ...productSplit, problems: products.problems }, ingredients: { ...ingredientSplit, problems: ingredients.problems },
        customers: { fresh: customers.items, existing: [], problems: customers.problems, withoutPhone: customers.items.filter((c) => !c.phone).length },
        newCategories,
      });
      setStep(1);
    } catch (cause) { setError(inventoryError(cause)); }
    finally { lock.current = false; setBusy(false); }
  };

  const confirm = async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    const done = { products: 0, categories: 0, ingredients: 0, customers: 0, skippedCustomers: 0, failures: [] };
    const attempt = async (label, action) => { try { await action(); return true; } catch (cause) { done.failures.push(`${label}: ${inventoryError(cause)}`); return false; } };
    try {
      if (plan.products.fresh.length) {
        const categoryIds = new Map((await getCategories()).map((c) => [key(c.name), c.id]));
        for (const name of plan.newCategories) {
          await attempt(`Categoría ${name}`, async () => { const row = await createCategory({ name, slug: slugify(name), image: null }); categoryIds.set(key(name), row.id); done.categories++; });
        }
        let brand = (await listBrands()).find((b) => key(b.name) === "sin marca");
        brand ??= await createBrand({ name: "Sin marca", slug: "sin-marca", logoUrl: null, website: null, description: null });
        for (const product of plan.products.fresh) {
          await attempt(product.name, async () => {
            const created = await createProduct({ name: product.name, description: product.description, categoryId: categoryIds.get(key(product.category)) ?? 0, brandId: brand.id, price: product.price, currency: 2, images: [], variants: [{ sku: product.sku, isDefault: true, images: [] }] });
            done.products++;
            if (!product.active) await setProductVariantDisabled(created.variants?.[0]?.id, true);
          });
        }
      }
      if (plan.ingredients.fresh.length) {
        const units = new Set(await getMeasurementUnits());
        const groups = new Map((await getIngredientGroups()).map((g) => [key(g.name), g.id]));
        for (const item of plan.ingredients.fresh) {
          await attempt(item.name, async () => {
            if (!units.has(item.unit)) { await createMeasurementUnit(item.unit); units.add(item.unit); }
            if (!groups.has(key(item.group))) groups.set(key(item.group), (await createIngredientGroup(item.group)).id);
            await createSubproduct({ name: item.name, measurementUnit: item.unit, ingredientGroupId: groups.get(key(item.group)), stockQuantity: 0 });
            done.ingredients++;
          });
        }
      }
      if (plan.customers.fresh.length) {
        await attempt("Clientes", async () => {
          const response = await importCustomers(plan.customers.fresh.map(({ name, phone, email, address }) => ({ name, phone: phone || undefined, email: email || undefined, address: address || undefined })));
          done.customers = response.created ?? 0; done.skippedCustomers = response.skipped ?? 0;
        });
      }
      setResult(done); setStep(2);
      if (done.products || done.ingredients) await onImported?.();
    } catch (cause) { setError(inventoryError(cause)); }
    finally { lock.current = false; setBusy(false); }
  };

  if (!open) return <button type="button" className="admin-secondary px-4 py-3" onClick={() => setOpen(true)}>Importar desde Fudo</button>;
  const total = plan ? plan.products.fresh.length + plan.ingredients.fresh.length + plan.customers.fresh.length : 0;
  const problems = plan ? [...plan.products.problems, ...plan.ingredients.problems, ...plan.customers.problems] : [];
  return <section className="admin-glass space-y-4 rounded-2xl p-5" aria-label="Importar desde Fudo">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-bold">Importar desde Fudo</h2>
        <p className="mt-2 text-sm text-slate-300">Exportá desde Fudo los Excel de productos, ingredientes y clientes y subilos acá. Lo que ya existe por nombre no se duplica.</p></div>
      <button type="button" className="admin-secondary px-4 py-2" onClick={() => { setOpen(false); reset(); }}>Cerrar</button>
    </div>
    <ol className="flex flex-wrap gap-2 text-sm font-semibold">{STEPS.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined} className={step === index ? "underline" : "text-slate-400"}>{label}</li>)}</ol>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {step === 0 && <>
      <div className="grid gap-4 sm:grid-cols-3">{FILES.map(([kind, label]) => <label key={kind} className="grid gap-2 text-sm">{label}<input type="file" accept=".xlsx,.xls" disabled={busy} onChange={(event) => pickFile(kind, event.target.files?.[0])} /></label>)}</div>
      <p className="text-sm">{FILES.map(([kind]) => rows[kind] ? `${kind === "products" ? "Productos" : kind === "ingredients" ? "Ingredientes" : "Clientes"}: ${rows[kind].length} fila(s)` : null).filter(Boolean).join(" · ") || "Elegí al menos un archivo."}</p>
      <button type="button" className="admin-primary px-4 py-3" disabled={busy || !Object.values(rows).some(Boolean)} onClick={review}>{busy ? "Revisando…" : "Revisar"}</button>
    </>}
    {step === 1 && plan && <>
      <table className="w-full text-sm"><caption className="sr-only">Vista previa de la importación</caption>
        <thead><tr className="text-left"><th scope="col">Qué</th><th scope="col">Nuevos</th><th scope="col">Ya existían</th><th scope="col">Con problemas</th></tr></thead>
        <tbody>
          <tr><th scope="row" className="text-left font-normal">Productos</th><td>{plan.products.fresh.length}</td><td>{plan.products.existing.length}</td><td>{plan.products.problems.length}</td></tr>
          <tr><th scope="row" className="text-left font-normal">Categorías</th><td>{plan.newCategories.length}</td><td>—</td><td>—</td></tr>
          <tr><th scope="row" className="text-left font-normal">Insumos</th><td>{plan.ingredients.fresh.length}</td><td>{plan.ingredients.existing.length}</td><td>{plan.ingredients.problems.length}</td></tr>
          <tr><th scope="row" className="text-left font-normal">Clientes</th><td>{plan.customers.fresh.length}</td><td>los repetidos se omiten</td><td>{plan.customers.problems.length}{plan.customers.withoutPhone > 0 && ` · ${plan.customers.withoutPhone} sin teléfono`}</td></tr>
        </tbody></table>
      {problems.length > 0 && <details><summary className="cursor-pointer text-sm font-semibold">Ver problemas ({problems.length}): esas filas no se importan</summary><ul className="max-h-48 list-disc overflow-auto pl-5 text-sm">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul></details>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="admin-secondary px-4 py-3" disabled={busy} onClick={() => setStep(0)}>Volver</button>
        <button type="button" className="admin-primary px-4 py-3" disabled={busy || total === 0} onClick={confirm}>{busy ? "Importando…" : `Importar ${total} registro(s)`}</button>
      </div>
    </>}
    {step === 2 && (busy || !result ? <p role="status">Importando… no cierres esta pantalla.</p> : <div role="status" className="space-y-2 text-sm">
      <p>Listo: {result.products} producto(s), {result.categories} categoría(s), {result.ingredients} insumo(s) y {result.customers} cliente(s) nuevos{result.skippedCustomers > 0 && ` (${result.skippedCustomers} cliente(s) ya existían)`}.</p>
      {result.failures.length > 0 && <div role="alert"><p>No se pudo importar:</p><ul className="max-h-48 list-disc overflow-auto pl-5">{result.failures.map((f, i) => <li key={i}>{f}</li>)}</ul></div>}
      <button type="button" className="admin-secondary px-4 py-2" onClick={reset}>Importar otros archivos</button>
    </div>)}
  </section>;
}
