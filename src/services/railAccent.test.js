import { test } from "node:test";
import assert from "node:assert/strict";
import { railAccent } from "./railAccent.js";

test("elige el primer color de marca que contrasta con el riel", () => {
  assert.equal(railAccent("#030201", "#F97200", "#000000"), "#F97200"); // PuroHumo
  assert.equal(railAccent("#FACC15", "#262626", "#eab308"), "#FACC15"); // Lepix
  assert.equal(railAccent("#EDEBE7", "#000000", "#000000"), "#EDEBE7"); // Legati
  assert.equal(railAccent("#D70003", "#000000", "#000000"), "#D70003"); // D'Orazio
  assert.equal(railAccent("#BACBDE", "#000000", "#000000"), "#BACBDE"); // Crear
  assert.equal(railAccent("#000000", "#111111", "#222222"), "#ffffff");
});
