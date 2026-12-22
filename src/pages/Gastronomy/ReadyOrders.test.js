import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, unlink, rmdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";

test("Listos para avisar: cuenta, marca al tocar el enlace y avisa el error sin borrar la lista", async () => {
  const directory = await mkdtemp(fileURLToPath(new URL("../../../node_modules/.ready-render-", import.meta.url)));
  const bundlePath = `${directory}/ReadyOrders.mjs`;
  const browser = new JSDOM('<!doctype html><html><body><main id="root"></main></body></html>', { url: "http://localhost/" });
  const previous = new Map();
  let root;
  try {
    const result = await build({
      entryPoints: [fileURLToPath(new URL("./ReadyOrders.jsx", import.meta.url))],
      outfile: bundlePath, bundle: true, format: "esm", platform: "node", packages: "external", write: false, jsx: "automatic",
      plugins: [{ name: "fixture", setup(builder) {
        builder.onResolve({ filter: /services\/gastronomy$/ }, () => ({ path: "api", namespace: "fixture" }));
        builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ resolveDir: fileURLToPath(new URL(".", import.meta.url)), contents:
          `export * from "../../services/gastronomyRules.js";
           export const getReadyOrders = async () => globalThis.__ready.map((order) => ({ ...order }));
           export const markOrderNotified = async (id) => { if (id === 2) throw new Error("sin red"); globalThis.__ready.find((order) => order.id === id).notifiedAt = "2026-12-22T21:14:00Z"; };` }));
      } }],
    });
    for (const output of result.outputFiles) await writeFile(output.path, output.contents);
    const orders = [
      { id: 1, channel: 2, customerName: "Mostrador", customerPhone: "11 5555-0000", notifiedAt: null },
      { id: 2, channel: 3, customerName: "Ana", customerPhone: "11 5555-0001", notifiedAt: null },
      { id: 3, channel: 2, customerName: "Beto", customerPhone: "", notifiedAt: null },
    ];
    for (const [key, value] of Object.entries({ window: browser.window, document: browser.window.document, navigator: browser.window.navigator, IS_REACT_ACT_ENVIRONMENT: true, __ready: orders })) {
      previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
      Object.defineProperty(globalThis, key, { value, writable: true, configurable: true });
    }
    const { default: ReadyOrders } = await import(pathToFileURL(bundlePath).href);
    root = createRoot(document.getElementById("root"));
    await act(async () => { root.render(React.createElement(ReadyOrders)); });
    const link = (id) => document.querySelector(`a[aria-label*="pedido ${id}"]`);
    const click = async (element) => {
      element.addEventListener("click", (event) => event.preventDefault()); // jsdom no navega
      await act(async () => { element.click(); });
    };
    assert.ok(document.body.textContent.includes("Listos para avisar (2)"));
    assert.ok(!document.body.textContent.includes("Mostrador"));
    assert.ok(document.body.textContent.includes("Sin WhatsApp válido"));
    assert.equal(link(1).textContent, "Avisar que está listo");
    assert.equal(link(2).textContent, "Avisar que va en camino");
    assert.equal(link(1).target, "_blank");

    await click(link(1));
    assert.ok(document.body.textContent.includes("Listos para avisar (1)"));
    assert.match(document.body.textContent, /Avisado \d\d:14/);
    assert.equal(link(1).textContent, "Avisar de nuevo");

    await click(link(2));
    assert.ok(document.querySelector('[role="alert"]').textContent.includes("#2"));
    assert.ok(link(2));
  } finally {
    if (root) await act(async () => root.unmount());
    for (const [key, descriptor] of previous) descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key];
    await unlink(bundlePath).catch(() => {});
    await rmdir(directory);
  }
});
