import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { MemoryRouter } from "react-router-dom";

test("ingredient correction requires a new counted quantity and both confirmations", async () => {
  const directory = await mkdtemp(fileURLToPath(new URL("../../../node_modules/.ingredients-test-", import.meta.url)));
  const browser = new JSDOM('<!doctype html><html><body><main id="root"></main></body></html>', { url: "http://localhost/purohumo/admin" });
  const previous = new Map();
  let root;
  const calls = [];
  const item = { id: 41, name: "Papa", sku: "PAPA", measurementUnit: "unidad", stockQuantity: 10, ingredientGroupId: null, isArchived: false, version: 3 };
  const api = {
    listIngredients: async () => [item],
    getIngredient: async () => ({ ingredient: item, usage: { recipes: [], historicalOrders: 0, stockAdjustments: 0 }, canChangeUnit: true, canArchive: false, canDelete: false }),
    getIngredientHistory: async () => [],
    updateIngredient: async (id, body) => calls.push({ id, body }),
    archiveIngredient: async () => {}, deleteIngredient: async () => {}, reactivateIngredient: async () => {},
  };
  try {
    for (const [key, value] of Object.entries({ window: browser.window, document: browser.window.document, navigator: browser.window.navigator, IS_REACT_ACT_ENVIRONMENT: true, __ingredientApi: api })) {
      previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
      Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    }
    const bundle = await build({ entryPoints: [fileURLToPath(new URL("./IngredientsPage.jsx", import.meta.url))], bundle: true, format: "esm", platform: "node", packages: "external", write: false, jsx: "automatic", plugins: [{ name: "fixture", setup(builder) {
      builder.onResolve({ filter: /^react\/jsx-runtime$/ }, args => ({ path: args.path, external: true }));
      builder.onResolve({ filter: /store\/(auth|tenantConfig)$|services\/(ingredients|inventory)$|components\/Admin\/(MeasurementUnitSelector|IngredientGroupSelector)$/ }, args => ({ path: args.path.split("/").at(-1), namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path }) => ({ loader: "jsx", contents:
        path === "auth" ? 'export const useAuth = s => s({roles:["Admin"]});' :
        path === "tenantConfig" ? 'export const useTenantConfig = s => s({isLoaded:true,features:{store:true}});' :
        path === "ingredients" ? Object.keys(api).map(name => `export const ${name} = (...args) => globalThis.__ingredientApi.${name}(...args);`).join("\n") :
        path === "inventory" ? 'export const getIngredientGroups = async () => []; export const inventoryError = e => e.message; export const createSubproduct = async () => {};' :
        path === "MeasurementUnitSelector" ? 'export default function Unit({value,onChange,disabled}) {return <select aria-label="Unidad" value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}><option value="unidad">Unidad</option><option value="kg">kg</option></select>}' :
        'export default function Group(){return null;}' }));
    } }] });
    const path = `${directory}/IngredientsPage.mjs`;
    await writeFile(path, bundle.outputFiles[0].contents);
    const { default: Page } = await import(pathToFileURL(path).href);
    const { createRoot } = await import("react-dom/client");
    root = createRoot(document.getElementById("root"));
    await act(async () => root.render(React.createElement(MemoryRouter, null, React.createElement(Page))));
    const button = text => [...document.querySelectorAll("button")].find(b => b.textContent.trim() === text);
    await act(async () => button("Editar").click());
    const unit = document.querySelector('[aria-label="Unidad"]');
    await act(async () => { unit.value = "kg"; unit.dispatchEvent(new window.Event("change", { bubbles: true })); });
    const quantity = document.querySelector('input[type="number"]');
    assert.equal(quantity.value, "");
    assert.equal(button("Guardar cambios").disabled, true);
    async function input(element, value) {
      await act(async () => {
        const prototype = element.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value);
        element.dispatchEvent(new window.Event("input", { bubbles: true }));
      });
    }
    await input(quantity, "2.5");
    await input(document.querySelector("textarea"), "Pesaje real");
    const checks = document.querySelectorAll('input[type="checkbox"]');
    await act(async () => checks[0].click());
    assert.equal(button("Guardar cambios").disabled, true);
    await act(async () => checks[1].click());
    assert.equal(button("Guardar cambios").disabled, false);
    await act(async () => button("Guardar cambios").click());
    assert.equal(calls.length, 1);
    assert.equal(calls[0].body.correctedStockQuantity, 2.5);
    assert.equal(calls[0].body.correctedMinimumStockQuantity, null);
    assert.equal(calls[0].body.version, 3);
    assert.equal(calls[0].body.measurementUnit, "kg");
  } finally {
    if (root) await act(async () => root.unmount());
    browser.window.close();
    for (const [key, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
    await rm(directory, { recursive: true, force: true });
  }
});
