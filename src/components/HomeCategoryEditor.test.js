import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import React, { act } from "react";

test("inline edits and ordering are saved only on confirmation", async () => {
  const dir = await mkdtemp(fileURLToPath(new URL("../../node_modules/.home-editor-", import.meta.url)));
  const browser = new JSDOM('<div id="root"></div>', { url: "http://localhost/" });
  const previous = new Map(); let root; const calls = [];
  try {
    for (const [key, value] of Object.entries({ window: browser.window, document: browser.window.document, navigator: browser.window.navigator, IS_REACT_ACT_ENVIRONMENT: true, __homeEditorCalls: calls })) {
      previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    }
    const bundle = await build({ entryPoints: [fileURLToPath(new URL("./HomeCategoryEditor.jsx", import.meta.url))], bundle: true, format: "esm", platform: "node", packages: "external", jsx: "automatic", write: false, plugins: [{ name: "fixtures", setup(b) {
      b.onResolve({ filter: /services\/(catalog|displayMedia)$/ }, args => ({ path: args.path.split("/").at(-1), namespace: "mock" }));
      b.onLoad({ filter: /.*/, namespace: "mock" }, args => ({ loader: "js", contents: args.path === "catalog" ? 'export const saveHomeCategories = async x => globalThis.__homeEditorCalls.push(x); export const uploadProductImage = async () => ({url:"/new.png"});' : 'export const displayMedia = x => x;' }));
    } }] });
    const file = `${dir}/page.mjs`; await writeFile(file, bundle.outputFiles[0].contents);
    const { default: Editor } = await import(pathToFileURL(file).href);
    const { createRoot } = await import("react-dom/client"); root = createRoot(document.getElementById("root"));
    const categories = [{ id: 1, name: "Hamburguesas", description: "", image: null }, { id: 2, name: "Bebidas", description: "Frías", image: null }];
    await act(async () => root.render(React.createElement(Editor, { categories, onCancel() {}, onSaved() {} })));
    const button = text => [...document.querySelectorAll("button")].find(b => b.textContent.trim() === text);
    assert.equal(button("Guardar cambios"), undefined);
    await act(async () => button("Hamburguesas").click());
    const input = document.querySelector('input[aria-label="Nombre de Hamburguesas"]');
    await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, "Hamburguesas caseras"); input.dispatchEvent(new window.Event("input", { bubbles: true })); });
    assert.ok(button("Guardar cambios")); assert.equal(calls.length, 0);
    await act(async () => document.querySelector('[aria-label="Mover Bebidas antes"]').click());
    await act(async () => button("Guardar cambios").click());
    assert.deepEqual(calls[0].map(x => [x.id, x.name]), [[2, "Bebidas"], [1, "Hamburguesas caseras"]]);
  } finally {
    if (root) await act(async () => root.unmount()); browser.window.close();
    for (const [key, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
    await rm(dir, { recursive: true, force: true });
  }
});
